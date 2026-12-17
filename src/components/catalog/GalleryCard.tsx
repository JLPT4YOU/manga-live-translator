import { Bookmark, CheckCircle2, Trash2 } from 'lucide-react';
import type { GalleryLanguage, GallerySummary } from '../../types/nhentai.types.ts';
import { proxiedNhImage } from '../../utils/localLibraryStore.ts';

interface GalleryCardProps {
  gallery: GallerySummary;
  isBookmarked?: boolean;
  translatedPagesCount?: number;
  onSelect: (galleryId: number) => void;
  onSelectArtist?: (artist: string) => void;
  onRemove?: (galleryId: number) => void;
  removeLabel?: string;
}

export const LANG_BADGE: Record<GalleryLanguage, { label: string; className: string } | null> = {
  japanese: {
    label: 'JP',
    className: 'bg-rose-600/90 text-white',
  },
  english: {
    label: 'EN',
    className: 'bg-blue-600/90 text-white',
  },
  chinese: {
    label: 'ZH',
    className: 'bg-amber-600/90 text-white',
  },
  unknown: null,
};

export function GalleryCard({
  gallery,
  isBookmarked = false,
  translatedPagesCount = 0,
  onSelect,
  onSelectArtist,
  onRemove,
  removeLabel,
}: GalleryCardProps) {
  const langBadge = LANG_BADGE[gallery.language];
  const coverSrc = proxiedNhImage(gallery.coverUrl);

  return (
    <article className="group relative flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(gallery.id)}
        className="flex w-full cursor-pointer flex-col text-left focus-visible:outline-none"
      >
        <div className="relative aspect-[7/10] w-full overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-200 shadow-2xs transition-shadow group-hover:border-blue-500/50 group-hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-blue-500 dark:border-zinc-800 dark:bg-zinc-800/80">
          {coverSrc ? (
            <img
              src={coverSrc}
              alt={gallery.title}
              loading="lazy"
              decoding="async"
              className="block h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs font-medium text-zinc-400">
              #{gallery.id}
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-1.5">
            {langBadge ? (
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide shadow-xs ${langBadge.className}`}
              >
                {langBadge.label}
              </span>
            ) : (
              <span />
            )}

            {!onRemove && isBookmarked && (
              <span
                title="Đã lưu trong tủ truyện"
                className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900/80 text-amber-400 shadow-xs"
              >
                <Bookmark className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              </span>
            )}
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2 pt-5 pb-1.5 text-[11px] font-medium text-white">
            <span>{gallery.numPages > 0 ? `${gallery.numPages} tr.` : `#${gallery.id}`}</span>
            {translatedPagesCount > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-600/95 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                {translatedPagesCount} tr.
              </span>
            )}
          </div>
        </div>

        <h3 className="mt-2 line-clamp-2 text-xs leading-snug font-semibold text-zinc-900 transition-colors group-hover:text-blue-600 sm:text-[13px] dark:text-zinc-100 dark:group-hover:text-blue-400">
          {gallery.title}
        </h3>
      </button>

      {onRemove && (
        <button
          type="button"
          onClick={() => onRemove(gallery.id)}
          title={removeLabel || 'Xoá khỏi tủ truyện'}
          aria-label={removeLabel || `Xoá ${gallery.title} khỏi tủ truyện`}
          className="absolute top-1.5 right-1.5 z-10 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-zinc-900/75 text-zinc-200 opacity-90 shadow-xs transition-colors hover:bg-red-600 hover:text-white"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {gallery.artists.length > 0 && (
        <div className="mt-0.5 flex flex-wrap gap-1">
          {onSelectArtist ? (
            <button
              type="button"
              onClick={() => onSelectArtist(gallery.artists[0])}
              title={`Lọc truyện của tác giả ${gallery.artists[0]}`}
              className="max-w-full cursor-pointer truncate text-left text-[11px] text-zinc-500 transition-colors hover:text-indigo-600 hover:underline dark:text-zinc-400 dark:hover:text-indigo-400"
            >
              {gallery.artists.join(', ')}
            </button>
          ) : (
            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
              {gallery.artists.join(', ')}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
