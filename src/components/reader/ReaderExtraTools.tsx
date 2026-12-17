import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  CornerDownLeft,
  Download,
  Loader2,
  Maximize2,
  Minus,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  ScrollText,
  Sliders,
  Sun,
  Type,
} from 'lucide-react';
import type {
  MangaFontStyle,
  ReaderViewMode,
  ReadingLayoutMode,
} from '../../types/manga.types.ts';
import type { ResolvedColorScheme } from '../../hooks/useColorScheme.ts';

interface ReaderExtraToolsProps {
  title: string;
  totalPages: number;
  doneCount: number;
  progressPercent: number;
  totalTokens: number;
  restoredFromCache: boolean;
  isDemo?: boolean;
  readingLayout: ReadingLayoutMode;
  onReadingLayoutChange: (layout: ReadingLayoutMode) => void;
  viewMode: ReaderViewMode;
  onViewModeChange: (mode: ReaderViewMode) => void;
  fontStyle: MangaFontStyle;
  onFontStyleChange: (style: MangaFontStyle) => void;
  fontScale: number;
  onFontScaleChange: (scale: number) => void;
  exportProgress: string | null;
  onExportChapter: (maxPage?: number) => void;
  onRefreshChapterPages?: () => void;
  isExtracting?: boolean;
  onJumpToPage?: (pageIndex: number) => void;
  onStartEditTitle?: () => void;
  resolvedTheme: ResolvedColorScheme;
  onToggleTheme: () => void;
  onEnterFocusMode: () => void;
}

