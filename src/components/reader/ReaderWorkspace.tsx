import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Loader2, Minimize2 } from 'lucide-react';
import type {
  ChapterMeta,
  MangaFontStyle,
  MangaPageItem,
  ReaderViewMode,
  ReadingLayoutMode,
  SpeechBubble,
} from '../../types/manga.types.ts';
import { exportChapterAsOfflineHtml } from '../../utils/exportTranslatedManga.ts';
import { MangaPageCard } from './MangaPageCard.tsx';
import { PagedNavigator } from './PagedNavigator.tsx';
import { ReaderToolbar } from './ReaderToolbar.tsx';
import { ResumePromptDialog } from './ResumePromptDialog.tsx';

interface ReaderWorkspaceProps {
  meta: ChapterMeta;
  pages: MangaPageItem[];
  viewMode: ReaderViewMode;
  onViewModeChange: (mode: ReaderViewMode) => void;
  readingLayout: ReadingLayoutMode;
  onReadingLayoutChange: (layout: ReadingLayoutMode) => void;
  isPeekingOriginal: boolean;
  onPeekStart: () => void;
  onPeekEnd: () => void;
  fontStyle: MangaFontStyle;
  onFontStyleChange: (style: MangaFontStyle) => void;
  extractError: string | null;
  hasActiveApiKey: boolean;
  onOpenSettings: () => void;
  onPageVisible: (idx: number) => void;
  onSmartFocusPage: (idx: number) => void;
  onRetryPage: (idx: number) => void;
  onTranslateAll: () => void;
  onApplyColors: (idx: number, enriched: SpeechBubble[]) => void;
  onSelectBubble: (pageIdx: number, bubble: SpeechBubble) => void;
  restoredFromCache?: boolean;
  isFocusMode: boolean;
  onEnterFocusMode: () => void;
  onExitFocusMode: () => void;
  onRefreshChapterPages?: () => void;
  isExtracting?: boolean;
  onReadingProgressChange?: (pageIndex: number) => void;
}

