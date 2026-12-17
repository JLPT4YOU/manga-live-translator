import React, { useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Link2,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import type { TranslatorSettings } from '../../types/manga.types.ts';
import type { BookmarkedGallery } from '../../types/nhentai.types.ts';
import type { CachedChapterRecord } from '../../utils/chapterCacheDb.ts';
import type { CatalogQueryParams } from '../../utils/chapterRouter.ts';
import { getTranslatedPagesByGalleryId } from '../../utils/localLibraryStore.ts';
import { useGalleryCatalog } from '../../hooks/useGalleryCatalog.ts';
import { CatalogFilterBar } from './CatalogFilterBar.tsx';
import { GalleryCard } from './GalleryCard.tsx';

interface CatalogViewProps {
  params: CatalogQueryParams;
  settings: TranslatorSettings;
  bookmarks: BookmarkedGallery[];
  history: CachedChapterRecord[];
  onChangeParams: (patch: Partial<CatalogQueryParams>) => void;
  onResetFilters: () => void;
  onSelectGallery: (galleryId: number) => void;
  onOpenSettings: () => void;
  onSwitchToPaste: () => void;
}

export function CatalogView({
  params,
  settings,
  bookmarks,
  history,
  onChangeParams,
  onResetFilters,
  onSelectGallery,
  onOpenSettings,
  onSwitchToPaste,
}: CatalogViewProps) {
  const {
    items,
    hiddenByBlacklistCount,
    numPages,
    currentPage,
    isLoading,
    error,
    reload,
  } = useGalleryCatalog(params, settings, true);
  const [jumpInput, setJumpInput] = useState('');

  const bookmarkedIds = new Set(bookmarks.map((b) => b.id));
  const suggestedArtists = Array.from(
    new Set([
      ...bookmarks.map((b) => b.artist).filter(Boolean),
      ...items.flatMap((g) => g.artists),
    ])
  );
  const translatedByGalleryId = getTranslatedPagesByGalleryId(history);

  const handleJumpPage = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number.parseInt(jumpInput.trim(), 10);
    if (!Number.isFinite(target) || target < 1) return;
    onChangeParams({ page: Math.min(numPages, target) });
    setJumpInput('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToPage = (nextPage: number) => {
    onChangeParams({ page: Math.max(1, Math.min(numPages, nextPage)) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
      <CatalogFilterBar
        params={params}
        hiddenByBlacklistCount={hiddenByBlacklistCount}
        suggestedArtists={suggestedArtists}
        onChangeParams={onChangeParams}
        onResetFilters={onResetFilters}
      />

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs leading-relaxed text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="flex-1 space-y-2.5">
              <p className="font-medium">{error}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={reload}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-red-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thử lại</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 text-xs font-medium text-red-800 transition-colors hover:bg-red-100 dark:border-red-800 dark:bg-zinc-900 dark:text-red-200 dark:hover:bg-zinc-800"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cấu hình API Key / Mirror</span>
                </button>
                <button
                  type="button"
                  onClick={onSwitchToPaste}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dùng chế độ Dán link ngoài</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <div className="aspect-[7/10] w-full animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-3 w-4/5 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-2.5 w-1/2 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && !error && items.length === 0 && (
        <div className="rounded-xl border border-zinc-200 bg-white px-4 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Không có truyện nào khớp bộ lọc hiện tại.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-3 inline-flex h-9 cursor-pointer items-center rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Xem tất cả truyện mới nhất
          </button>
        </div>
      )}

      {!isLoading && items.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((gallery) => (
            <GalleryCard
              key={gallery.id}
              gallery={gallery}
              isBookmarked={bookmarkedIds.has(gallery.id)}
              translatedPagesCount={translatedByGalleryId.get(gallery.id) || 0}
              onSelect={onSelectGallery}
              onSelectArtist={(artist) => onChangeParams({ artist, page: 1 })}
            />
          ))}
        </div>
      )}

      {!isLoading && !error && numPages > 1 && (
        <nav
          aria-label="Phân trang danh sách truyện"
          className="mt-6 flex flex-wrap items-center justify-center gap-2"
        >
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => goToPage(currentPage - 1)}
            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Trước</span>
          </button>

          <span className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
            Trang {currentPage} / {numPages.toLocaleString('vi-VN')}
          </span>

          <button
            type="button"
            disabled={currentPage >= numPages}
            onClick={() => goToPage(currentPage + 1)}
            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <span>Sau</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <form onSubmit={handleJumpPage} className="inline-flex items-center gap-1">
            <input
              type="number"
              min={1}
              max={numPages}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder="Tới trang"
              aria-label="Nhập số trang cần nhảy tới"
              className="h-9 w-22 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 placeholder-zinc-400 focus:border-blue-600 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
            <button
              type="submit"
              className="h-9 cursor-pointer rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Đi
            </button>
          </form>
        </nav>
      )}
    </main>
  );
}
