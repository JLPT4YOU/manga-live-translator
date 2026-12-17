import { useEffect, useState } from 'react';
import type { ChapterMeta, MangaPageItem, TranslatorSettings } from '../types/manga.types.ts';
import type { GalleryDetail, GalleryDetailResponse, GallerySummary } from '../types/nhentai.types.ts';
import type { CachedChapterRecord } from '../utils/chapterCacheDb.ts';
import { proxiedNhImage, writeNhCoverCacheEntries } from '../utils/localLibraryStore.ts';
import { buildNhAuthHeaders } from './useGalleryCatalog.ts';

export function buildReaderPayloadFromGallery(
  gallery: GalleryDetail,
  existingCached?: CachedChapterRecord | null
): { meta: ChapterMeta; pages: MangaPageItem[]; restoredFromCache: boolean } {
  const sourceUrl = `https://nhentai.net/g/${gallery.id}`;
  const cachedByUrl = new Map(
    (existingCached?.pages || []).map((p) => [p.originalUrl, p])
  );
  const cachedByIndex = new Map(
    (existingCached?.pages || []).map((p) => [p.index, p])
  );

  let restoredAny = false;
  const pages: MangaPageItem[] = gallery.pages.map((p, idx) => {
    const prev = cachedByUrl.get(p.imageUrl) || cachedByIndex.get(idx);
    if (prev && prev.status === 'done') {
      restoredAny = true;
      return {
        ...prev,
        index: idx,
        originalUrl: p.imageUrl,
        displayUrl: proxiedNhImage(p.imageUrl),
        referer: 'https://nhentai.net/',
      };
    }
    return {
      id: `nh-${gallery.id}-p${idx + 1}`,
      index: idx,
      originalUrl: p.imageUrl,
      displayUrl: proxiedNhImage(p.imageUrl),
      referer: 'https://nhentai.net/',
      status: 'idle',
      bubbles: [],
    };
  });

  const meta: ChapterMeta = {
    title: existingCached?.meta?.title || gallery.title,
    sourceUrl,
    referer: 'https://nhentai.net/',
    strategy: 'nhentai-v2',
    galleryId: gallery.id,
    coverUrl: gallery.coverUrl || existingCached?.meta?.coverUrl,
    language: gallery.language || existingCached?.meta?.language,
    artists: gallery.artists.length > 0 ? gallery.artists : existingCached?.meta?.artists,
    lastPageIndex: existingCached?.lastPageIndex ?? existingCached?.meta?.lastPageIndex ?? 0,
  };

  return { meta, pages, restoredFromCache: restoredAny };
}

export function useGalleryDetail(
  galleryId: number | null,
  settings: TranslatorSettings
) {
  const [gallery, setGallery] = useState<GalleryDetail | null>(null);
  const [related, setRelated] = useState<GallerySummary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!galleryId || galleryId <= 0) {
      setGallery(null);
      setRelated([]);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    fetch(`/api/nh/gallery/${galleryId}`, {
      headers: buildNhAuthHeaders(settings),
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json()) as GalleryDetailResponse & { error?: string };
        if (!res.ok || data.error) {
          throw new Error(data.error || `Không thể tải chi tiết truyện #${galleryId}`);
        }
        setGallery(data.gallery);
        setRelated(data.related || []);
        if (data.gallery.coverUrl) {
          writeNhCoverCacheEntries([
            {
              id: data.gallery.id,
              meta: {
                coverUrl: data.gallery.coverUrl,
                language: data.gallery.language,
                artists: data.gallery.artists,
              },
            },
          ]);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Lỗi tải thông tin truyện.';
        setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [galleryId, settings.nhentaiApiKey, settings.nhentaiApiBase, reloadNonce]);

  return {
    gallery,
    related,
    isLoading,
    error,
    reload: () => setReloadNonce((n) => n + 1),
  };
}
