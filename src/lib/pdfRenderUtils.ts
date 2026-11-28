import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

export const MAX_RENDER_PIXEL_SCALE = 2;
export const FALLBACK_RETRY_SCALE_FACTOR = 0.65;

export interface ComputedCanvasSizing {
  cssWidth: number;
  cssHeight: number;
  pixelWidth: number;
  pixelHeight: number;
  effectiveScale: number;
  outputScale: number;
}

export function isRenderingCancelledError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { name?: string; message?: string };
  return (
    err.name === 'RenderingCancelledException' ||
    (typeof err.message === 'string' && err.message.includes('Rendering cancelled'))
  );
}

/**
 * Computes canvas dimensions using devicePixelRatio, strictly capped so total render scale <= 2.
 */
export function computeCanvasSizing(
  basePageWidth: number,
  basePageHeight: number,
  zoomScale: number,
  devicePixelRatio: number = 1,
): ComputedCanvasSizing {
  const safeZoom = Math.max(0.25, Math.min(3, zoomScale));
  const safeDpr = Math.max(1, Math.min(MAX_RENDER_PIXEL_SCALE, devicePixelRatio || 1));
  const cssWidth = Math.max(1, Math.round(basePageWidth * safeZoom));
  const cssHeight = Math.max(1, Math.round(basePageHeight * safeZoom));

  const combinedScale = Math.min(MAX_RENDER_PIXEL_SCALE, safeZoom * safeDpr);
  const outputScale = combinedScale / safeZoom;

  return {
    cssWidth,
    cssHeight,
    pixelWidth: Math.max(1, Math.round(basePageWidth * combinedScale)),
    pixelHeight: Math.max(1, Math.round(basePageHeight * combinedScale)),
    effectiveScale: combinedScale,
    outputScale,
  };
}

/**
 * Determines whether a failed page render should automatically retry once at a lower scale.
 * Per spec: "If a page fails twice, retry once at a lower scale."
 */
export function computeNextRetryScale(
  failureCount: number,
  currentZoom: number,
): number | null {
  if (failureCount === 2) {
    return Math.max(0.4, Number((currentZoom * FALLBACK_RETRY_SCALE_FACTOR).toFixed(2)));
  }
  return null;
}

export function clampPdfPageNumber(pageNumber: number, totalPages: number): number {
  const max = Math.max(1, totalPages);
  return Math.max(1, Math.min(max, Math.round(pageNumber)));
}

export interface RenderPageOptions {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  canvas: HTMLCanvasElement;
  zoomScale: number;
  containerWidth?: number;
  preloadNext?: boolean;
}

/**
 * Single-render-at-a-time controller for a PDF canvas.
 * Cancels any in-flight renderTask before starting a new one, tracks renderId so stale renders
 * never paint over newer ones, paints a crisp white background first, and quietly preloads
 * pageNumber + 1 only after the current render completes.
 */
export class PdfSingleRenderController {
  private currentTask: RenderTask | null = null;
  private latestRenderId = 0;

  cancel(): void {
    this.latestRenderId += 1;
    if (this.currentTask) {
      try {
        this.currentTask.cancel();
      } catch {
        // Ignore cancellation races
      }
      this.currentTask = null;
    }
  }

  async renderPage(options: RenderPageOptions): Promise<{
    rendered: boolean;
    cancelled: boolean;
    width: number;
    height: number;
  }> {
    const { pdf, canvas, zoomScale, containerWidth, preloadNext = true } = options;
    const safePageNumber = clampPdfPageNumber(options.pageNumber, pdf.numPages);

    if (this.currentTask) {
      try {
        this.currentTask.cancel();
      } catch {
        // Ignore
      }
      this.currentTask = null;
    }

    const renderId = ++this.latestRenderId;

    const page = await pdf.getPage(safePageNumber);
    if (renderId !== this.latestRenderId) {
      return { rendered: false, cancelled: true, width: 0, height: 0 };
    }

    const unscaledViewport = page.getViewport({ scale: 1 });
    const baseFitScale =
      containerWidth && containerWidth > 40
        ? containerWidth / unscaledViewport.width
        : 1;
    const targetZoom = Math.max(0.25, baseFitScale * zoomScale);
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const sizing = computeCanvasSizing(
      unscaledViewport.width,
      unscaledViewport.height,
      targetZoom,
      dpr,
    );

    const viewport = page.getViewport({ scale: sizing.effectiveScale });
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context.');
    }

    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    canvas.style.width = `${sizing.cssWidth}px`;
    canvas.style.height = `${sizing.cssHeight}px`;

    // Always fill white first so scanned pages never render transparent/black
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();

    const renderTask = page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    });
    this.currentTask = renderTask;

    try {
      await renderTask.promise;
    } catch (err) {
      if (isRenderingCancelledError(err) || renderId !== this.latestRenderId) {
        return { rendered: false, cancelled: true, width: 0, height: 0 };
      }
      console.error(`[Alfiya PDF] Failed to render page ${safePageNumber}:`, err);
      throw err;
    } finally {
      if (this.currentTask === renderTask) {
        this.currentTask = null;
      }
    }

    if (renderId !== this.latestRenderId) {
      return { rendered: false, cancelled: true, width: 0, height: 0 };
    }

    if (preloadNext && safePageNumber < pdf.numPages) {
      const nextNum = safePageNumber + 1;
      void pdf.getPage(nextNum).catch(() => {
        // Quiet background preload
      });
    }

    return {
      rendered: true,
      cancelled: false,
      width: sizing.cssWidth,
      height: sizing.cssHeight,
    };
  }
}
