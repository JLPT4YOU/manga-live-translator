import { useEffect, useMemo, useState } from 'react';
import { Bookmark, Clock, Search, X } from 'lucide-react';
import type { BookmarkedGallery, GalleryLanguage } from '../../types/nhentai.types.ts';
import type { CachedChapterRecord } from '../../utils/chapterCacheDb.ts';
import {
  bookmarkToGallerySummary,
  getTranslatedPagesByGalleryId,
} from '../../utils/localLibraryStore.ts';
import { GalleryCard } from './GalleryCard.tsx';
import { PaginationBar } from './PaginationBar.tsx';

const ITEMS_PER_PAGE = 24;

type LibrarySortMode = 'recent' | 'title' | 'pages' | 'translated';
type LibraryLangFilter = 'all' | Exclude<GalleryLanguage, 'unknown'>;

interface LibraryViewProps {
  bookmarks: BookmarkedGallery[];
  history: CachedChapterRecord[];
  onSelectGallery: (galleryId: number) => void;
  onRemoveBookmark: (galleryId: number) => void;
  onSelectArtist?: (artist: string) => void;
  onBrowseCatalog?: () => void;
}

const SORT_OPTIONS: Array<{ id: LibrarySortMode; label: string }> = [
  { id: 'recent', label: 'Mới lưu' },
  { id: 'title', label: 'Tên A-Z' },
  { id: 'pages', label: 'Nhiều trang' },
  { id: 'translated', label: 'Đã dịch' },
];

const LANG_OPTIONS: Array<{ id: LibraryLangFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'japanese', label: 'Japanese Raw' },
  { id: 'english', label: 'English' },
  { id: 'chinese', label: 'Chinese' },
];

export function LibraryView({
  bookmarks,
  history,
  onSelectGallery,
  onRemoveBookmark,
  onSelectArtist,
  onBrowseCatalog,
}: LibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<LibrarySortMode>('recent');
  const [langFilter, setLangFilter] = useState<LibraryLangFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sortMode, langFilter]);

  const translatedByGalleryId = useMemo(
    () => getTranslatedPagesByGalleryId(history),
    [history]
  );

  const filteredBookmarks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = bookmarks.filter((item) => {
      if (langFilter !== 'all' && item.language !== langFilter) return false;
      if (sortMode === 'translated' && !(translatedByGalleryId.get(item.id) || 0)) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.artist.toLowerCase().includes(q) ||
        String(item.id).includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'title') return a.title.localeCompare(b.title, 'vi');
      if (sortMode === 'pages') return (b.numPages || 0) - (a.numPages || 0);
      if (sortMode === 'translated') {
        const diff =
          (translatedByGalleryId.get(b.id) || 0) - (translatedByGalleryId.get(a.id) || 0);
        if (diff !== 0) return diff;
      }
      return (b.savedAt || 0) - (a.savedAt || 0);
    });
  }, [bookmarks, searchQuery, sortMode, langFilter, translatedByGalleryId]);

  const totalPages = Math.max(1, Math.ceil(filteredBookmarks.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedBookmarks = useMemo(
    () =>
      filteredBookmarks.slice(
        (safePage - 1) * ITEMS_PER_PAGE,
        safePage * ITEMS_PER_PAGE
      ),
    [filteredBookmarks, safePage]
  );

  const hasActiveFilter = Boolean(searchQuery.trim() || langFilter !== 'all' || sortMode !== 'recent');

  const resetFilters = () => {
    setSearchQuery('');
    setLangFilter('all');
    setSortMode('recent');
  };

  return (
    <main className="mx-auto max-w-7xl px-3 py-4 pb-16 sm:px-6 sm:py-6">
      <section aria-labelledby="bookmarks-heading">
        <div className="mb-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1
              id="bookmarks-heading"
              className="flex items-center gap-2 text-base font-bold text-zinc-900 dark:text-zinc-100"
            >
              <Bookmark className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span>Tủ truyện đã lưu</span>
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {hasActiveFilter
                  ? `${filteredBookmarks.length}/${bookmarks.length}`
                  : bookmarks.length}{' '}
                bộ
              </span>
            </h1>

            {bookmarks.length > 0 && (
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm trong tủ truyện..."
                  aria-label="Tìm truyện đã lưu theo tên, tác giả hoặc ID"
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white pr-8 pl-8 text-xs text-zinc-900 placeholder-zinc-400 focus:border-blue-600 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Xoá từ khoá tìm kiếm"
                    className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>

          {bookmarks.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Sắp xếp tủ truyện"
                className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900"
              >
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={sortMode === opt.id}
                    onClick={() => setSortMode(opt.id)}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      sortMode === opt.id
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                    }`}
                  >
                    {opt.id === 'recent' && <Clock className="h-3 w-3" aria-hidden="true" />}
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>

              <div
                role="group"
                aria-label="Lọc theo ngôn ngữ"
                className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900"
              >
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={langFilter === opt.id}
                    onClick={() => setLangFilter(opt.id)}
                    className={`inline-flex h-8 cursor-pointer items-center rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      langFilter === opt.id
                        ? 'bg-blue-600 text-white'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {bookmarks.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 bg-white px-4 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Tủ truyện của bạn chưa có bộ nào.
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Hãy bấm &ldquo;Lưu tủ truyện&rdquo; ở trang chi tiết truyện để lưu đọc sau.
            </p>
            {onBrowseCatalog && (
              <button
                type="button"
                onClick={onBrowseCatalog}
                className="mt-4 inline-flex h-9 cursor-pointer items-center rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                Khám phá truyện mới
              </button>
            )}
          </div>
        ) : filteredBookmarks.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 bg-white px-4 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Không có truyện nào trong tủ khớp bộ lọc hiện tại.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 inline-flex h-9 cursor-pointer items-center rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Xoá bộ lọc
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {paginatedBookmarks.map((item) => (
                <GalleryCard
                  key={item.id}
                  gallery={bookmarkToGallerySummary(item)}
                  isBookmarked
                  translatedPagesCount={translatedByGalleryId.get(item.id) || 0}
                  onSelect={onSelectGallery}
                  onSelectArtist={onSelectArtist}
                  onRemove={onRemoveBookmark}
                />
              ))}
            </div>

            <PaginationBar
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              ariaLabel="Phân trang tủ truyện"
            />
          </>
        )}
      </section>
    </main>
  );
}
