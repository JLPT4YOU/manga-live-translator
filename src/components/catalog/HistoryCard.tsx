import React, { useEffect, useState } from 'react';
import { Bookmark, Check, CheckCircle2, Clock, Globe, Pencil, Trash2, X } from 'lucide-react';
import type { CachedChapterRecord } from '../../utils/chapterCacheDb.ts';
import type { ResolvedHistoryMeta } from '../../hooks/useHistoryCovers.ts';
import { LANG_BADGE } from './GalleryCard.tsx';

interface HistoryCardProps {
  record: CachedChapterRecord;
  resolved: ResolvedHistoryMeta;
  onOpen: (record: CachedChapterRecord) => void;
  onRename: (sourceUrl: string, newTitle: string) => void;
  onDelete: (sourceUrl: string) => void;
  onSelectArtist?: (artist: string) => void;
}

function formatShortHost(sourceUrl: string): string {
  try {
    return new URL(sourceUrl).hostname.replace(/^www\./, '');
  } catch {
    return 'Link ngoài';
  }
}

export function HistoryCard({
  record,
  resolved,
  onOpen,
  onRename,
  onDelete,
  onSelectArtist,
}: HistoryCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [activeSrc, setActiveSrc] = useState(resolved.coverSrc);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setActiveSrc(resolved.coverSrc);
    setImgFailed(false);
  }, [resolved.coverSrc]);

  const langBadge = LANG_BADGE[resolved.language];
  const resumePage = (record.lastPageIndex || 0) + 1;
  const hasProgress = (record.lastPageIndex || 0) > 0 && record.totalPages > 0;
  const progressRatio =
    record.totalPages > 0
      ? Math.min(100, Math.round(((hasProgress ? resumePage : record.doneCount) / record.totalPages) * 100))
      : 0;

  const dateLabel = new Date(record.updatedAt).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
  });

  const handleImgError = () => {
    if (
      resolved.fallbackCoverSrc &&
      activeSrc !== resolved.fallbackCoverSrc
    ) {
      setActiveSrc(resolved.fallbackCoverSrc);
      return;
    }
    setImgFailed(true);
  };

  const startEdit = () => {
    setDraftTitle(record.meta.title);
    setIsEditing(true);
  };

  const commitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftTitle.trim();
    if (trimmed) {
      onRename(record.sourceUrl, trimmed);
    }
    setIsEditing(false);
  };

  const subtitleLabel = resolved.artists.length > 0 ? null : formatShortHost(record.sourceUrl);

  return (
    <article className="group relative flex flex-col">
      <button
        type="button"
        onClick={() => onOpen(record)}
        className="flex w-full cursor-pointer flex-col text-left focus-visible:outline-none"
      >
        <div className="relative aspect-[7/10] w-full overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-200 shadow-2xs transition-shadow group-hover:border-blue-500/50 group-hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-blue-500 dark:border-zinc-800 dark:bg-zinc-800/80">
          {activeSrc && !imgFailed ? (
            <img
              src={activeSrc}
              alt={record.meta.title}
              loading="lazy"
              decoding="async"
              onError={handleImgError}
              className="block h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center text-xs font-medium text-zinc-400">
              {!resolved.isApi && <Globe className="h-5 w-5 opacity-60" aria-hidden="true" />}
              <span>{resolved.galleryId ? `#${resolved.galleryId}` : formatShortHost(record.sourceUrl)}</span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-1.5">
            <div className="flex items-center gap-1">
              {langBadge ? (
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide shadow-xs ${langBadge.className}`}
                >
                  {langBadge.label}
                </span>
              ) : !resolved.isApi ? (
                <span className="rounded bg-indigo-600/90 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-xs">
                  WEB
                </span>
              ) : null}

              {resolved.isBookmarked && (
                <span
                  title="Đã lưu trong tủ truyện"
                  className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900/80 text-amber-400 shadow-xs"
                >
                  <Bookmark className="h-3 w-3 fill-current" aria-hidden="true" />
                </span>
              )}
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2 pt-5 pb-1.5 text-[11px] font-medium text-white">
            <span>
              {hasProgress
                ? `Tr.${resumePage}/${record.totalPages}`
                : record.totalPages > 0
                  ? `${record.totalPages} tr.`
                  : resolved.galleryId
                    ? `#${resolved.galleryId}`
                    : 'Đã lưu'}
            </span>
            {record.doneCount > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-600/95 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                {record.doneCount} tr.
              </span>
            )}
          </div>

          {progressRatio > 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-white/20">
              <div
                style={{ width: `${progressRatio}%` }}
                className="h-full bg-blue-500"
              />
            </div>
          )}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onDelete(record.sourceUrl)}
        title="Xoá khỏi lịch sử"
        aria-label={`Xoá ${record.meta.title} khỏi lịch sử`}
        className="absolute top-1.5 right-1.5 z-10 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-zinc-900/75 text-zinc-200 opacity-90 shadow-xs transition-colors hover:bg-red-600 hover:text-white"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {isEditing ? (
        <form onSubmit={commitEdit} className="mt-2 flex items-center gap-1">
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setIsEditing(false)}
            autoFocus
            maxLength={120}
            aria-label="Chỉnh sửa tiêu đề chương"
            className="h-7 min-w-0 flex-1 rounded-md border border-blue-500 bg-white px-2 text-xs font-medium text-zinc-900 focus:outline-none dark:bg-zinc-800 dark:text-zinc-100"
          />
          <button
            type="submit"
            title="Lưu tiêu đề"
            aria-label="Lưu tiêu đề"
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md bg-blue-600 text-white hover:bg-blue-700"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            title="Huỷ"
            aria-label="Huỷ sửa tiêu đề"
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </form>
      ) : (
        <div className="relative mt-2 pr-6">
          <button
            type="button"
            onClick={() => onOpen(record)}
            title={record.meta.title}
            className="block w-full cursor-pointer text-left focus-visible:outline-none"
          >
            <h3 className="line-clamp-2 text-xs leading-snug font-semibold text-zinc-900 transition-colors group-hover:text-blue-600 sm:text-[13px] dark:text-zinc-100 dark:group-hover:text-blue-400">
              {record.meta.title}
            </h3>
          </button>
          <button
            type="button"
            onClick={startEdit}
            title="Sửa tiêu đề"
            aria-label={`Sửa tiêu đề ${record.meta.title}`}
            className="absolute top-0 right-0 flex h-5 w-5 cursor-pointer items-center justify-center rounded text-zinc-400 transition-colors hover:bg-zinc-200/70 hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="mt-0.5 flex items-center justify-between gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
        {resolved.artists.length > 0 ? (
          onSelectArtist ? (
            <button
              type="button"
              onClick={() => onSelectArtist(resolved.artists[0])}
              title={`Lọc truyện của tác giả ${resolved.artists[0]}`}
              className="min-w-0 flex-1 cursor-pointer truncate text-left transition-colors hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
            >
              {resolved.artists.join(', ')}
            </button>
          ) : (
            <span className="min-w-0 flex-1 truncate">{resolved.artists.join(', ')}</span>
          )
        ) : (
          <span className="min-w-0 flex-1 truncate">{subtitleLabel}</span>
        )}

        <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] text-zinc-400 dark:text-zinc-500">
          <Clock className="h-2.5 w-2.5" aria-hidden="true" />
          {dateLabel}
        </span>
      </div>
    </article>
  );
}