export function ReaderExtraTools({
  title,
  totalPages,
  doneCount,
  progressPercent,
  totalTokens,
  restoredFromCache,
  isDemo = false,
  readingLayout,
  onReadingLayoutChange,
  viewMode,
  onViewModeChange,
  fontStyle,
  onFontStyleChange,
  fontScale,
  onFontScaleChange,
  exportProgress,
  onExportChapter,
  onRefreshChapterPages,
  isExtracting = false,
  onJumpToPage,
  onStartEditTitle,
  resolvedTheme,
  onToggleTheme,
  onEnterFocusMode,
}: ReaderExtraToolsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [jumpInput, setJumpInput] = useState('');
  const [exportMaxPageInput, setExportMaxPageInput] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(jumpInput.trim());
    if (!Number.isFinite(num) || num < 1 || num > totalPages) return;
    onJumpToPage?.(Math.floor(num) - 1);
    setJumpInput('');
    setIsOpen(false);
  };

  const handleExportClick = () => {
    const parsed = Number(exportMaxPageInput.trim());
    if (exportMaxPageInput.trim() && Number.isFinite(parsed) && parsed >= 1) {
      onExportChapter(Math.min(totalPages, Math.floor(parsed)));
    } else {
      onExportChapter(totalPages);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-label="Công cụ đọc truyện"
        title="Phông chữ, nhảy trang, tải offline & thông tin chương"
        className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2 text-xs font-medium transition-colors ${
          isOpen
            ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
            : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
        }`}
      >
        <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Công cụ</span>
        <ChevronDown
          className={`hidden h-3 w-3 transition-transform sm:inline ${isOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Bảng công cụ mở rộng"
          className="fixed inset-x-2 top-13 z-50 rounded-xl border border-zinc-200 bg-white p-3 shadow-lg sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-80 dark:border-zinc-700 dark:bg-zinc-900"
        >
          <div className="space-y-2.5">
            <div className="rounded-lg bg-zinc-50 px-2.5 py-2 dark:bg-zinc-800/70">
              <div className="flex items-start justify-between gap-2">
                <p className="line-clamp-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {title}
                </p>
                {onStartEditTitle && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onStartEditTitle();
                    }}
                    title="Sửa tiêu đề chương"
                    aria-label="Sửa tiêu đề chương"
                    className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                <span>
                  Đã dịch <strong className="text-zinc-700 dark:text-zinc-200">{doneCount}</strong>/
                  {totalPages} ({progressPercent}%)
                </span>
                {restoredFromCache && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.25 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                    Đã lưu sẵn
                  </span>
                )}
                {totalTokens > 0 && <span>• {totalTokens.toLocaleString('vi-VN')} tok</span>}
              </div>
            </div>

            <div className="lg:hidden">
              <div className="mb-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Chế độ hiển thị
              </div>
              <div
                role="group"
                aria-label="Chế độ hiển thị trang"
                className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-700 dark:bg-zinc-800"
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
                    className={`h-7 cursor-pointer rounded-md text-xs font-medium transition-colors ${
                      viewMode === mode
                        ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-900 dark:text-zinc-100'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:hidden">
              <div className="mb-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Kiểu đọc
              </div>
              <div
                role="group"
                aria-label="Kiểu đọc"
                className="grid grid-cols-2 gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-700 dark:bg-zinc-800"
              >
                <button
                  type="button"
                  aria-pressed={readingLayout === 'paged'}
                  onClick={() => onReadingLayoutChange('paged')}
                  className={`inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors ${
                    readingLayout === 'paged'
                      ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Từng trang</span>
                </button>
                <button
                  type="button"
                  aria-pressed={readingLayout === 'scroll'}
                  onClick={() => onReadingLayoutChange('scroll')}
                  className={`inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors ${
                    readingLayout === 'scroll'
                      ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cuộn dọc</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="reader-font-select"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                <Type className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Phông chữ</span>
              </label>
              <select
                id="reader-font-select"
                value={fontStyle}
                onChange={(e) => onFontStyleChange(e.target.value as MangaFontStyle)}
                className="h-8 cursor-pointer rounded-lg border border-zinc-200 bg-zinc-50 px-2 text-xs font-medium text-zinc-800 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <option value="manga-hand">Phông viết tay</option>
                <option value="clean-viet">Phông truyện chuẩn</option>
                <option value="modern-bold">Phông hiện đại đậm</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Cỡ chữ bản dịch
              </span>
              <div className="inline-flex h-8 items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-700 dark:bg-zinc-800">
                <button
                  type="button"
                  disabled={fontScale <= 0.65}
                  onClick={() =>
                    onFontScaleChange(Math.max(0.65, Number((fontScale - 0.05).toFixed(2))))
                  }
                  aria-label="Giảm kích thước chữ bản dịch"
                  title="Giảm cỡ chữ"
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-zinc-700 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onFontScaleChange(1)}
                  title="Đặt lại cỡ chữ mặc định (100%)"
                  className="min-w-11 cursor-pointer px-1.5 text-center text-xs font-semibold text-zinc-800 hover:text-blue-600 dark:text-zinc-200 dark:hover:text-blue-400"
                >
                  {Math.round(fontScale * 100)}%
                </button>
                <button
                  type="button"
                  disabled={fontScale >= 1.3}
                  onClick={() =>
                    onFontScaleChange(Math.min(1.3, Number((fontScale + 0.05).toFixed(2))))
                  }
                  aria-label="Tăng kích thước chữ bản dịch"
                  title="Tăng cỡ chữ"
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-zinc-700 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {onJumpToPage && totalPages > 1 && (
              <form onSubmit={handleJumpSubmit} className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Nhảy tới trang
                </span>
                <div className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2 dark:border-zinc-700 dark:bg-zinc-800">
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={jumpInput}
                    onChange={(e) => setJumpInput(e.target.value)}
                    placeholder={`1–${totalPages}`}
                    aria-label="Nhập số trang muốn chuyển tới"
                    className="w-16 bg-transparent text-xs text-zinc-900 placeholder-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder-zinc-500"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-6 cursor-pointer items-center gap-0.5 rounded bg-zinc-200/80 px-2 text-[11px] font-medium text-zinc-800 transition-colors hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600"
                  >
                    <span>Đi</span>
                    <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col gap-1.5 border-t border-zinc-100 pt-2 dark:border-zinc-800">
              {onRefreshChapterPages && !isDemo && (
                <button
                  type="button"
                  disabled={isExtracting}
                  onClick={() => {
                    onRefreshChapterPages();
                    setIsOpen(false);
                  }}
                  className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isExtracting ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Quét lại danh sách ảnh</span>
                </button>
              )}

              <div className="flex h-8 items-center overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-800">
                {totalPages > 1 && (
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    disabled={Boolean(exportProgress) || doneCount === 0}
                    value={exportMaxPageInput}
                    onChange={(e) => setExportMaxPageInput(e.target.value)}
                    placeholder={`Tới tr.${totalPages}`}
                    aria-label="Giới hạn trang tải về"
                    className="h-full w-20 border-r border-zinc-200 bg-zinc-50 px-2 text-xs text-zinc-800 placeholder-zinc-400 focus:bg-white focus:outline-none disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-200 dark:placeholder-zinc-500 dark:focus:bg-zinc-900"
                  />
                )}
                <button
                  type="button"
                  disabled={Boolean(exportProgress) || doneCount === 0}
                  onClick={handleExportClick}
                  className="inline-flex h-full flex-1 cursor-pointer items-center justify-center gap-1.5 px-3 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  {exportProgress ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400" aria-hidden="true" />
                  )}
                  <span>{exportProgress ? `Đang xuất ${exportProgress}` : 'Tải file .html'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1 sm:hidden">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onEnterFocusMode();
                  }}
                  className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Toàn màn hình</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  {resolvedTheme === 'dark' ? (
                    <>
                      <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>Giao diện sáng</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Giao diện tối</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
