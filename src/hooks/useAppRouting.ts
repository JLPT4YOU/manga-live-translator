import { useCallback, useEffect, useRef } from 'react';
import type { ChapterMeta, MangaPageItem } from '../types/manga.types.ts';
import type { ChapterLoadOptions } from './useChapterLoader.ts';
import type { PortalSurface } from './usePortalState.ts';
import {
  parseLocationRoute,
  type CatalogQueryParams,
  type ParsedRoute,
  type PortalTab,
} from '../utils/chapterRouter.ts';

interface UseAppRoutingOptions {
  chapterMeta: ChapterMeta | null;
  pages: MangaPageItem[];
  portalSurface: PortalSurface;
  activeGalleryId: number | null;
  webpOnly: boolean;
  navigateToCatalog: (params?: CatalogQueryParams, skipPush?: boolean) => void;
  navigateToTab: (tab: PortalTab, skipPush?: boolean) => void;
  openGalleryDetail: (galleryId: number, skipPush?: boolean) => void;
  openGalleryReaderById: (galleryId: number, pageIndex: number, skipPush?: boolean) => Promise<void>;
  loadDemoChapter: (options?: ChapterLoadOptions) => void;
  loadFromUrl: (
    rawUrl: string,
    webpOnly?: boolean,
    forceRefresh?: boolean,
    options?: ChapterLoadOptions
  ) => Promise<void>;
  onSyncUrlInput: (val: string) => void;
  onRequestPageJump: (req: { index: number; nonce: number }) => void;
}

export function useAppRouting({
  chapterMeta,
  pages,
  portalSurface,
  activeGalleryId,
  webpOnly,
  navigateToCatalog,
  navigateToTab,
  openGalleryDetail,
  openGalleryReaderById,
  loadDemoChapter,
  loadFromUrl,
  onSyncUrlInput,
  onRequestPageJump,
}: UseAppRoutingOptions) {
  const didInitRouteRef = useRef(false);

  useEffect(() => {
    if (chapterMeta && pages.length > 0) {
      document.title = `${chapterMeta.title} — MangaFlow`;
    } else if (portalSurface === 'gallery-detail' && activeGalleryId) {
      document.title = `Truyện #${activeGalleryId} — MangaFlow`;
    } else if (portalSurface === 'library') {
      document.title = 'Tủ truyện — MangaFlow';
    } else if (portalSurface === 'history') {
      document.title = 'Lịch sử đọc & dịch — MangaFlow';
    } else {
      document.title = 'MangaFlow — Đọc & Dịch Truyện Tranh Trực Tiếp';
    }
  }, [chapterMeta, pages.length, portalSurface, activeGalleryId]);

  const applyRoute = useCallback(
    (route: ParsedRoute) => {
      if (route.kind === 'catalog') {
        navigateToCatalog(route.params, true);
      } else if (route.kind === 'library') {
        navigateToTab('library', true);
      } else if (route.kind === 'history') {
        navigateToTab('history', true);
      } else if (route.kind === 'paste') {
        navigateToTab('paste', true);
      } else if (route.kind === 'gallery-detail') {
        openGalleryDetail(route.galleryId, true);
      } else if (route.kind === 'gallery-read') {
        if (chapterMeta?.galleryId === route.galleryId) {
          onRequestPageJump({ index: route.pageIndex, nonce: Date.now() });
        } else {
          void openGalleryReaderById(route.galleryId, route.pageIndex, true);
        }
      } else if (route.kind === 'demo') {
        if (chapterMeta?.isDemo) {
          onRequestPageJump({ index: route.pageIndex, nonce: Date.now() });
        } else {
          loadDemoChapter({ skipHistoryPush: true, initialPageIndex: route.pageIndex });
        }
      } else if (route.kind === 'read') {
        onSyncUrlInput(route.sourceUrl);
        if (chapterMeta?.sourceUrl === route.sourceUrl) {
          onRequestPageJump({ index: route.pageIndex, nonce: Date.now() });
        } else {
          void loadFromUrl(route.sourceUrl, webpOnly, false, {
            skipHistoryPush: true,
            initialPageIndex: route.pageIndex,
          });
        }
      }
    },
    [
      chapterMeta,
      loadDemoChapter,
      loadFromUrl,
      navigateToCatalog,
      navigateToTab,
      onRequestPageJump,
      onSyncUrlInput,
      openGalleryDetail,
      openGalleryReaderById,
      webpOnly,
    ]
  );

  useEffect(() => {
    if (didInitRouteRef.current) return;
    didInitRouteRef.current = true;
    applyRoute(parseLocationRoute());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onPopState = () => applyRoute(parseLocationRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyRoute]);
}
