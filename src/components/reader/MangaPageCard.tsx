import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ImageOff,
  Loader2,
  RefreshCw,
  RotateCw,
} from 'lucide-react';
import type { MangaFontStyle, MangaPageItem, ReaderViewMode, SpeechBubble } from '../../types/manga.types.ts';
import { useBubbleCanvasCleaner } from '../../hooks/useBubbleCanvasCleaner.ts';
import { usePageImageLoader } from '../../hooks/usePageImageLoader.ts';
import { BubbleOverlay } from './BubbleOverlay.tsx';

interface MangaPageCardProps {
  page: MangaPageItem;
  totalPages: number;
  viewMode: ReaderViewMode;
  isPeekingOriginal: boolean;
  fontStyle: MangaFontStyle;
  fontScale?: number;
  onVisible: (pageIndex: number) => void;
  onManualTranslate?: (pageIndex: number) => void;
  disableAutoLoad?: boolean;
  deferFirstPageImage?: boolean;
  onRetryPage: (pageIndex: number) => void;
  onApplyColors: (pageIndex: number, enriched: SpeechBubble[]) => void;
  onSelectBubble: (pageIndex: number, bubble: SpeechBubble) => void;
  isPagedMode?: boolean;
  isFocusMode?: boolean;
  canGoPrev?: boolean;
  canGoNext?: boolean;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  onInViewportCenter?: (pageIndex: number) => void;
  onImageSettled?: (pageIndex: number, success: boolean) => void;
}

