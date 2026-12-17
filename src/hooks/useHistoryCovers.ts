import { useEffect, useMemo, useRef, useState } from 'react';
import type { TranslatorSettings } from '../types/manga.types.ts';
import type { BookmarkedGallery, GalleryDetail, GalleryLanguage } from '../types/nhentai.types.ts';
import type { CachedChapterRecord } from '../utils/chapterCacheDb.ts';
import { extractGalleryIdFromSourceUrl } from '../utils/chapterRouter.ts';
import {
  proxiedChapterImage,
  proxiedNhImage,
  readNhCoverCache,
  writeNhCoverCacheEntries,
  type CachedNhCoverMeta,
} from '../utils/localLibraryStore.ts';
import { buildNhAuthHeaders } from './useGalleryCatalog.ts';

export interface ResolvedHistoryMeta {
  galleryId: number | null;
  isApi: boolean;
  coverSrc: string;
  fallbackCoverSrc: string;
  language: GalleryLanguage;
  artists: string[];
  isBookmarked: boolean;
}

export function useHistoryCovers(
  history: CachedChapterRecord[],
  bookmarks: BookmarkedGallery[],
  settings: TranslatorSettings
): Map<string, ResolvedHistoryMeta> {
  const [coverCache, setCoverCache] = useState<Record<number, CachedNhCoverMeta>>(() =>
    readNhCoverCache()
  );
  const attemptedIdsRef = useRef<Set<number>>(new Set());

  const bookmarkById = useMemo(
    () => new Map(bookmarks.map((b) => [b.id, b])),
    [bookmarks]
  );

  useEffect(() => {
    const missingIds: number[] = [];
    for (const rec of history) {
      const gid = rec.meta.galleryId ?? extractGalleryIdFromSourceUrl(rec.sourceUrl);
      if (!gid) continue;
      if (bookmarkById.has(gid) || rec.meta.coverUrl || coverCache[gid]) continue;
      if (attemptedIdsRef.current.has(gid)) continue;
      missingIds.push(gid);
    }

    if (missingIds.length === 0) return;

    const controller = new AbortController();
    const queue = missingIds.slice(0, 24);
    for (const id of queue) {
      attemptedIdsRef.current.add(id);
    }

    const fetchOne = async (id: number) => {
      try {
        const res = await fetch(`/api/nh/gallery/${id}`, {
          headers: buildNhAuthHeaders(settings),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as { gallery?: GalleryDetail };
        if (!json.gallery?.coverUrl) return;
        const meta: CachedNhCoverMeta = {
          coverUrl: json.gallery.coverUrl,
          language: json.gallery.language,
          artists: json.gallery.artists || [],
        };
        setCoverCache((prev) => {
          const next = writeNhCoverCacheEntries([{ id, meta }]);
          return { ...prev, ...next };
        });
      } catch {
        // Keep firstPageUrl fallback on abort or network errors
      }
    };

    const runQueue = async () => {
      const concurrency = 2;
      let cursor = 0;
      const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
        while (cursor < queue.length && !controller.signal.aborted) {
          const nextId = queue[cursor++];
          await fetchOne(nextId);
        }
      });
      await Promise.all(workers);
    };

    void runQueue();
    return () => controller.abort();
  }, [history, bookmarkById, coverCache, settings.nhentaiApiKey, settings.nhentaiApiBase]);

  return useMemo(() => {
    const result = new Map<string, ResolvedHistoryMeta>();
    for (const rec of history) {
      const galleryId = rec.meta.galleryId ?? extractGalleryIdFromSourceUrl(rec.sourceUrl);
      const firstPageRaw = rec.firstPageUrl || rec.pages?.[0]?.originalUrl || rec.pages?.[0]?.displayUrl || '';
      const firstPageProxied = firstPageRaw
        ? proxiedChapterImage(firstPageRaw, rec.meta.referer || '')
        : '';

      if (galleryId) {
        const bookmark = bookmarkById.get(galleryId);
        const cached = coverCache[galleryId];
        const apiCover = bookmark?.coverUrl || rec.meta.coverUrl || cached?.coverUrl || '';
        const coverSrc = apiCover ? proxiedNhImage(apiCover) : firstPageProxied;
        const language: GalleryLanguage =
          rec.meta.language || bookmark?.language || cached?.language || 'unknown';
        const artists =
          (rec.meta.artists && rec.meta.artists.length > 0 ? rec.meta.artists : null) ||
          (bookmark?.artist ? [bookmark.artist] : null) ||
          cached?.artists ||
          [];

        result.set(rec.sourceUrl, {
          galleryId,
          isApi: true,
          coverSrc,
          fallbackCoverSrc: firstPageProxied,
          language,
          artists,
          isBookmarked: Boolean(bookmark),
        });
      } else {
        result.set(rec.sourceUrl, {
          galleryId: null,
          isApi: false,
          coverSrc: firstPageProxied,
          fallbackCoverSrc: '',
          language: 'unknown',
          artists: rec.meta.artists || [],
          isBookmarked: false,
        });
      }
    }
    return result;
  }, [history, bookmarkById, coverCache]);
}
