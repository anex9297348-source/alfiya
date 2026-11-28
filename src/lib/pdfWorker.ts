import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

let workerConfigured = false;

export function ensurePdfWorkerConfigured(): void {
  if (workerConfigured) return;
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
  workerConfigured = true;
}

/**
 * Loads a PDF document from an ArrayBuffer without neutering the caller's original buffer.
 * Always slices a fresh copy and uses locally bundled cmaps/standard_fonts/wasm/iccs for offline rendering.
 */
export async function loadPdfFromBuffer(buffer: ArrayBuffer): Promise<PDFDocumentProxy> {
  ensurePdfWorkerConfigured();
  const safeCopy = new Uint8Array(buffer.slice(0));
  const loadingTask = pdfjsLib.getDocument({
    data: safeCopy,
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    wasmUrl: '/pdfjs/wasm/',
    iccUrl: '/pdfjs/iccs/',
    useSystemFonts: false,
  });
  return loadingTask.promise;
}

export async function disposePdfDocument(doc: PDFDocumentProxy | null | undefined): Promise<void> {
  if (!doc) return;
  try {
    const maybeDestroyable = doc as PDFDocumentProxy & {
      destroy?: () => Promise<void>;
    };
    if (typeof maybeDestroyable.destroy === 'function') {
      await maybeDestroyable.destroy();
    } else if (typeof doc.cleanup === 'function') {
      await doc.cleanup();
    }
  } catch {
    // Ignore cleanup errors on unmount
  }
}

export { pdfjsLib };
