import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Contrast,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  Upload,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FaslCombobox } from '../../components/FaslCombobox';
import {
  getChapterPdfPage,
  getPrintedPageFromPdfPage,
  MAIN_CHAPTERS,
} from '../../data/chapters';
import { useI18n } from '../../i18n';
import { formatNumber } from '../../lib/dates';
import { alfiyaStore } from '../../lib/indexedDb';
import {
  clampPdfPageNumber,
  computeNextRetryScale,
  PdfSingleRenderController,
} from '../../lib/pdfRenderUtils';
import { disposePdfDocument, loadPdfFromBuffer } from '../../lib/pdfWorker';

interface KithabPdfPageProps {
  hasPdf: boolean;
  totalPagesMeta: number;
  initialPage: number;
  onPageChange?: (page: number) => void;
  returnToStudentName?: string | null;
  onReturnToStudent?: () => void;
  onReturnToStudentsList?: () => void;
  onToast: (text: string, opts?: { variant?: 'default' | 'error' }) => void;
}

export const KithabPdfPage: React.FC<KithabPdfPageProps> = ({
  hasPdf,
  totalPagesMeta,
  initialPage,
  onPageChange,
  returnToStudentName,
  onReturnToStudent,
  onReturnToStudentsList,
  onToast,
}) => {
  const { t, lang } = useI18n();
  const [pageNumber, setPageNumber] = useState(initialPage || 1);
  const [totalPages, setTotalPages] = useState(totalPagesMeta || 75);
  const [zoom, setZoom] = useState(1);
  const [inverted, setInverted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedChapterNo, setSelectedChapterNo] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const viewerWrapperRef = useRef<HTMLDivElement | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const controllerRef = useRef<PdfSingleRenderController | null>(null);
  const failureCountRef = useRef(0);

  useEffect(() => {
    if (initialPage && initialPage > 0) {
      setPageNumber(initialPage);
    }
  }, [initialPage]);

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
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Render whenever PDF is present, page/zoom/fullscreen/retry changes
  useEffect(() => {
    if (!hasPdf) return;
    let cancelled = false;
    failureCountRef.current = 0;

    async function runRender() {
      setRendering(true);
      setRenderError(null);
      try {
        if (!pdfDocRef.current) {
          const buf = await alfiyaStore.getKithabPdfBuffer();
          if (!buf || cancelled) {
            setRendering(false);
            return;
          }
          const loaded = await loadPdfFromBuffer(buf);
          if (cancelled) {
            void disposePdfDocument(loaded);
            return;
          }
          pdfDocRef.current = loaded;
          setTotalPages(loaded.numPages);
        }

        const doc = pdfDocRef.current;
        const canvas = canvasRef.current;
        const controller = controllerRef.current;
        if (!doc || !canvas || !controller || cancelled) return;

        const safePage = clampPdfPageNumber(pageNumber, doc.numPages);
        if (safePage !== pageNumber) {
          setPageNumber(safePage);
        }

        const containerWidth = Math.max(
          280,
          Math.min(920, (scrollAreaRef.current?.clientWidth || 720) - 32),
        );

        const res = await controller.renderPage({
          pdf: doc,
          pageNumber: safePage,
          canvas,
          zoomScale: zoom,
          containerWidth,
          preloadNext: true,
        });

        if (!cancelled && !res.cancelled) {
          setRendering(false);
          onPageChange?.(safePage);
        }
      } catch (err) {
        if (cancelled) return;
        console.error(`[Alfiya Kithab PDF] Render error on page ${pageNumber}:`, err);
        failureCountRef.current += 1;
        const retryScale = computeNextRetryScale(failureCountRef.current, zoom);
        if (
          retryScale !== null &&
          pdfDocRef.current &&
          canvasRef.current &&
          controllerRef.current
        ) {
          try {
            const containerWidth = Math.max(
              280,
              Math.min(920, (scrollAreaRef.current?.clientWidth || 720) - 32),
            );
            const fallbackRes = await controllerRef.current.renderPage({
              pdf: pdfDocRef.current,
              pageNumber,
              canvas: canvasRef.current,
              zoomScale: retryScale,
              containerWidth,
              preloadNext: false,
            });
            if (!cancelled && !fallbackRes.cancelled) {
              setRendering(false);
              return;
            }
          } catch (retryErr) {
            console.error('[Alfiya Kithab PDF] Lower-scale retry failed:', retryErr);
          }
        }
        setRenderError(t.book.renderError);
        setRendering(false);
      }
    }

    void runRender();

    return () => {
      cancelled = true;
      controllerRef.current?.cancel();
    };
  }, [hasPdf, pageNumber, zoom, isFullscreen, retryCounter, onPageChange, t.book.renderError]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      onToast(t.book.invalidPdf, { variant: 'error' });
      return;
    }

    setUploading(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const loaded = await loadPdfFromBuffer(arrayBuffer);
      const numPages = loaded.numPages;

      if (pdfDocRef.current) {
        controllerRef.current?.cancel();
        void disposePdfDocument(pdfDocRef.current);
      }
      pdfDocRef.current = loaded;

      await alfiyaStore.saveKithabPdf({
        fileName: file.name,
        totalPages: numPages,
        buffer: arrayBuffer,
      });
      setTotalPages(numPages);
      setPageNumber((prev) => clampPdfPageNumber(prev, numPages));
      setRetryCounter((n) => n + 1);
    } catch (err) {
      console.error('[Alfiya Kithab PDF] Upload failed:', err);
      onToast(t.book.invalidPdf, { variant: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && viewerWrapperRef.current) {
        await viewerWrapperRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked in embedded iframes; fall back to CSS fullscreen state
      setIsFullscreen((prev) => !prev);
    }
  };

  const printedPage = useMemo(() => getPrintedPageFromPdfPage(pageNumber), [pageNumber]);

  const handleReturnAction = (cb?: () => void) => {
    if (!cb) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    setIsFullscreen(false);
    cb();
  };

  const returnBar =
    onReturnToStudent || onReturnToStudentsList ? (
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {onReturnToStudent && returnToStudentName && (
          <button
            type="button"
            onClick={() => handleReturnAction(onReturnToStudent)}
            className="min-h-[44px] px-4 rounded-2xl bg-white dark:bg-[#211833] border border-[#D9CBEB] dark:border-[#3E2E5E] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#EFE8F7] dark:hover:bg-[#2E2147] inline-flex items-center gap-2 shadow-xs transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB]" />
            <span>
              {t.book.backToStudent} {returnToStudentName}
            </span>
          </button>
        )}
        {onReturnToStudentsList && (
          <button
            type="button"
            onClick={() => handleReturnAction(onReturnToStudentsList)}
            className="min-h-[44px] px-4 rounded-2xl bg-[#EFE8F7] dark:bg-[#2A1F40] border border-[#D9CBEB] dark:border-[#3E2E5E] text-sm font-medium text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#E2D6F2] dark:hover:bg-[#34264F] inline-flex items-center gap-2 transition cursor-pointer"
          >
            <Users className="w-4 h-4 text-[#6B4A8E] dark:text-[#B79ADB]" />
            <span>{t.students.backToStudents}</span>
          </button>
        )}
      </div>
    ) : null;

  if (!hasPdf) {
    return (
      <div>
        {returnBar}
        <div className="max-w-xl mx-auto py-8 sm:py-14">
          <div className="rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] p-8 sm:p-10 text-center shadow-xs">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#EFE8F7] dark:bg-[#2E2147] text-[#6B4A8E] dark:text-[#B79ADB] flex items-center justify-center">
              <BookOpen className="w-8 h-8" />
            </div>
            <h1 className="font-display mt-5 text-3xl font-semibold text-[#2D1146] dark:text-[#EDE7F6]">
              {t.book.emptyTitle}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4B3663] dark:text-[#CFC3E3]">
              {t.book.emptyBody}
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />

            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="mt-6 min-h-[48px] px-6 rounded-2xl bg-[#6B4A8E] hover:bg-[#5A3B7A] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center gap-2 shadow-md shadow-[#6B4A8E]/20 transition cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              {uploading ? t.book.uploading : t.book.uploadButton}
            </button>

            <p className="mt-5 text-xs font-medium text-[#6B4A8E] dark:text-[#B79ADB]">
              {t.book.privateNotice}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {!isFullscreen && returnBar}
      <div
        ref={viewerWrapperRef}
        className={`flex flex-col rounded-2xl bg-white dark:bg-[#211833] border border-[#E7DCF3] dark:border-[#34264F] shadow-xs overflow-hidden ${
          isFullscreen ? 'fixed inset-0 z-50 rounded-none border-none' : 'min-h-[75vh]'
        }`}
      >
        {isFullscreen && returnBar && (
          <div className="px-3.5 pt-2.5 bg-[#EFE8F7] dark:bg-[#2A1F40]">{returnBar}</div>
        )}
        {/* Loaded Toolbar: STRICTLY ONLY Fullscreen, فصل dropdown, Zoom in/out, Invert colours, Prev/Next, Page counter */}
      <div className="px-3.5 py-2.5 bg-[#EFE8F7] dark:bg-[#2A1F40] border-b border-[#E2D6F2] dark:border-[#392A56] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-[220px]">
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? t.book.exitFullscreen : t.book.fullscreen}
            title={isFullscreen ? t.book.exitFullscreen : t.book.fullscreen}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-[#211833] border border-[#D9CBEB] dark:border-[#3E2E5E] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#F8F6F1] dark:hover:bg-[#34264F] flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          <div className="w-full max-w-xs">
            <FaslCombobox
              value={selectedChapterNo}
              chapters={MAIN_CHAPTERS}
              placeholder="فصل"
              ariaLabel="فصل"
              compact
              onChange={(ch) => {
                if (ch) {
                  setSelectedChapterNo(ch.no);
                  setPageNumber(clampPdfPageNumber(getChapterPdfPage(ch), totalPages));
                }
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))
            }
            aria-label={t.book.zoomOut}
            title={t.book.zoomOut}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-[#211833] border border-[#D9CBEB] dark:border-[#3E2E5E] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#F8F6F1] dark:hover:bg-[#34264F] flex items-center justify-center cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))
            }
            aria-label={t.book.zoomIn}
            title={t.book.zoomIn}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-[#211833] border border-[#D9CBEB] dark:border-[#3E2E5E] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#F8F6F1] dark:hover:bg-[#34264F] flex items-center justify-center cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setInverted((prev) => !prev)}
            aria-pressed={inverted}
            aria-label={t.book.invertColours}
            title={t.book.invertColours}
            className={`min-w-[44px] min-h-[44px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              inverted
                ? 'bg-[#2D1146] text-white border-[#2D1146]'
                : 'bg-white dark:bg-[#211833] border-[#D9CBEB] dark:border-[#3E2E5E] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#F8F6F1] dark:hover:bg-[#34264F]'
            }`}
          >
            <Contrast className="w-4 h-4" />
            <span className="hidden sm:inline">{t.book.invertColours}</span>
          </button>
        </div>
      </div>

      {/* Single Canvas Viewport */}
      <div
        ref={scrollAreaRef}
        className="relative flex-1 overflow-auto bg-[#E9E4DA] dark:bg-[#130D1B] p-4 flex justify-center items-start"
      >
        {rendering && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#F8F6F1]/75 dark:bg-[#16101F]/75 backdrop-blur-[1px]">
            <Loader2 className="w-7 h-7 animate-spin text-[#6B4A8E] dark:text-[#B79ADB]" />
            <span className="text-xs font-medium text-[#2D1146] dark:text-[#EDE7F6]">
              {t.book.rendering}
            </span>
          </div>
        )}

        {renderError ? (
          <div className="my-auto py-16 flex flex-col items-center justify-center text-center gap-3">
            <p className="text-sm text-red-700 dark:text-red-300">{renderError}</p>
            <button
              type="button"
              onClick={() => setRetryCounter((n) => n + 1)}
              className="min-h-[44px] px-5 rounded-2xl bg-[#6B4A8E] text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              {t.book.retry}
            </button>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            data-testid="kithab-pdf-canvas"
            className={`block rounded-lg shadow-lg bg-white transition-[filter] duration-150 ${
              inverted ? 'invert' : ''
            }`}
          />
        )}
      </div>

      {/* Full-Width Horizontal Page Navigation Bar Under Canvas (All PDF Pages) */}
      <div
        data-testid="pdf-page-nav-bar"
        className="w-full px-3.5 py-3 bg-[#EFE8F7] dark:bg-[#2A1F40] border-t border-[#E2D6F2] dark:border-[#392A56] flex items-center gap-2.5 sm:gap-3"
      >
        <button
          type="button"
          disabled={pageNumber <= 1}
          onClick={() => {
            setPageNumber((p) => Math.max(1, p - 1));
            scrollAreaRef.current?.scrollTo({ top: 0 });
          }}
          aria-label={t.book.prevPage}
          className="flex-1 min-w-0 min-h-[52px] px-3 sm:px-5 rounded-xl bg-white dark:bg-[#211833] border border-[#D9CBEB] dark:border-[#3E2E5E] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#F8F6F1] dark:hover:bg-[#34264F] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold shadow-xs transition cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5 shrink-0" />
          <span className="truncate">{t.book.prevPage}</span>
        </button>

        <div className="px-4 sm:px-8 min-h-[52px] rounded-xl bg-white dark:bg-[#211833] border border-[#D9CBEB] dark:border-[#3E2E5E] flex flex-col items-center justify-center leading-tight tabular-nums shrink-0 shadow-xs">
          <span className="text-sm font-semibold text-[#2D1146] dark:text-[#EDE7F6] whitespace-nowrap">
            {formatNumber(pageNumber, lang)} / {formatNumber(totalPages, lang)}
          </span>
          {printedPage !== null && (
            <span className="text-[11px] text-[#6B4A8E] dark:text-[#B79ADB] whitespace-nowrap">
              {t.book.printedPageShort} {formatNumber(printedPage, lang)}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={pageNumber >= totalPages}
          onClick={() => {
            setPageNumber((p) => Math.min(totalPages, p + 1));
            scrollAreaRef.current?.scrollTo({ top: 0 });
          }}
          aria-label={t.book.nextPage}
          className="flex-1 min-w-0 min-h-[52px] px-3 sm:px-5 rounded-xl bg-white dark:bg-[#211833] border border-[#D9CBEB] dark:border-[#3E2E5E] text-[#2D1146] dark:text-[#EDE7F6] hover:bg-[#F8F6F1] dark:hover:bg-[#34264F] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold shadow-xs transition cursor-pointer"
        >
          <span className="truncate">{t.book.nextPage}</span>
          <ChevronRight className="w-5 h-5 shrink-0" />
        </button>
      </div>
    </div>
    </div>
  );
};
