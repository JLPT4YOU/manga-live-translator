import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Check, CheckCheck, Eye, Pencil, ScrollText, X } from 'lucide-react';
import type {
  ChapterMeta,
  MangaFontStyle,
  ReaderViewMode,
  ReadingLayoutMode,
} from '../../types/manga.types.ts';
import type { ResolvedColorScheme } from '../../hooks/useColorScheme.ts';
import { ReaderExtraTools } from './ReaderExtraTools.tsx';

interface ReaderToolbarProps {
  meta: ChapterMeta;
  totalPages: number;
  doneCount: number;
  totalTokens: number;
  progressPercent: number;
  readingLayout: ReadingLayoutMode;
  onReadingLayoutChange: (layout: ReadingLayoutMode) => void;
  viewMode: ReaderViewMode;
  onViewModeChange: (mode: ReaderViewMode) => void;
  onPeekStart: () => void;
  onPeekEnd: () => void;
  fontStyle: MangaFontStyle;
  onFontStyleChange: (style: MangaFontStyle) => void;
  fontScale: number;
  onFontScaleChange: (scale: number) => void;
  onTranslateAll: () => void;
  exportProgress: string | null;
  onExportChapter: (maxPage?: number) => void;
  restoredFromCache: boolean;
  onRefreshChapterPages?: () => void;
  isExtracting?: boolean;
  onJumpToPage?: (pageIndex: number) => void;
  onRenameTitle?: (newTitle: string) => void;
  resolvedTheme: ResolvedColorScheme;
  onToggleTheme: () => void;
  onEnterFocusMode: () => void;
  onBackToDetail?: () => void;
}

