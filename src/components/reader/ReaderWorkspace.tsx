import { useCallback, useEffect, useState } from 'react';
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

interface ReaderWorkspaceProps {
  meta: ChapterMeta;
  pages: MangaPageItem[];
  viewMode: ReaderViewMode;
  onViewModeChange: (mode: ReaderViewMode) => void;
  readingLayout: ReadingLayoutMode;
  onReadingLayoutChange: (layout: ReadingLayoutMode) => void;
  isPeekingOriginal: boolean;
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
}

export function ReaderWorkspace({
  meta,
  pages,
  viewMode,
  onViewModeChange,
  readingLayout,
  onReadingLayoutChange,
  isPeekingOriginal,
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
}: ReaderWorkspaceProps) {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [exportProgress, setExportProgress] = useState<string | null>(null);

  useEffect(() => {
    setCurrentPageIndex(0);
  }, [meta.sourceUrl, pages.length]);

  const safeIndex = Math.min(currentPageIndex, Math.max(0, pages.length - 1));
  const canGoPrev = safeIndex > 0;
  const canGoNext = safeIndex < pages.length - 1;

  useEffect(() => {
    if (readingLayout === 'paged' && pages.length > 0) {
      onSmartFocusPage(safeIndex);
    }
  }, [readingLayout, safeIndex, pages.length, onSmartFocusPage]);

  const goToPage = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= pages.length) return;
      setCurrentPageIndex(nextIndex);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [pages.length]
  );

  useEffect(() => {
    if (readingLayout !== 'paged') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('dialog[open]')) return;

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
    <main className="mx-auto max-w-6xl px-3 pt-5 pb-24 sm:px-6">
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
      />

      {readingLayout === 'paged' && currentPage ? (
        <div className={`mx-auto ${viewMode === 'split' ? 'max-w-6xl' : 'max-w-[780px]'}`}>
          <PagedNavigator
            pages={pages}
            currentIndex={safeIndex}
            canGoPrev={canGoPrev}
            canGoNext={canGoNext}
            onGoToPage={goToPage}
          />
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
            canGoPrev={canGoPrev}
            canGoNext={canGoNext}
            onPrevPage={() => goToPage(safeIndex - 1)}
            onNextPage={() => goToPage(safeIndex + 1)}
          />
        </div>
      ) : (
        <div className={`mx-auto space-y-8 ${viewMode === 'split' ? 'max-w-6xl' : 'max-w-[780px]'}`}>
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
            />
          ))}
        </div>
      )}
    </main>
  );
}
