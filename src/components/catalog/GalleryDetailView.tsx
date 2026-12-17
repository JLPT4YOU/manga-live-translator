import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Eye,
  Heart,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { TranslatorSettings } from '../../types/manga.types.ts';
import type { GalleryDetail, GalleryTag } from '../../types/nhentai.types.ts';
import { getCachedChapter, type CachedChapterRecord } from '../../utils/chapterCacheDb.ts';
import { proxiedNhImage } from '../../utils/localLibraryStore.ts';
import { useGalleryDetail } from '../../hooks/useGalleryDetail.ts';
import { GalleryCard } from './GalleryCard.tsx';
import { PagePreviewGrid } from './PagePreviewGrid.tsx';
import { TagGroupList } from './TagGroupList.tsx';

interface GalleryDetailViewProps {
  galleryId: number;
  settings: TranslatorSettings;
  isBookmarked: boolean;
  onToggleBookmark: (gallery: GalleryDetail) => void;
  onBackToCatalog: () => void;
  onStartReading: (
    gallery: GalleryDetail,
    mode: 'translated' | 'original',
    startPageIndex: number,
    cachedRecord: CachedChapterRecord | null
  ) => void;
  onSelectTag: (tag: GalleryTag) => void;
  onToggleBlacklistTag: (tagName: string) => void;
  onSelectGallery: (galleryId: number) => void;
}

export function GalleryDetailView({
  galleryId,
  settings,
  isBookmarked,
  onToggleBookmark,
  onBackToCatalog,
  onStartReading,
  onSelectTag,
  onToggleBlacklistTag,
  onSelectGallery,
}: GalleryDetailViewProps) {
  const { gallery, related, isLoading, error, reload } = useGalleryDetail(galleryId, settings);
  const [cachedRecord, setCachedRecord] = useState<CachedChapterRecord | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setCachedRecord(null);
    void getCachedChapter(`https://nhentai.net/g/${galleryId}`).then((rec) => {
      if (!cancelled) setCachedRecord(rec);
    });
    return () => {
      cancelled = true;
    };
  }, [galleryId]);

  const handleCopyId = () => {
    if (!gallery) return;
    void navigator.clipboard?.writeText(String(gallery.id)).then(() => {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1500);
    });
  };

  if (isLoading) {
    return (
      <main className="mx-auto max-w-6xl px-3 py-5 sm:px-6">
        <div className="h-8 w-36 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-4 flex flex-col gap-6 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="aspect-[7/10] w-44 shrink-0 animate-pulse rounded-xl bg-zinc-200 sm:w-56 dark:bg-zinc-800" />
          <div className="flex-1 space-y-3">
            <div className="h-6 w-3/4 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-24 w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
        </div>
      </main>
    );
  }

  if (error || !gallery) {
    return (
      <main className="mx-auto max-w-4xl px-3 py-6 sm:px-6">
        <button
          type="button"
          onClick={onBackToCatalog}
          className="mb-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại danh sách</span>
        </button>

        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-2.5">
              <p className="font-medium">{error || 'Không tìm thấy truyện yêu cầu.'}</p>
              <button
                type="button"
                onClick={reload}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thử tải lại</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const uploadLabel = gallery.uploadDate
    ? new Date(gallery.uploadDate * 1000).toLocaleDateString('vi-VN')
    : null;
  const resumePageIdx = cachedRecord?.lastPageIndex || 0;

  return (
    <main className="mx-auto max-w-6xl px-3 py-4 pb-16 sm:px-6 sm:py-6">
      <button
        type="button"
        onClick={onBackToCatalog}
        className="mb-4 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Quay lại danh sách</span>
      </button>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-5 sm:flex-row sm:gap-7">
          <div className="mx-auto w-44 shrink-0 sm:mx-0 sm:w-56 md:w-64">
            <div className="aspect-[7/10] overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 shadow-sm dark:border-zinc-800 dark:bg-zinc-800">
              <img
                src={proxiedNhImage(gallery.coverUrl)}
                alt={gallery.title}
                className="block h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            <div>
              <h1 className="text-lg leading-snug font-bold text-zinc-900 sm:text-xl dark:text-zinc-100">
                {gallery.englishTitle || gallery.title}
              </h1>
              {gallery.japaneseTitle && (
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {gallery.japaneseTitle}
                </p>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <button
                  type="button"
                  onClick={handleCopyId}
                  title="Bấm để sao chép mã số truyện"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <span>#{gallery.id}</span>
                  {copiedId ? (
                    <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                  )}
                </button>
                <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 font-medium dark:bg-zinc-800">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  {gallery.numPages} trang
                </span>
                {typeof gallery.numFavorites === 'number' && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 font-medium dark:bg-zinc-800">
                    <Heart className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                    {gallery.numFavorites.toLocaleString('vi-VN')}
                  </span>
                )}
                {uploadLabel && <span>Đăng ngày {uploadLabel}</span>}
              </div>
            </div>

            {cachedRecord && (cachedRecord.doneCount > 0 || resumePageIdx > 0) && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                Đã lưu sẵn bản dịch <strong>{cachedRecord.doneCount}/{gallery.numPages}</strong> trang
                {resumePageIdx > 0 ? ` • Đang đọc dở tại Trang ${resumePageIdx + 1}` : ''}.
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onStartReading(gallery, 'translated', resumePageIdx, cachedRecord)}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 sm:text-sm"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>
                  {resumePageIdx > 0
                    ? `Đọc tiếp & Dịch AI (Tr.${resumePageIdx + 1})`
                    : 'Đọc & Dịch AI Tiếng Việt'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onStartReading(gallery, 'original', resumePageIdx, cachedRecord)}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 sm:text-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>Đọc bản gốc (0 Token)</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleBookmark(gallery)}
                aria-pressed={isBookmarked}
                className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium transition-colors sm:text-sm ${
                  isBookmarked
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                }`}
              >
                <Bookmark
                  className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
                <span>{isBookmarked ? 'Đã lưu tủ truyện' : 'Lưu tủ truyện'}</span>
              </button>
            </div>

            <TagGroupList
              tags={gallery.tags}
              blacklistedTags={settings.blacklistedTags}
              onSelectTag={onSelectTag}
              onToggleBlacklistTag={onToggleBlacklistTag}
            />
          </div>
        </div>
      </section>

      <PagePreviewGrid
        pages={gallery.pages}
        onOpenPage={(idx) => onStartReading(gallery, 'translated', idx, cachedRecord)}
      />

      {related.length > 0 && (
        <section aria-labelledby="related-galleries-heading" className="mt-8">
          <h2
            id="related-galleries-heading"
            className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100"
          >
            Truyện liên quan
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-5">
            {related.slice(0, 5).map((item) => (
              <GalleryCard key={item.id} gallery={item} onSelect={onSelectGallery} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