export function MangaPageCard({
  page, totalPages, viewMode, isPeekingOriginal, fontStyle, fontScale = 1,
  onVisible, onManualTranslate, disableAutoLoad = false, deferFirstPageImage = false,
  onRetryPage, onApplyColors, onSelectBubble, isPagedMode = false, isFocusMode = false,
  canGoPrev = false, canGoNext = false, onPrevPage, onNextPage, onInViewportCenter, onImageSettled,
}: MangaPageCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const translatedBoxRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [dimensions, setDimensions] = useState({ width: 760, height: 1080 });

  const {
    effectiveImageUrl,
    imgLoaded,
    imgError,
    isReloading,
    showReloadButton,
    reloadImage,
    handleImgLoad,
    handleImgError,
  } = usePageImageLoader(page.displayUrl, page.status, imgRef);

  useEffect(() => {
    if (imgLoaded) {
      onImageSettled?.(page.index, true);
    } else if (imgError) {
      onImageSettled?.(page.index, false);
    }
  }, [imgLoaded, imgError, page.index, onImageSettled]);

  const { cleanCanvasRef, refinedBoxes, cleanedBubbleIds, sampledColors } = useBubbleCanvasCleaner(
    imgRef, imgLoaded, effectiveImageUrl, page.index, page.bubbles, onApplyColors
  );

  useEffect(() => {
    if (isPagedMode || disableAutoLoad) return;
    const el = cardRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onVisible(page.index);
      },
      { rootMargin: '650px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [page.index, isPagedMode, disableAutoLoad, onVisible]);

  useEffect(() => {
    if (isPagedMode || !onInViewportCenter) return;
    const el = cardRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onInViewportCenter(page.index);
      },
      { rootMargin: '-35% 0px -35% 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [page.index, isPagedMode, onInViewportCenter]);

  useEffect(() => {
    const box = translatedBoxRef.current;
    if (!box) return;
    const updateSize = () => {
      const rect = box.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) setDimensions({ width: rect.width, height: rect.height });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(box);
    return () => ro.disconnect();
  }, [imgLoaded, viewMode]);

  const isLcpCandidate = page.index === 0 && !deferFirstPageImage;
  const visibleBubbleCount = page.bubbles.filter((b) => !b.hidden).length;
  const showOverlays = viewMode !== 'original' && !isPeekingOriginal && !imgError;
  const fitViewport = isPagedMode && isFocusMode;

  const renderReloadImageButton = () => (
    <button
      type="button"
      onClick={reloadImage}
      disabled={isReloading}
      title="Tải lại ảnh của trang này"
      className={`inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors disabled:opacity-60 ${
        imgError
          ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-900/60'
          : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-zinc-100'
      }`}
    >
      <RotateCw className={`h-3 w-3 ${isReloading ? 'animate-spin' : ''}`} aria-hidden="true" />
      <span>{isReloading ? 'Đang tải...' : 'Tải lại ảnh'}</span>
    </button>
  );

  const renderTranslatedPane = () => (
    <div
      ref={translatedBoxRef}
      className={`relative overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900 ${
        fitViewport ? 'mx-auto inline-block max-w-full' : 'w-full'
      } ${!imgLoaded && (!isPagedMode || imgError) ? 'min-h-[320px]' : ''}`}
    >
      {page.status === 'translating' && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-1 overflow-hidden bg-blue-100 dark:bg-blue-950">
          <div className="animate-progress-slide h-full w-1/3 rounded-full bg-blue-600" />
        </div>
      )}

      <img
        ref={imgRef}
        src={effectiveImageUrl}
        alt={`Trang truyện ${page.index + 1}`}
        crossOrigin="anonymous"
        {...(isLcpCandidate ? { fetchPriority: 'high' } : { loading: 'lazy' })}
        onLoad={handleImgLoad}
        onError={handleImgError}
        className={`block select-none ${
          fitViewport ? 'max-h-[97dvh] w-auto max-w-full object-contain' : 'h-auto w-full'
        }`}
      />

      {imgError && (
        <div className="pointer-events-none absolute inset-0 z-[25] flex items-center justify-center p-3">
          <div className="pointer-events-auto flex flex-col items-center gap-2 rounded-xl border border-zinc-200/90 bg-white/95 px-4 py-3 text-center shadow-sm backdrop-blur-xs dark:border-zinc-700 dark:bg-zinc-900/95">
            <ImageOff className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
              Không tải được ảnh trang {page.index + 1}
            </span>
            {renderReloadImageButton()}
          </div>
        </div>
      )}

      <canvas
        ref={cleanCanvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-[2] h-full w-full select-none ${
          showOverlays && page.bubbles.length > 0 ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {showOverlays &&
        page.bubbles.map((bubble) => (
          <BubbleOverlay
            key={bubble.id}
            bubble={bubble}
            pageIndex={page.index}
            renderedWidth={dimensions.width}
            renderedHeight={dimensions.height}
            fontStyle={fontStyle}
            fontScale={fontScale}
            refinedBox={refinedBoxes[bubble.id]}
            isCanvasCleaned={cleanedBubbleIds.has(bubble.id)}
            sampledColor={sampledColors[bubble.id]}
            onSelectBubble={(b) => onSelectBubble(page.index, b)}
          />
        ))}

      {isPagedMode && (
        <>
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={onPrevPage}
            aria-label="Trang trước"
            title="Click nửa trái để lùi trang (←)"
            className="group/nav absolute inset-y-0 left-0 z-[5] flex w-[36%] cursor-w-resize items-center justify-start bg-transparent pl-2.5 focus:outline-none disabled:cursor-default"
          >
            {canGoPrev && (
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200/80 bg-white/90 text-zinc-800 opacity-0 shadow-sm transition-opacity group-hover/nav:opacity-100 dark:border-zinc-700/80 dark:bg-zinc-900/90 dark:text-zinc-100">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={onNextPage}
            aria-label="Trang tiếp theo"
            title="Click nửa phải để qua trang (→)"
            className="group/nav absolute inset-y-0 right-0 z-[5] flex w-[36%] cursor-e-resize items-center justify-end bg-transparent pr-2.5 focus:outline-none disabled:cursor-default"
          >
            {canGoNext && (
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200/80 bg-white/90 text-zinc-800 opacity-0 shadow-sm transition-opacity group-hover/nav:opacity-100 dark:border-zinc-700/80 dark:bg-zinc-900/90 dark:text-zinc-100">
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
          </button>
        </>
      )}
    </div>
  );

  return (
    <article
      id={`manga-page-${page.index}`}
      ref={cardRef}
      className={`mx-auto w-full scroll-mt-16 ${fitViewport ? 'flex flex-col items-center' : ''}`}
    >
      {!fitViewport && (
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Trang {page.index + 1} / {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            {page.status === 'idle' && (
              <button
                type="button"
                onClick={() => (onManualTranslate ?? onVisible)(page.index)}
                className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
              >
                <Clock className="h-3 w-3 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
                <span>Dịch trang này</span>
              </button>
            )}

            {(page.status === 'queued' || page.status === 'translating') && (
              <span className="inline-flex min-h-7 items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                <span>{page.status === 'queued' ? 'Đang chờ dịch...' : 'Đang dịch thoại...'}</span>
              </span>
            )}

            {page.status === 'done' && (
              <>
                <span className="inline-flex min-h-7 items-center gap-1 rounded-md bg-zinc-200/60 px-2 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>{visibleBubbleCount} thoại</span>
                </span>
                <button
                  type="button"
                  onClick={() => onRetryPage(page.index)}
                  title="Quét và dịch lại trang này"
                  className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Dịch lại</span>
                </button>
              </>
            )}

            {page.status === 'error' && (
              <button
                type="button"
                onClick={() => onRetryPage(page.index)}
                className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50"
              >
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            )}

            {showReloadButton && renderReloadImageButton()}
          </div>
        </div>
      )}

      {page.status === 'error' && page.errorMessage && (
        <div role="alert" className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {page.errorMessage}
        </div>
      )}

      {viewMode === 'split' ? (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
            <img
              src={effectiveImageUrl}
              alt={`Bản gốc trang ${page.index + 1}`}
              loading="lazy"
              onError={handleImgError}
              className="block h-auto w-full select-none"
            />
          </div>
          {renderTranslatedPane()}
        </div>
      ) : (
        renderTranslatedPane()
      )}
    </article>
  );
}
