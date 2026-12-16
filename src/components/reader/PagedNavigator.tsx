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
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#12141E]/75 px-3 py-2">
      <button
        type="button"
        disabled={!canGoPrev}
        onClick={() => onGoToPage(currentIndex - 1)}
        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
      >
        <ChevronLeft className="h-4 w-4" />
        <span>Trang trước</span>
      </button>

      <div className="flex items-center gap-2">
        <select
          value={currentIndex}
          onChange={(e) => onGoToPage(Number(e.target.value))}
          aria-label="Chọn trang muốn đọc"
          className="cursor-pointer rounded-lg border border-white/12 bg-[#0A0B10] px-3 py-1.5 text-xs font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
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
        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
      >
        <span>Trang sau</span>
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
