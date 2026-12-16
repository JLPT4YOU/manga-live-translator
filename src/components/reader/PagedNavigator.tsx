import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { MangaPageItem } from '../../types/manga.types.ts';

interface PagedNavigatorProps {
  pages: MangaPageItem[];
  currentIndex: number;
  canGoPrev: boolean;
  canGoNext: boolean;
  onGoToPage: (idx: number) => void;
}

export function PagedNavigator({
  pages,
  currentIndex,
  canGoPrev,
  canGoNext,
  onGoToPage,
}: PagedNavigatorProps) {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-white/10 bg-[#12141E]/75 px-2 py-1.5 sm:mb-3 sm:gap-2 sm:px-3 sm:py-2">
      <button
        type="button"
        disabled={!canGoPrev}
        onClick={() => onGoToPage(currentIndex - 1)}
        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35 sm:px-3 sm:py-1.5 sm:text-xs"
      >
        <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        <span className="hidden xs:inline sm:inline">Trước</span>
      </button>

      <div className="flex items-center gap-2">
        <select
          value={currentIndex}
          onChange={(e) => onGoToPage(Number(e.target.value))}
          aria-label="Chọn trang muốn đọc"
          className="cursor-pointer rounded-lg border border-white/12 bg-[#0A0B10] px-2 py-1 text-[11px] font-bold text-amber-300 focus:border-amber-400 focus:outline-none sm:px-3 sm:py-1.5 sm:text-xs"
        >
          {pages.map((p, idx) => (
            <option key={p.id} value={idx}>
              Trang {idx + 1} / {pages.length} {p.status === 'done' ? '✓' : ''}
            </option>
          ))}
        </select>
        <span className="hidden text-[11px] text-slate-400 md:inline">
          Click nửa trái/phải ảnh hoặc phím ← / → để chuyển
        </span>
      </div>

      <button
        type="button"
        disabled={!canGoNext}
        onClick={() => onGoToPage(currentIndex + 1)}
        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35 sm:px-3 sm:py-1.5 sm:text-xs"
      >
        <span className="hidden xs:inline sm:inline">Sau</span>
        <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
      </button>
    </div>
  );
}
