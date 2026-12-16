import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type {
  MangaFontStyle,
  MangaPageItem,
  ReaderViewMode,
  SpeechBubble,
} from '../../types/manga.types.ts';
import { enrichBubblesWithSampledColors } from '../../utils/bubbleColorSampler.ts';
import { BubbleOverlay } from './BubbleOverlay.tsx';

interface MangaPageCardProps {
  page: MangaPageItem;
  totalPages: number;
  viewMode: ReaderViewMode;
  isPeekingOriginal: boolean;
  fontStyle: MangaFontStyle;
  onVisible: (pageIndex: number) => void;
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
}

export function MangaPageCard({
  page,
  totalPages,
  viewMode,
  isPeekingOriginal,
  fontStyle,
  onVisible,
  onRetryPage,
  onApplyColors,
  onSelectBubble,
  isPagedMode = false,
  isFocusMode = false,
  canGoPrev = false,
  canGoNext = false,
  onPrevPage,
  onNextPage,
  onInViewportCenter,
}: MangaPageCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const translatedBoxRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [imgLoaded, setImgLoaded] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 760, height: 1080 });

  // Lazy scroll trigger in scroll mode (paged mode is orchestrated by smart sliding-window prefetch)
  useEffect(() => {
    if (isPagedMode) return;
    const el = cardRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onVisible(page.index);
        }
      },
      { rootMargin: '650px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [page.index, isPagedMode, onVisible]);

  // Track which page is centered in viewport during scroll mode to save reading progress
  useEffect(() => {
    if (isPagedMode || !onInViewportCenter) return;
    const el = cardRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onInViewportCenter(page.index);
        }
      },
      { rootMargin: '-35% 0px -35% 0px', threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [page.index, isPagedMode, onInViewportCenter]);

  // Measure rendered container dimensions for responsive Vietnamese font sizing
  useEffect(() => {
    const box = translatedBoxRef.current;
    if (!box) return;

    const updateSize = () => {
      const rect = box.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setDimensions({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(box);
    return () => ro.disconnect();
  }, [imgLoaded, viewMode]);

  // Sample actual bubble background pixel colors once image & bubbles are ready
  useEffect(() => {
    if (!imgLoaded || !imgRef.current || page.bubbles.length === 0) return;
    const needsSampling = page.bubbles.some((b) => !b.fillColor);
    if (!needsSampling) return;

    const enriched = enrichBubblesWithSampledColors(imgRef.current, page.bubbles);
    onApplyColors(page.index, enriched);
  }, [imgLoaded, page.bubbles, page.index, onApplyColors]);

  const isLcpCandidate = page.index === 0;
  const visibleBubbleCount = page.bubbles.filter((b) => !b.hidden).length;
  const showOverlays = viewMode !== 'original' && !isPeekingOriginal;

  const fitViewport = isPagedMode && isFocusMode;

  const renderTranslatedPane = () => (
    <div
      ref={translatedBoxRef}
      className={`relative overflow-hidden rounded-lg bg-slate-900 shadow-2xl ring-1 ring-white/10 sm:rounded-xl ${
        fitViewport ? 'mx-auto inline-block max-w-full' : 'w-full'
      }`}
    >
      <img
        ref={imgRef}
        src={page.displayUrl}
        alt={`Trang truyện ${page.index + 1}`}
        crossOrigin="anonymous"
        {...(isLcpCandidate ? { fetchPriority: 'high' } : { loading: 'lazy' })}
        onLoad={() => setImgLoaded(true)}
        className={`block select-none ${
          fitViewport ? 'max-h-[97dvh] w-auto max-w-full object-contain' : 'h-auto w-full'
        }`}
      />

      {page.status === 'translating' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden bg-slate-950/20">
          <div className="animate-scan-beam h-14 w-full bg-gradient-to-b from-transparent via-amber-400/35 to-transparent" />
        </div>
      )}

      {showOverlays &&
        page.bubbles.map((bubble) => (
          <BubbleOverlay
            key={bubble.id}
            bubble={bubble}
            renderedWidth={dimensions.width}
            renderedHeight={dimensions.height}
            fontStyle={fontStyle}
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
            className="group/nav absolute inset-y-0 left-0 z-[5] flex w-[38%] cursor-w-resize items-center justify-start bg-transparent pl-3 focus:outline-none disabled:cursor-default"
          >
            {canGoPrev && (
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white opacity-0 shadow-lg backdrop-blur-sm transition-opacity group-hover/nav:opacity-100">
                <ChevronLeft className="h-5 w-5" />
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={!canGoNext}
            onClick={onNextPage}
            aria-label="Trang tiếp theo"
            title="Click nửa phải để qua trang (→)"
            className="group/nav absolute inset-y-0 right-0 z-[5] flex w-[38%] cursor-e-resize items-center justify-end bg-transparent pr-3 focus:outline-none disabled:cursor-default"
          >
            {canGoNext && (
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white opacity-0 shadow-lg backdrop-blur-sm transition-opacity group-hover/nav:opacity-100">
                <ChevronRight className="h-5 w-5" />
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
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 px-1 sm:mb-2 sm:gap-2">
          <span className="text-[11px] font-semibold text-slate-400 sm:text-xs">
            Trang {page.index + 1} / {totalPages}
          </span>

        <div className="flex items-center gap-2">
          {page.status === 'idle' && (
            <button
              type="button"
              onClick={() => onVisible(page.index)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/10"
            >
              <Clock className="h-3 w-3 text-slate-400" />
              <span>Chờ cuộn tới (Bấm dịch ngay)</span>
            </button>
          )}

          {(page.status === 'queued' || page.status === 'translating') && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>
                {page.status === 'queued' ? 'Đang trong hàng đợi...' : 'AI đang quét & dịch thoại...'}
              </span>
            </span>
          )}

          {page.status === 'done' && (
            <>
              <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                <span>{visibleBubbleCount} khung thoại</span>
              </span>
              <button
                type="button"
                onClick={() => onRetryPage(page.index)}
                title="Quét và dịch lại trang này"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-300 transition hover:border-amber-400/40 hover:text-white"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Dịch lại</span>
              </button>
            </>
          )}

          {page.status === 'error' && (
            <button
              type="button"
              onClick={() => onRetryPage(page.index)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
            >
              <AlertTriangle className="h-3 w-3 text-rose-400" />
              <span>Thử dịch lại</span>
            </button>
          )}
        </div>
      </div>
      )}

      {page.status === 'error' && page.errorMessage && (
        <div className="mb-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
          {page.errorMessage}
        </div>
      )}

      {viewMode === 'split' ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="overflow-hidden rounded-xl bg-slate-900 shadow-xl ring-1 ring-white/10">
            <img
              src={page.displayUrl}
              alt={`Bản gốc trang ${page.index + 1}`}
              loading="lazy"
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