export function ReaderToolbar({
  meta,
  totalPages,
  doneCount,
  totalTokens,
  progressPercent,
  readingLayout,
  onReadingLayoutChange,
  viewMode,
  onViewModeChange,
  onPeekStart,
  onPeekEnd,
  fontStyle,
  onFontStyleChange,
  fontScale,
  onFontScaleChange,
  onTranslateAll,
  exportProgress,
  onExportChapter,
  restoredFromCache,
  onRefreshChapterPages,
  isExtracting = false,
  onJumpToPage,
  onRenameTitle,
  resolvedTheme,
  onToggleTheme,
  onEnterFocusMode,
  onBackToDetail,
}: ReaderToolbarProps) {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');

  const startEditTitle = () => {
    setDraftTitle(meta.title);
    setIsEditingTitle(true);
  };

  const commitEditTitle = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftTitle.trim();
    if (trimmed && onRenameTitle) {
      onRenameTitle(trimmed);
    }
    setIsEditingTitle(false);
  };

  const statsTooltip = [
    `Đã dịch ${doneCount}/${totalPages} trang (${progressPercent}%)`,
    restoredFromCache ? 'Đã lưu sẵn' : '',
    totalTokens > 0 ? `${totalTokens.toLocaleString('vi-VN')} tok` : '',
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-1.5 sm:gap-2">
      <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-1.5">
        {isEditingTitle ? (
          <form onSubmit={commitEditTitle} className="flex min-w-0 flex-1 items-center gap-1">
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setIsEditingTitle(false)}
              autoFocus
              maxLength={120}
              aria-label="Chỉnh sửa tiêu đề chương"
              className="h-8 min-w-0 flex-1 rounded-lg border border-blue-500 bg-white px-2 text-xs font-semibold text-zinc-900 focus:outline-none dark:bg-zinc-800 dark:text-zinc-100"
            />
            <button
              type="submit"
              title="Lưu tiêu đề"
              aria-label="Lưu tiêu đề"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-blue-600 text-white transition-colors hover:bg-blue-700"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setIsEditingTitle(false)}
              title="Huỷ"
              aria-label="Huỷ sửa tiêu đề"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        ) : (
          <>
            {onBackToDetail && (
              <button
                type="button"
                onClick={onBackToDetail}
                title="Quay lại trang thông tin truyện"
                aria-label="Quay lại trang chi tiết truyện"
                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Chi tiết</span>
              </button>
            )}
            <h1
              title={meta.title}
              className="truncate text-xs font-semibold text-zinc-900 sm:text-sm dark:text-zinc-100"
            >
              {meta.title}
            </h1>
            {onRenameTitle && (
              <button
                type="button"
                onClick={startEditTitle}
                title="Sửa tiêu đề"
                aria-label="Sửa tiêu đề chương"
                className="hidden h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 sm:inline-flex dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
            <span
              title={statsTooltip}
              className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
            >
              {doneCount}/{totalPages}
            </span>
          </>
        )}
      </div>

      <div
        className={`${
          isEditingTitle ? 'hidden sm:flex' : 'flex'
        } shrink-0 items-center gap-1 sm:gap-1.5`}
      >
        <div
          role="group"
          aria-label="Chế độ hiển thị trang"
          className="hidden items-center rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 lg:inline-flex dark:border-zinc-700 dark:bg-zinc-800"
        >
          {(
            [
              ['translated', 'Bản dịch'],
              ['original', 'Bản gốc'],
              ['split', 'Song song'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              aria-pressed={viewMode === mode}
              onClick={() => onViewModeChange(mode)}
              className={`h-7 cursor-pointer rounded-md px-2 text-xs font-medium transition-colors ${
                viewMode === mode
                  ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-900 dark:text-zinc-100'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onReadingLayoutChange(readingLayout === 'paged' ? 'scroll' : 'paged')}
          aria-label={
            readingLayout === 'paged' ? 'Chuyển sang cuộn dọc' : 'Chuyển sang đọc từng trang'
          }
          title={
            readingLayout === 'paged'
              ? 'Đang đọc từng trang — Bấm để chuyển Cuộn dọc'
              : 'Đang đọc cuộn dọc — Bấm để chuyển Từng trang'
          }
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 md:hidden dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
        >
          {readingLayout === 'paged' ? (
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <div
          role="group"
          aria-label="Kiểu đọc"
          className="hidden items-center rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 md:inline-flex dark:border-zinc-700 dark:bg-zinc-800"
        >
          <button
            type="button"
            aria-pressed={readingLayout === 'paged'}
            onClick={() => onReadingLayoutChange('paged')}
            title="Đọc từng trang"
            className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors ${
              readingLayout === 'paged'
                ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-900 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Từng trang</span>
          </button>
          <button
            type="button"
            aria-pressed={readingLayout === 'scroll'}
            onClick={() => onReadingLayoutChange('scroll')}
            title="Đọc cuộn dọc"
            className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors ${
              readingLayout === 'scroll'
                ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-900 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">Cuộn dọc</span>
          </button>
        </div>

        <button
          type="button"
          onPointerDown={onPeekStart}
          onPointerUp={onPeekEnd}
          onPointerLeave={onPeekEnd}
          aria-label="Nhấn giữ để xem bản gốc"
          title="Nhấn giữ chuột hoặc phím Alt để đối chiếu chữ gốc"
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors select-none hover:bg-zinc-50 active:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 dark:active:bg-zinc-600"
        >
          <Eye className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400" aria-hidden="true" />
        </button>

        {doneCount < totalPages && (
          <button
            type="button"
            onClick={onTranslateAll}
            title="Dịch toàn bộ chương"
            aria-label="Dịch toàn bộ chương"
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 sm:px-2.5"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Dịch hết</span>
          </button>
        )}

        <ReaderExtraTools
          title={meta.title}
          totalPages={totalPages}
          doneCount={doneCount}
          progressPercent={progressPercent}
          totalTokens={totalTokens}
          restoredFromCache={restoredFromCache}
          isDemo={meta.isDemo}
          readingLayout={readingLayout}
          onReadingLayoutChange={onReadingLayoutChange}
          viewMode={viewMode}
          onViewModeChange={onViewModeChange}
          fontStyle={fontStyle}
          onFontStyleChange={onFontStyleChange}
          fontScale={fontScale}
          onFontScaleChange={onFontScaleChange}
          exportProgress={exportProgress}
          onExportChapter={onExportChapter}
          onRefreshChapterPages={onRefreshChapterPages}
          isExtracting={isExtracting}
          onJumpToPage={onJumpToPage}
          onStartEditTitle={onRenameTitle ? startEditTitle : undefined}
          resolvedTheme={resolvedTheme}
          onToggleTheme={onToggleTheme}
          onEnterFocusMode={onEnterFocusMode}
        />
      </div>
    </div>
  );
}
