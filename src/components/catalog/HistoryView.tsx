import { useEffect, useMemo, useState } from 'react';
import { Clock, History, Link2, Search, X } from 'lucide-react';
import type { TranslatorSettings } from '../../types/manga.types.ts';
import type { BookmarkedGallery } from '../../types/nhentai.types.ts';
import type { CachedChapterRecord } from '../../utils/chapterCacheDb.ts';
import { extractGalleryIdFromSourceUrl } from '../../utils/chapterRouter.ts';
import { useHistoryCovers } from '../../hooks/useHistoryCovers.ts';
import { HistoryCard } from './HistoryCard.tsx';
import { PaginationBar } from './PaginationBar.tsx';

const ITEMS_PER_PAGE = 24;

type HistorySortMode = 'recent' | 'title' | 'pages' | 'translated';
type HistorySourceFilter = 'all' | 'api' | 'external';

interface HistoryViewProps {
  history: CachedChapterRecord[];
  bookmarks: BookmarkedGallery[];
  settings: TranslatorSettings;
  onOpenItem: (record: CachedChapterRecord) => void;
  onRenameItem: (sourceUrl: string, newTitle: string) => void;
  onDeleteItem: (sourceUrl: string) => void;
  onSelectArtist?: (artist: string) => void;
  onBrowseCatalog?: () => void;
  onSwitchToPaste?: () => void;
}

const SORT_OPTIONS: Array<{ id: HistorySortMode; label: string }> = [
  { id: 'recent', label: 'Mới đọc' },
  { id: 'title', label: 'Tên A-Z' },
  { id: 'pages', label: 'Nhiều trang' },
  { id: 'translated', label: 'Đã dịch' },
];

const SOURCE_OPTIONS: Array<{ id: HistorySourceFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'api', label: 'Từ API' },
  { id: 'external', label: 'Ngoài API' },
];

export function HistoryView({
  history,
  bookmarks,
  settings,
  onOpenItem,
  onRenameItem,
  onDeleteItem,
  onSelectArtist,
  onBrowseCatalog,
  onSwitchToPaste,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<HistorySortMode>('recent');
  const [sourceFilter, setSourceFilter] = useState<HistorySourceFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sortMode, sourceFilter]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = history.filter((item) => {
      const galleryId = item.meta.galleryId ?? extractGalleryIdFromSourceUrl(item.sourceUrl);
      const isApi = Boolean(galleryId);
      if (sourceFilter === 'api' && !isApi) return false;
      if (sourceFilter === 'external' && isApi) return false;
      if (sortMode === 'translated' && item.doneCount <= 0) return false;
      if (!q) return true;
      const artistsText = (item.meta.artists || []).join(' ').toLowerCase();
      return (
        item.meta.title.toLowerCase().includes(q) ||
        item.sourceUrl.toLowerCase().includes(q) ||
        artistsText.includes(q) ||
        (galleryId ? String(galleryId).includes(q) : false)
      );
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'title') return a.meta.title.localeCompare(b.meta.title, 'vi');
      if (sortMode === 'pages') return (b.totalPages || 0) - (a.totalPages || 0);
      if (sortMode === 'translated') {
        const diff = (b.doneCount || 0) - (a.doneCount || 0);
        if (diff !== 0) return diff;
      }
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }, [history, searchQuery, sortMode, sourceFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedHistory = useMemo(
    () =>
      filteredHistory.slice(
        (safePage - 1) * ITEMS_PER_PAGE,
        safePage * ITEMS_PER_PAGE
      ),
    [filteredHistory, safePage]
  );

  const resolvedMap = useHistoryCovers(paginatedHistory, bookmarks, settings);

  const hasActiveFilter = Boolean(
    searchQuery.trim() || sourceFilter !== 'all' || sortMode !== 'recent'
  );

  const resetFilters = () => {
    setSearchQuery('');
    setSourceFilter('all');
    setSortMode('recent');
  };

  return (
    <main className="mx-auto max-w-7xl px-3 py-4 pb-16 sm:px-6 sm:py-6">
      <section aria-labelledby="history-heading">
        <div className="mb-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1
              id="history-heading"
              className="flex items-center gap-2 text-base font-bold text-zinc-900 dark:text-zinc-100"
            >
              <History className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>Lịch sử đọc &amp; dịch</span>
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {hasActiveFilter ? `${filteredHistory.length}/${history.length}` : history.length}{' '}
                chương
              </span>
            </h1>

            {history.length > 0 && (
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm trong lịch sử..."
                  aria-label="Tìm lịch sử theo tên truyện, tác giả, link hoặc ID"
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

          {history.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Sắp xếp lịch sử"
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
                aria-label="Lọc theo nguồn truyện"
                className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900"
              >
                {SOURCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={sourceFilter === opt.id}
                    onClick={() => setSourceFilter(opt.id)}
                    className={`inline-flex h-8 cursor-pointer items-center rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      sourceFilter === opt.id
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

        {history.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 bg-white px-4 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Bạn chưa có lịch sử đọc &amp; dịch nào.
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Mở truyện từ trang Khám phá hoặc dán link ngoài để đọc và tự động lưu bản dịch.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {onBrowseCatalog && (
                <button
                  type="button"
                  onClick={onBrowseCatalog}
                  className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  Khám phá truyện mới
                </button>
              )}
              {onSwitchToPaste && (
                <button
                  type="button"
                  onClick={onSwitchToPaste}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dán link ngoài</span>
                </button>
              )}
            </div>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 bg-white px-4 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Không có chương nào trong lịch sử khớp bộ lọc hiện tại.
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
              {paginatedHistory.map((item) => {
                const resolved = resolvedMap.get(item.sourceUrl) || {
                  galleryId: null,
                  isApi: false,
                  coverSrc: '',
                  fallbackCoverSrc: '',
                  language: 'unknown',
                  artists: [],
                  isBookmarked: false,
                };
                return (
                  <HistoryCard
                    key={item.sourceUrl}
                    record={item}
                    resolved={resolved}
                    onOpen={onOpenItem}
                    onRename={onRenameItem}
                    onDelete={onDeleteItem}
                    onSelectArtist={onSelectArtist}
                  />
                );
              })}
            </div>

            <PaginationBar
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              ariaLabel="Phân trang lịch sử đọc dịch"
            />
          </>
        )}
      </section>
    </main>
  );
}
