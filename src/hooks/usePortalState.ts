import { useCallback, useState } from 'react';
import type { ChapterMeta, MangaPageItem, ReaderViewMode, TranslatorSettings } from '../types/manga.types.ts';
import type { BookmarkedGallery, GalleryDetail, GallerySummary } from '../types/nhentai.types.ts';
import { getCachedChapter, type CachedChapterRecord } from '../utils/chapterCacheDb.ts';
import {
  buildCatalogPath,
  parseQuickGalleryCode,
  pushAppRoute,
  type CatalogQueryParams,
  type PortalTab,
} from '../utils/chapterRouter.ts';
import {
  listBookmarks,
  removeGalleryBookmark,
  toggleGalleryBookmark,
} from '../utils/localLibraryStore.ts';
import { buildNhAuthHeaders } from './useGalleryCatalog.ts';
import { buildReaderPayloadFromGallery } from './useGalleryDetail.ts';
import type { ChapterLoadOptions } from './useChapterLoader.ts';

export type PortalSurface = PortalTab | 'gallery-detail';

interface UsePortalStateOptions {
  settings: TranslatorSettings;
  onOpenChapter: (
    pages: MangaPageItem[],
    meta: ChapterMeta,
    restoredFromCache?: boolean,
    options?: ChapterLoadOptions
  ) => void;
  onSetViewMode: (mode: ReaderViewMode) => void;
  onClearReader: () => void;
}

export function usePortalState({
  settings,
  onOpenChapter,
  onSetViewMode,
  onClearReader,
}: UsePortalStateOptions) {
  const [surface, setSurface] = useState<PortalSurface>('catalog');
  const [catalogParams, setCatalogParams] = useState<CatalogQueryParams>({});
  const [activeGalleryId, setActiveGalleryId] = useState<number | null>(null);
  const [bookmarks, setBookmarks] = useState<BookmarkedGallery[]>(() => listBookmarks());
  const [isRandomLoading, setIsRandomLoading] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);

  const navigateToCatalog = useCallback(
    (nextParams: CatalogQueryParams = {}, skipPush = false) => {
      onClearReader();
      setPortalError(null);
      setActiveGalleryId(null);
      setCatalogParams(nextParams);
      setSurface('catalog');
      if (!skipPush) {
        pushAppRoute(buildCatalogPath(nextParams));
      }
    },
    [onClearReader]
  );

  const updateCatalogParams = useCallback(
    (patch: Partial<CatalogQueryParams>) => {
      const merged: CatalogQueryParams = { ...catalogParams, ...patch };
      setCatalogParams(merged);
      setSurface('catalog');
      pushAppRoute(buildCatalogPath(merged));
    },
    [catalogParams]
  );

  const navigateToTab = useCallback(
    (tab: PortalTab, skipPush = false) => {
      onClearReader();
      setPortalError(null);
      if (tab === 'catalog') {
        navigateToCatalog(catalogParams, skipPush);
        return;
      }
      setActiveGalleryId(null);
      setSurface(tab);
      if (!skipPush) {
        const pathByTab: Record<Exclude<PortalTab, 'catalog'>, string> = {
          library: '/library',
          history: '/history',
          paste: '/paste',
        };
        pushAppRoute(pathByTab[tab]);
      }
    },
    [catalogParams, navigateToCatalog, onClearReader]
  );

  const openGalleryDetail = useCallback(
    (galleryId: number, skipPush = false) => {
      onClearReader();
      setPortalError(null);
      setActiveGalleryId(galleryId);
      setSurface('gallery-detail');
      if (!skipPush) {
        pushAppRoute(`/gallery/${galleryId}`);
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [onClearReader]
  );

  const handleSearchSubmit = useCallback(
    (rawInput: string) => {
      const quickId = parseQuickGalleryCode(rawInput);
      if (quickId) {
        openGalleryDetail(quickId);
        return;
      }
      navigateToCatalog({ q: rawInput.trim() || undefined, page: 1 });
    },
    [navigateToCatalog, openGalleryDetail]
  );

  const handleRandomGallery = useCallback(async () => {
    if (isRandomLoading) return;
    setIsRandomLoading(true);
    setPortalError(null);
    try {
      const res = await fetch('/api/nh/random', {
        headers: buildNhAuthHeaders(settings),
      });
      const data = (await res.json()) as { gallery?: GalleryDetail; error?: string };
      if (!res.ok || !data.gallery) {
        throw new Error(data.error || 'Không thể lấy truyện ngẫu nhiên.');
      }
      openGalleryDetail(data.gallery.id);
    } catch (err) {
      setPortalError(err instanceof Error ? err.message : 'Lỗi lấy truyện ngẫu nhiên.');
    } finally {
      setIsRandomLoading(false);
    }
  }, [isRandomLoading, openGalleryDetail, settings]);

  const handleToggleBookmark = useCallback(
    (gallery: Pick<GallerySummary, 'id' | 'title' | 'coverUrl' | 'language' | 'numPages' | 'artists'>) => {
      setBookmarks(toggleGalleryBookmark(gallery));
    },
    []
  );

  const handleRemoveBookmark = useCallback((galleryId: number) => {
    setBookmarks(removeGalleryBookmark(galleryId));
  }, []);

  const startGalleryReading = useCallback(
    (
      gallery: GalleryDetail,
      mode: 'translated' | 'original',
      startPageIndex: number,
      cachedRecord: CachedChapterRecord | null,
      options?: ChapterLoadOptions
    ) => {
      const payload = buildReaderPayloadFromGallery(gallery, cachedRecord);
      onSetViewMode(mode);
      onOpenChapter(payload.pages, payload.meta, payload.restoredFromCache, {
        ...options,
        initialPageIndex: startPageIndex,
      });
    },
    [onOpenChapter, onSetViewMode]
  );

  const openGalleryReaderById = useCallback(
    async (galleryId: number, pageIndex: number, skipHistoryPush = true) => {
      setPortalError(null);
      try {
        const [detailRes, cached] = await Promise.all([
          fetch(`/api/nh/gallery/${galleryId}`, {
            headers: buildNhAuthHeaders(settings),
          }).then(async (r) => {
            const json = (await r.json()) as { gallery?: GalleryDetail; error?: string };
            if (!r.ok || !json.gallery) {
              throw new Error(json.error || `Không tải được truyện #${galleryId}`);
            }
            return json.gallery;
          }),
          getCachedChapter(`https://nhentai.net/g/${galleryId}`),
        ]);
        startGalleryReading(detailRes, 'translated', pageIndex, cached, { skipHistoryPush });
      } catch (err) {
        setPortalError(err instanceof Error ? err.message : 'Lỗi mở truyện.');
        openGalleryDetail(galleryId, true);
      }
    },
    [openGalleryDetail, settings, startGalleryReading]
  );

  return {
    surface,
    setSurface,
    catalogParams,
    setCatalogParams,
    activeGalleryId,
    bookmarks,
    isRandomLoading,
    portalError,
    clearPortalError: () => setPortalError(null),
    navigateToCatalog,
    updateCatalogParams,
    navigateToTab,
    openGalleryDetail,
    handleSearchSubmit,
    handleRandomGallery,
    handleToggleBookmark,
    handleRemoveBookmark,
    startGalleryReading,
    openGalleryReaderById,
  };
}