export function ReaderWorkspace({
  meta,
  pages,
  viewMode,
  onViewModeChange,
  readingLayout,
  onReadingLayoutChange,
  isPeekingOriginal,
  onPeekStart,
  onPeekEnd,
  fontStyle,
  onFontStyleChange,
  extractError,
  hasActiveApiKey,
  onOpenSettings,
  onPageVisible,
  onSmartFocusPage,
  onRetryPage,
  onTranslateAll,
  onApplyColors,
  onSelectBubble,
  restoredFromCache = false,
  isFocusMode,
  onEnterFocusMode,
  onExitFocusMode,
  onRefreshChapterPages,
  isExtracting = false,
  onReadingProgressChange,
}: ReaderWorkspaceProps) {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [pendingResumeIdx, setPendingResumeIdx] = useState<number | null>(null);
  const [exportProgress, setExportProgress] = useState<string | null>(null);
  const preloadedUrlsRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const promptedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const savedIdx = Math.max(0, Math.min(meta.lastPageIndex || 0, Math.max(0, pages.length - 1)));
    preloadedUrlsRef.current.clear();

    if (savedIdx > 0 && promptedUrlRef.current !== meta.sourceUrl) {
      promptedUrlRef.current = meta.sourceUrl;
      setPendingResumeIdx(savedIdx);
      setCurrentPageIndex(0);
    } else if (promptedUrlRef.current !== meta.sourceUrl) {
      promptedUrlRef.current = meta.sourceUrl;
      setPendingResumeIdx(null);
      setCurrentPageIndex(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.sourceUrl, pages.length]);

  const jumpToScrollPage = useCallback((idx: number) => {
    setTimeout(() => {
      document.getElementById(`manga-page-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, []);

  const handleConfirmResume = () => {
    const target = pendingResumeIdx ?? 0;
    setPendingResumeIdx(null);
    setCurrentPageIndex(target);
    if (readingLayout === 'scroll') {
      jumpToScrollPage(target);
    }
  };

  const handleStartOver = () => {
    setPendingResumeIdx(null);
    setCurrentPageIndex(0);
    onReadingProgressChange?.(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const safeIndex = Math.min(currentPageIndex, Math.max(0, pages.length - 1));
  const canGoPrev = safeIndex > 0;
  const canGoNext = safeIndex < pages.length - 1;

  useEffect(() => {
    if (pendingResumeIdx === null && readingLayout === 'paged' && pages.length > 0 && onReadingProgressChange) {
      onReadingProgressChange(safeIndex);
    }
  }, [pendingResumeIdx, readingLayout, safeIndex, pages.length, onReadingProgressChange]);

  // Smart translation prefetch (+5 pages) + instant browser image preloading for zero-lag Next click
  useEffect(() => {
    if (pages.length === 0 || pendingResumeIdx !== null) return;

    if (readingLayout === 'paged') {
      onSmartFocusPage(safeIndex);
    }

    for (let offset = 1; offset <= 5; offset += 1) {
      const nextPage = pages[safeIndex + offset];
      if (!nextPage || preloadedUrlsRef.current.has(nextPage.displayUrl)) continue;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = nextPage.displayUrl;
      preloadedUrlsRef.current.set(nextPage.displayUrl, img);
    }

    if (preloadedUrlsRef.current.size > 14) {
      const oldestKey = preloadedUrlsRef.current.keys().next().value;
      if (oldestKey) preloadedUrlsRef.current.delete(oldestKey);
    }
  }, [pendingResumeIdx, readingLayout, safeIndex, pages, onSmartFocusPage]);

  const goToPage = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= pages.length) return;
      setCurrentPageIndex(nextIndex);
      if (readingLayout === 'scroll') {
        jumpToScrollPage(nextIndex);
        onReadingProgressChange?.(nextIndex);
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
    },
    [pages.length, readingLayout, jumpToScrollPage, onReadingProgressChange]
  );

  useEffect(() => {
    if (readingLayout !== 'paged') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (inInput || target?.isContentEditable || document.querySelector('dialog[open]')) return;

      if (e.key === 'ArrowLeft' && canGoPrev) {
        e.preventDefault();
        goToPage(safeIndex - 1);
      } else if (e.key === 'ArrowRight' && canGoNext) {
        e.preventDefault();
        goToPage(safeIndex + 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [readingLayout, canGoPrev, canGoNext, safeIndex, goToPage]);

  const doneCount = pages.filter((p) => p.status === 'done').length;
  const totalTokens = pages.reduce((sum, p) => sum + (p.tokensUsed || 0), 0);
  const progressPercent = pages.length > 0 ? Math.round((doneCount / pages.length) * 100) : 0;
  const currentPage = pages[safeIndex];

  const handleExportChapter = async () => {
    if (exportProgress || pages.length === 0) return;
    setExportProgress(`0/${pages.length}`);
    try {
      await exportChapterAsOfflineHtml(meta.title, pages, fontStyle, (done, total) => {
        setExportProgress(`${done}/${total}`);
      });
    } finally {
      setExportProgress(null);
    }
  };

  return (
    <main
      className={`mx-auto ${
        isFocusMode
          ? 'max-w-7xl px-1 py-1 sm:px-3 sm:py-1.5'
          : 'max-w-6xl px-1.5 pt-2 pb-14 sm:px-6 sm:pt-5 sm:pb-24'
      }`}
    >
      {!isFocusMode && (
        <ReaderToolbar
          meta={meta}
          totalPages={pages.length}
          doneCount={doneCount}
          totalTokens={totalTokens}
          progressPercent={progressPercent}
          readingLayout={readingLayout}
          onReadingLayoutChange={onReadingLayoutChange}
          viewMode={viewMode}
          onViewModeChange={onViewModeChange}
          fontStyle={fontStyle}
          onFontStyleChange={onFontStyleChange}
          onTranslateAll={onTranslateAll}
          exportProgress={exportProgress}
          onExportChapter={() => void handleExportChapter()}
          hasActiveApiKey={hasActiveApiKey}
          onOpenSettings={onOpenSettings}
          extractError={extractError}
          restoredFromCache={restoredFromCache}
          onEnterFocusMode={onEnterFocusMode}
          onRefreshChapterPages={onRefreshChapterPages}
          isExtracting={isExtracting}
          onJumpToPage={goToPage}
        />
      )}

      {readingLayout === 'paged' && currentPage ? (
        <div
          className={`mx-auto ${
            isFocusMode ? 'max-w-full' : viewMode === 'split' ? 'max-w-6xl' : 'max-w-[780px]'
          }`}
        >
          {!isFocusMode && (
            <PagedNavigator
              pages={pages}
              currentIndex={safeIndex}
              canGoPrev={canGoPrev}
              canGoNext={canGoNext}
              onGoToPage={goToPage}
            />
          )}

          <MangaPageCard
            key={currentPage.id}
            page={currentPage}
            totalPages={pages.length}
            viewMode={viewMode}
            isPeekingOriginal={isPeekingOriginal}
            fontStyle={fontStyle}
            onVisible={onPageVisible}
            onRetryPage={onRetryPage}
            onApplyColors={onApplyColors}
            onSelectBubble={onSelectBubble}
            isPagedMode
            isFocusMode={isFocusMode}
            canGoPrev={canGoPrev}
            canGoNext={canGoNext}
            onPrevPage={() => goToPage(safeIndex - 1)}
            onNextPage={() => goToPage(safeIndex + 1)}
          />
        </div>
      ) : (
        <div className={`mx-auto space-y-5 sm:space-y-8 ${viewMode === 'split' ? 'max-w-6xl' : 'max-w-[780px]'}`}>
          {pages.map((page) => (
            <MangaPageCard
              key={page.id}
              page={page}
              totalPages={pages.length}
              viewMode={viewMode}
              isPeekingOriginal={isPeekingOriginal}
              fontStyle={fontStyle}
              onVisible={onPageVisible}
              onRetryPage={onRetryPage}
              onApplyColors={onApplyColors}
              onSelectBubble={onSelectBubble}
              onInViewportCenter={
                pendingResumeIdx === null ? (idx) => onReadingProgressChange?.(idx) : undefined
              }
            />
          ))}
        </div>
      )}

      <ResumePromptDialog
        isOpen={pendingResumeIdx !== null}
        chapterTitle={meta.title}
        resumePageNumber={(pendingResumeIdx ?? 0) + 1}
        totalPages={pages.length}
        onResume={handleConfirmResume}
        onStartOver={handleStartOver}
      />

      {isFocusMode && (
        <div className="fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-[#0A0B10]/85 px-2.5 py-1.5 shadow-2xl backdrop-blur-xl">
          {readingLayout === 'paged' && (
            <>
              <button
                type="button"
                disabled={!canGoPrev}
                onClick={() => goToPage(safeIndex - 1)}
                aria-label="Trang trước"
                className="cursor-pointer rounded-full p-1.5 text-slate-200 transition hover:bg-white/10 disabled:opacity-30"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="inline-flex items-center gap-1 px-1.5 text-[11px] font-bold text-amber-300">
                {currentPage?.status === 'translating' && (
                  <Loader2 className="h-3 w-3 animate-spin" />
                )}
                {safeIndex + 1}/{pages.length}
              </span>
              <button
                type="button"
                disabled={!canGoNext}
                onClick={() => goToPage(safeIndex + 1)}
                aria-label="Trang sau"
                className="cursor-pointer rounded-full p-1.5 text-slate-200 transition hover:bg-white/10 disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="h-3.5 w-px bg-white/15" />
            </>
          )}

          <button
            type="button"
            onPointerDown={onPeekStart}
            onPointerUp={onPeekEnd}
            onPointerLeave={onPeekEnd}
            title="Giữ để xem chữ gốc"
            aria-label="Giữ xem gốc"
            className="cursor-pointer rounded-full p-1.5 text-slate-200 transition hover:bg-white/10"
          >
            <Eye className="h-4 w-4 text-amber-400" />
          </button>

          <button
            type="button"
            onClick={onExitFocusMode}
            title="Thoát toàn màn hình (Esc hoặc F)"
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/20"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>Thoát</span>
          </button>
        </div>
      )}
    </main>
  );
}
