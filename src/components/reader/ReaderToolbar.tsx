import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCheck,
  CornerDownLeft,
  Download,
  Loader2,
  Maximize2,
  RefreshCw,
  ScrollText,
  Sparkles,
  Type,
} from 'lucide-react';
import type {
  ChapterMeta,
  MangaFontStyle,
  ReaderViewMode,
  ReadingLayoutMode,
} from '../../types/manga.types.ts';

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
  fontStyle: MangaFontStyle;
  onFontStyleChange: (style: MangaFontStyle) => void;
  onTranslateAll: () => void;
  exportProgress: string | null;
  onExportChapter: () => void;
  hasActiveApiKey: boolean;
  onOpenSettings: () => void;
  extractError: string | null;
  restoredFromCache: boolean;
  onEnterFocusMode: () => void;
  onRefreshChapterPages?: () => void;
  isExtracting?: boolean;
  onJumpToPage?: (pageIndex: number) => void;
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
  fontStyle,
  onFontStyleChange,
  onTranslateAll,
  exportProgress,
  onExportChapter,
  hasActiveApiKey,
  onOpenSettings,
  extractError,
  restoredFromCache,
  onEnterFocusMode,
  onRefreshChapterPages,
  isExtracting = false,
  onJumpToPage,
}: ReaderToolbarProps) {
  const [jumpInput, setJumpInput] = useState('');

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(jumpInput.trim());
    if (!Number.isFinite(num) || num < 1 || num > totalPages) return;
    onJumpToPage?.(Math.floor(num) - 1);
    setJumpInput('');
  };
  return (
    <div className="mb-3 rounded-2xl border border-white/10 bg-[#12141E]/90 p-2.5 shadow-xl backdrop-blur-md sm:mb-5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold text-white sm:text-lg">{meta.title}</h1>
          <p className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">
            Tìm thấy <strong className="text-slate-200">{totalPages}</strong> trang • Đã dịch{' '}
            {doneCount}/{totalPages} ({progressPercent}%)
            {typeof meta.filteredWebpCount === 'number' && meta.filteredWebpCount > 0 && (
              <span className="ml-1.5 text-emerald-300">
                • Đã lọc {meta.filteredWebpCount} ảnh .webp sạch
              </span>
            )}
            {readingLayout === 'paged' && (
              <span className="ml-1.5 text-sky-300">• Đệm thông minh +5 trang kế</span>
            )}
            {totalTokens > 0 && (
              <span className="ml-1.5 text-amber-300">
                • {totalTokens.toLocaleString('vi-VN')} tokens
              </span>
            )}
            {restoredFromCache && (
              <span className="ml-1.5 text-emerald-300">• Đọc từ Cache (0 token)</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-white/10 bg-white/5 p-0.5">
            <button
              type="button"
              onClick={() => onReadingLayoutChange('paged')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                readingLayout === 'paged' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Từng trang</span>
            </button>
            <button
              type="button"
              onClick={() => onReadingLayoutChange('scroll')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                readingLayout === 'scroll' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <ScrollText className="h-3.5 w-3.5" />
              <span>Cuộn dọc</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5">
            <Type className="h-3.5 w-3.5 text-amber-400" />
            <select
              value={fontStyle}
              onChange={(e) => onFontStyleChange(e.target.value as MangaFontStyle)}
              aria-label="Kiểu phông chữ Tiếng Việt"
              className="cursor-pointer bg-transparent text-xs font-semibold text-slate-200 focus:outline-none"
            >
              <option value="clean-viet" className="bg-slate-900">
                Font Truyện Chuẩn
              </option>
              <option value="manga-hand" className="bg-slate-900">
                Font Viết Tay
              </option>
              <option value="modern-bold" className="bg-slate-900">
                Font Hiện Đại Đậm
              </option>
            </select>
          </div>

          {doneCount < totalPages && (
            <button
              type="button"
              onClick={onTranslateAll}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 ring-1 ring-amber-400/30 transition hover:bg-amber-500/25"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Dịch hết</span>
            </button>
          )}

          {onJumpToPage && totalPages > 1 && (
            <form
              onSubmit={handleJumpSubmit}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2 py-1"
            >
              <input
                type="number"
                min={1}
                max={totalPages}
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                placeholder={`Tới tr. (1-${totalPages})`}
                aria-label="Nhập số trang muốn nhảy tới"
                className="w-24 bg-transparent text-[11px] font-semibold text-white placeholder-slate-400 focus:outline-none sm:w-28 sm:text-xs"
              />
              <button
                type="submit"
                title="Nhảy tới trang này (Enter)"
                className="inline-flex cursor-pointer items-center gap-0.5 rounded-lg bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300 transition hover:bg-amber-500 hover:text-slate-950"
              >
                <span>Đi</span>
                <CornerDownLeft className="h-3 w-3" />
              </button>
            </form>
          )}

          {onRefreshChapterPages && !meta.isDemo && (
            <button
              type="button"
              disabled={isExtracting}
              onClick={onRefreshChapterPages}
              title="Quét lại danh sách trang từ web gốc (vẫn giữ nguyên các trang đã dịch)"
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-amber-400/40 hover:text-white disabled:opacity-50 sm:px-3 sm:py-2 sm:text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isExtracting ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Quét lại trang</span>
            </button>
          )}

          <button
            type="button"
            onClick={onEnterFocusMode}
            title="Toàn màn hình (Phím F)"
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-300 ring-1 ring-sky-400/30 transition hover:bg-sky-500/25 sm:px-3 sm:py-2 sm:text-xs"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Toàn màn hình</span>
          </button>

          <button
            type="button"
            disabled={Boolean(exportProgress) || doneCount === 0}
            onClick={onExportChapter}
            title={
              doneCount === 0
                ? 'Hãy dịch ít nhất 1 trang trước khi tải về'
                : 'Tải toàn bộ bản truyện đã dịch thành file đọc Offline (.html)'
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/30 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3 sm:py-2 sm:text-xs"
          >
            {exportProgress ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>{exportProgress ? `Đang xuất ${exportProgress}` : 'Tải về (.html)'}</span>
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-1.5 sm:hidden">
        {(['translated', 'original', 'split'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => onViewModeChange(mode)}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
              viewMode === mode ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300'
            }`}
          >
            {mode === 'translated' ? 'Bản dịch' : mode === 'original' ? 'Bản gốc' : 'Song song'}
          </button>
        ))}
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
        <div
          style={{ width: `${progressPercent}%` }}
          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
        />
      </div>

      {meta.isDemo && !hasActiveApiKey && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-400/25 bg-sky-500/10 px-3 py-2 text-xs text-sky-200">
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-sky-400" />
            Đang chạy chế độ Chương Mẫu tương tác. Để dán link truyện bất kỳ trên web, hãy nhập
            Gemini API Key.
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="cursor-pointer font-bold text-amber-300 underline hover:text-amber-200"
          >
            Nhập API Key ngay →
          </button>
        </div>
      )}

      {extractError && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{extractError}</span>
        </div>
      )}
    </div>
  );
}
