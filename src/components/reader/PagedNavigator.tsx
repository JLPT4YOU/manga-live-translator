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
    <nav
      aria-label="Điều hướng trang truyện"
      className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-2xs sm:mb-3 sm:px-2.5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <button
        type="button"
        disabled={!canGoPrev}
        onClick={() => onGoToPage(currentIndex - 1)}
        className="inline-flex h-9 min-w-20 cursor-pointer items-center justify-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        <span>Trước</span>
      </button>

      <div className="flex items-center gap-2">
        <select
          value={currentIndex}
          onChange={(e) => onGoToPage(Number(e.target.value))}
          aria-label="Chọn trang muốn đọc"
          className="h-9 cursor-pointer rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-900 transition-colors hover:border-zinc-300 focus:border-blue-600 focus:outline-none sm:px-3 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:border-zinc-600 dark:focus:border-blue-500"
        >
          {pages.map((p, idx) => (
            <option key={p.id} value={idx}>
              Trang {idx + 1} / {pages.length} {p.status === 'done' ? '• Đã dịch' : ''}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        disabled={!canGoNext}
        onClick={() => onGoToPage(currentIndex + 1)}
        className="inline-flex h-9 min-w-20 cursor-pointer items-center justify-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
      >
        <span>Sau</span>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
