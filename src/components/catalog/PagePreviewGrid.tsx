import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { GalleryPageAsset } from '../../types/nhentai.types.ts';
import { proxiedNhImage } from '../../utils/localLibraryStore.ts';

interface PagePreviewGridProps {
  pages: GalleryPageAsset[];
  onOpenPage: (pageIndex: number) => void;
}

const INITIAL_PREVIEW_COUNT = 18;

export function PagePreviewGrid({ pages, onOpenPage }: PagePreviewGridProps) {
  const [expanded, setExpanded] = useState(false);

  if (pages.length === 0) return null;

  const visiblePages = expanded ? pages : pages.slice(0, INITIAL_PREVIEW_COUNT);
  const hasMore = pages.length > INITIAL_PREVIEW_COUNT;

  return (
    <section aria-labelledby="page-previews-heading" className="mt-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2
          id="page-previews-heading"
          className="text-sm font-semibold text-zinc-900 dark:text-zinc-100"
        >
          Xem trước từng trang ({pages.length} trang)
        </h2>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          Bấm vào trang bất kỳ để đọc ngay tại trang đó
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
        {visiblePages.map((page, idx) => (
          <button
            key={page.pageNumber}
            type="button"
            onClick={() => onOpenPage(idx)}
            className="group relative aspect-[7/10] cursor-pointer overflow-hidden rounded-lg border border-zinc-200 bg-zinc-200 transition-all hover:border-blue-500 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-800"
          >
            <img
              src={proxiedNhImage(page.thumbnailUrl || page.imageUrl)}
              alt={`Trang ${page.pageNumber}`}
              loading="lazy"
              decoding="async"
              className="block h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
            <span className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              {page.pageNumber}
            </span>
          </button>
        ))}
      </div>

      {hasMore && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
                <span>Thu gọn bớt</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                <span>Xem toàn bộ {pages.length} trang</span>
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
