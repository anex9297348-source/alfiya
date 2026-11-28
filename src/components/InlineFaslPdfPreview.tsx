import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { BookOpen, Loader2, Minus, Plus, RefreshCw } from 'lucide-react';
import { getChapterPdfPage, type Chapter } from '../data/chapters';
import { useI18n } from '../i18n';
import { formatNumber } from '../lib/dates';
import { alfiyaStore } from '../lib/indexedDb';
import {
  computeNextRetryScale,
  PdfSingleRenderController,
} from '../lib/pdfRenderUtils';
import { disposePdfDocument, loadPdfFromBuffer } from '../lib/pdfWorker';

export type PreviewSizePreset = 'XS' | 'S' | 'M' | 'L';

const PRESET_HEIGHTS: Record<PreviewSizePreset, number> = {
  XS: 190,
  S: 280,
  M: 400,
  L: 560,
};

const PRESET_ORDER: readonly PreviewSizePreset[] = ['XS', 'S', 'M', 'L'];

interface InlineFaslPdfPreviewProps {
  chapter: Chapter;
  hasPdf: boolean;
  onGoToKithab: (page?: number) => void;
}

export const InlineFaslPdfPreview: React.FC<InlineFaslPdfPreviewProps> = ({
  chapter,
  hasPdf,
  onGoToKithab,
}) => {
  const { t, lang } = useI18n();
  const [preset, setPreset] = useState<PreviewSizePreset>('S');
  const [zoomFactor, setZoomFactor] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const controllerRef = useRef<PdfSingleRenderController | null>(null);
  const failureCountRef = useRef(0);

  const pdfPage = getChapterPdfPage(chapter);

  useEffect(() => {
    controllerRef.current = new PdfSingleRenderController();
    return () => {
      controllerRef.current?.cancel();
      const doc = pdfDocRef.current;
      pdfDocRef.current = null;
      if (doc) {
        void disposePdfDocument(doc);
      }
    };
  }, []);

  useEffect(() => {
    if (!hasPdf) return;
    let cancelled = false;
    failureCountRef.current = 0;

    async function render() {
      setLoading(true);
      setErrorMsg(null);
      try {
        if (!pdfDocRef.current) {
          const buf = await alfiyaStore.getKithabPdfBuffer();
          if (!buf || cancelled) {
            setLoading(false);
            return;
          }
          pdfDocRef.current = await loadPdfFromBuffer(buf);
        }
        const doc = pdfDocRef.current;
        const canvas = canvasRef.current;
        const controller = controllerRef.current;
        if (!doc || !canvas || !controller || cancelled) return;

        const containerWidth = Math.max(
          220,
          (containerRef.current?.clientWidth || 360) - 24,
        );
        const result = await controller.renderPage({
          pdf: doc,
          pageNumber: pdfPage,
          canvas,
          zoomScale: zoomFactor,
          containerWidth,
          preloadNext: true,
        });
        if (!cancelled && !result.cancelled) {
          setLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        console.error(`[Alfiya Inline Preview] Page ${pdfPage} failed:`, err);
        failureCountRef.current += 1;
        const retryScale = computeNextRetryScale(failureCountRef.current, zoomFactor);
        if (retryScale !== null && pdfDocRef.current && canvasRef.current && controllerRef.current) {
          try {
            const containerWidth = Math.max(
              220,
              (containerRef.current?.clientWidth || 360) - 24,
            );
            const secondTry = await controllerRef.current.renderPage({
              pdf: pdfDocRef.current,
              pageNumber: pdfPage,
              canvas: canvasRef.current,
              zoomScale: retryScale,
              containerWidth,
              preloadNext: false,
            });
            if (!cancelled && !secondTry.cancelled) {
              setLoading(false);
              return;
            }
          } catch (retryErr) {
            console.error(`[Alfiya Inline Preview] Lower-scale retry failed:`, retryErr);
          }
        }
        setErrorMsg(t.book.renderError);
        setLoading(false);
      }
    }

    void render();

    return () => {
      cancelled = true;
      controllerRef.current?.cancel();
    };
  }, [hasPdf, pdfPage, zoomFactor, preset, retryToken, t.book.renderError]);

  const stepPreset = (delta: number) => {
    const idx = PRESET_ORDER.indexOf(preset);
    const nextIdx = Math.max(0, Math.min(PRESET_ORDER.length - 1, idx + delta));
    setPreset(PRESET_ORDER[nextIdx]);
    setZoomFactor((prev) =>
      Math.max(0.75, Math.min(1.6, Number((prev + delta * 0.15).toFixed(2)))),
    );
  };

  if (!hasPdf) {
    return (
      <div className="mt-4 rounded-2xl border border-dashed border-[#B79ADB]/60 dark:border-[#49376C] bg-[#F8F6F1] dark:bg-[#16101F]/70 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#EFE8F7] dark:bg-[#2E2147] flex items-center justify-center text-[#6B4A8E] dark:text-[#B79ADB] shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6]">
              {t.dashboard.noPdfHint}
            </p>
            <p className="text-xs text-[#6B4A8E] dark:text-[#B79ADB] tabular-nums">
              <span lang="ar" dir="rtl" className="font-arabic text-sm mr-2">
                {chapter.titleVocalized}
              </span>
              {t.dashboard.printedPageLabel} {formatNumber(chapter.printedPage, lang)} ·{' '}
              {t.dashboard.pdfPageLabel} {formatNumber(pdfPage, lang)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onGoToKithab(pdfPage)}
          className="min-h-[44px] px-4 rounded-xl bg-[#6B4A8E] hover:bg-[#5A3B7A] text-white text-sm font-medium transition cursor-pointer whitespace-nowrap"
        >
          {t.dashboard.openKithabPdfLink}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-2xl border border-[#E2D6F2] dark:border-[#392A56] bg-[#F8F6F1] dark:bg-[#16101F] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#EFE8F7] dark:bg-[#2A1F40] border-b border-[#E2D6F2] dark:border-[#392A56]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB] whitespace-nowrap">
            {t.dashboard.previewLabel}
          </span>
          <span aria-hidden="true" className="text-[#B79ADB]">·</span>
          <span
            lang="ar"
            dir="rtl"
            className="font-arabic text-sm text-[#2D1146] dark:text-[#EDE7F6] truncate"
          >
            {chapter.titleVocalized}
          </span>
          <span className="text-xs tabular-nums text-[#6B4A8E] dark:text-[#B79ADB] whitespace-nowrap">
            ({t.dashboard.printedPageLabel} {formatNumber(chapter.printedPage, lang)} / {t.dashboard.pdfPageLabel} {formatNumber(pdfPage, lang)})
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepPreset(-1)}
            aria-label={t.book.zoomOut}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-white/80 dark:bg-[#211833] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-white dark:hover:bg-[#34264F] border border-[#D9CBEB] dark:border-[#3E2E5E] cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => stepPreset(1)}
            aria-label={t.book.zoomIn}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-white/80 dark:bg-[#211833] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-white dark:hover:bg-[#34264F] border border-[#D9CBEB] dark:border-[#3E2E5E] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          <div className="ml-1 flex items-center rounded-lg bg-white/70 dark:bg-[#211833] p-0.5 border border-[#D9CBEB] dark:border-[#3E2E5E]">
            {PRESET_ORDER.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => {
                  setPreset(size);
                  setZoomFactor(size === 'XS' ? 0.85 : size === 'S' ? 1 : size === 'M' ? 1.15 : 1.35);
                }}
                className={`min-w-[32px] min-h-[32px] px-2 rounded-md text-xs font-semibold transition cursor-pointer ${
                  preset === size
                    ? 'bg-[#6B4A8E] text-white'
                    : 'text-[#4B3663] dark:text-[#CFC3E3] hover:bg-[#EFE8F7] dark:hover:bg-[#34264F]'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        ref={containerRef}
        style={{ maxHeight: `${PRESET_HEIGHTS[preset]}px` }}
        className="relative overflow-auto flex justify-center p-3 bg-[#EDEAE2] dark:bg-[#130D1B]"
      >
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#F8F6F1]/75 dark:bg-[#16101F]/75 backdrop-blur-[1px]">
            <Loader2 className="w-6 h-6 animate-spin text-[#6B4A8E] dark:text-[#B79ADB]" />
          </div>
        )}

        {errorMsg ? (
          <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
            <p className="text-sm text-red-700 dark:text-red-300">{errorMsg}</p>
            <button
              type="button"
              onClick={() => setRetryToken((n) => n + 1)}
              className="min-h-[44px] px-4 rounded-xl bg-[#6B4A8E] text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              {t.book.retry}
            </button>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            data-testid="inline-fasl-pdf-canvas"
            className="block rounded-lg shadow-sm bg-white"
          />
        )}
      </div>
    </div>
  );
};
