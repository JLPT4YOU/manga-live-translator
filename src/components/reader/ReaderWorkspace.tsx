import React, { useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Eye, KeyRound, Loader2, Minimize2 } from 'lucide-react';
import type { ResolvedColorScheme } from '../../hooks/useColorScheme.ts';
import { HeaderBar } from '../layout/HeaderBar.tsx';
import type {
  ChapterMeta,
  MangaFontStyle,
  MangaPageItem,
  ReaderViewMode,
  ReadingLayoutMode,
  SpeechBubble,
} from '../../types/manga.types.ts';
import { useReaderNavigation } from '../../hooks/useReaderNavigation.ts';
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
  fontScale: number;
  onFontScaleChange: (scale: number) => void;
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
  onRenameTitle?: (newTitle: string) => void;
  initialPageIndex?: number;
  externalPageRequest?: { index: number; nonce: number } | null;
  onPageRouteChange?: (pageIndex: number) => void;
  urlInput: string;
  onUrlInputChange: (val: string) => void;
  onSubmitUrl: (e: React.FormEvent) => void;
  resolvedTheme: ResolvedColorScheme;
  onToggleTheme: () => void;
  onResetHome: () => void;
  onBackToDetail?: () => void;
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
  fontScale,
  onFontScaleChange,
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
  onRenameTitle,
  initialPageIndex,
  externalPageRequest,
  onPageRouteChange,
  urlInput,
  onUrlInputChange,
  onSubmitUrl,
  resolvedTheme,
  onToggleTheme,
  onResetHome,
  onBackToDetail,
}: ReaderWorkspaceProps) {
  const [exportProgress, setExportProgress] = useState<string | null>(null);

  const {
    safeIndex,
    canGoPrev,
    canGoNext,
    pendingResumeIdx,
    isJumping,
    goToPage,
    handleConfirmResume,
    handleStartOver,
    handleScrollPageVisible,
    handleScrollPageCenter,
    notifyPageImageSettled,
  } = useReaderNavigation({
    meta,
    pages,
    readingLayout,
    onSmartFocusPage,
    onReadingProgressChange,
    initialPageIndex,
    externalPageRequest,
    onPageRouteChange,
  });

  const doneCount = pages.filter((p) => p.status === 'done').length;
  const totalTokens = pages.reduce((sum, p) => sum + (p.tokensUsed || 0), 0);
  const progressPercent = pages.length > 0 ? Math.round((doneCount / pages.length) * 100) : 0;
  const currentPage = pages[safeIndex];

  const handleExportChapter = async (maxPage?: number) => {
    if (exportProgress || pages.length === 0) return;
    const clampedMax =
      typeof maxPage === 'number' && Number.isFinite(maxPage) && maxPage >= 1
        ? Math.min(pages.length, Math.floor(maxPage))
        : pages.length;
    const targetPages = pages.slice(0, clampedMax);
    const fileSuffix = clampedMax < pages.length ? `_tr1-${clampedMax}` : '';

    setExportProgress(`0/${targetPages.length}`);
    try {
      await exportChapterAsOfflineHtml(
        meta.title,
        targetPages,
        fontStyle,
        (done, total) => setExportProgress(`${done}/${total}`),
        fileSuffix,
        fontScale
      );
    } finally {
      setExportProgress(null);
    }
  };

  return (
    <>
      {!isFocusMode && (
        <HeaderBar
          urlInput={urlInput}
          onUrlInputChange={onUrlInputChange}
          onSubmitUrl={onSubmitUrl}
          isExtracting={isExtracting}
          hasChapter
          hasActiveApiKey={hasActiveApiKey}
          resolvedTheme={resolvedTheme}
          onToggleTheme={onToggleTheme}
          onOpenSettings={onOpenSettings}
          onResetHome={onResetHome}
          onEnterFocusMode={onEnterFocusMode}
          progressPercent={progressPercent}
        >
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
            onPeekStart={onPeekStart}
            onPeekEnd={onPeekEnd}
            fontStyle={fontStyle}
            onFontStyleChange={onFontStyleChange}
            fontScale={fontScale}
            onFontScaleChange={onFontScaleChange}
            onTranslateAll={onTranslateAll}
            exportProgress={exportProgress}
            onExportChapter={(maxPage) => void handleExportChapter(maxPage)}
            restoredFromCache={restoredFromCache}
            onRefreshChapterPages={onRefreshChapterPages}
            isExtracting={isExtracting}
            onJumpToPage={goToPage}
            onRenameTitle={onRenameTitle}
            resolvedTheme={resolvedTheme}
            onToggleTheme={onToggleTheme}
            onEnterFocusMode={onEnterFocusMode}
            onBackToDetail={onBackToDetail}
          />
        </HeaderBar>
      )}

      <main
        className={`mx-auto ${
          isFocusMode
            ? 'max-w-7xl px-1 py-1 sm:px-3 sm:py-1.5'
            : 'max-w-6xl px-2 pt-3 pb-16 sm:px-6 sm:pt-4 sm:pb-24'
        }`}
      >
        {!isFocusMode && meta.isDemo && !hasActiveApiKey && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
            <span>Đang xem bản mẫu. Để dịch link truyện từ web, vui lòng nhập Gemini API Key.</span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-amber-900 underline dark:text-amber-200"
            >
              <KeyRound className="h-3 w-3" aria-hidden="true" />
              <span>Mở cài đặt</span>
            </button>
          </div>
        )}

        {!isFocusMode && extractError && (
          <div
            role="alert"
            className="mb-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{extractError}</span>
          </div>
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
            fontScale={fontScale}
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
            onImageSettled={notifyPageImageSettled}
          />
        </div>
      ) : (
        <div
          className={`mx-auto space-y-5 sm:space-y-7 ${
            viewMode === 'split' ? 'max-w-6xl' : 'max-w-[780px]'
          }`}
        >
          {pages.map((page) => (
            <MangaPageCard
              key={page.id}
              page={page}
              totalPages={pages.length}
              viewMode={viewMode}
              isPeekingOriginal={isPeekingOriginal}
              fontStyle={fontStyle}
              fontScale={fontScale}
              onVisible={(idx) => handleScrollPageVisible(idx, onPageVisible)}
              onManualTranslate={onPageVisible}
              disableAutoLoad={pendingResumeIdx !== null || isJumping}
              deferFirstPageImage={
                pendingResumeIdx !== null ||
                safeIndex > 0 ||
                (typeof initialPageIndex === 'number' && initialPageIndex > 0)
              }
              onRetryPage={onRetryPage}
              onApplyColors={onApplyColors}
              onSelectBubble={onSelectBubble}
              onInViewportCenter={
                pendingResumeIdx === null && !isJumping ? handleScrollPageCenter : undefined
              }
              onImageSettled={notifyPageImageSettled}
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
        <div className="fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-zinc-300 bg-white/95 px-2 py-1 shadow-md dark:border-zinc-700 dark:bg-zinc-900/95">
          {readingLayout === 'paged' && (
            <>
              <button
                type="button"
                disabled={!canGoPrev}
                onClick={() => goToPage(safeIndex - 1)}
                aria-label="Trang trước"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-30 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="inline-flex items-center gap-1 px-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                {currentPage?.status === 'translating' && (
                  <Loader2 className="h-3 w-3 animate-spin text-blue-600 dark:text-blue-400" aria-hidden="true" />
                )}
                {safeIndex + 1}/{pages.length}
              </span>
              <button
                type="button"
                disabled={!canGoNext}
                onClick={() => goToPage(safeIndex + 1)}
                aria-label="Trang sau"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-30 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="mx-0.5 h-4 w-px bg-zinc-200 dark:bg-zinc-700" aria-hidden="true" />
            </>
          )}

          <button
            type="button"
            onPointerDown={onPeekStart}
            onPointerUp={onPeekEnd}
            onPointerLeave={onPeekEnd}
            title="Nhấn giữ để xem chữ gốc"
            aria-label="Nhấn giữ xem gốc"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-zinc-700 transition-colors select-none hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onExitFocusMode}
            title="Thoát toàn màn hình (Esc hoặc F)"
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-zinc-100 px-3 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thoát</span>
          </button>
        </div>
      )}
    </main>
    </>
  );
}
