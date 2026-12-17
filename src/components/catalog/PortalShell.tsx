import React from 'react';
import type { ResolvedColorScheme } from '../../hooks/useColorScheme.ts';
import type { TranslatorSettings } from '../../types/manga.types.ts';
import type { BookmarkedGallery, GalleryDetail, GalleryTag } from '../../types/nhentai.types.ts';
import type { CachedChapterRecord } from '../../utils/chapterCacheDb.ts';
import type { CatalogQueryParams, PortalTab } from '../../utils/chapterRouter.ts';
import type { PortalSurface } from '../../hooks/usePortalState.ts';
import { HeaderBar } from '../layout/HeaderBar.tsx';
import { HeroLauncher } from '../hero/HeroLauncher.tsx';
import { CatalogView } from '../catalog/CatalogView.tsx';
import { GalleryDetailView } from '../catalog/GalleryDetailView.tsx';
import { HistoryView } from '../catalog/HistoryView.tsx';
import { LibraryView } from '../catalog/LibraryView.tsx';

interface PortalShellProps {
  surface: PortalSurface;
  catalogParams: CatalogQueryParams;
  activeGalleryId: number | null;
  bookmarks: BookmarkedGallery[];
  history: CachedChapterRecord[];
  settings: TranslatorSettings;
  urlInput: string;
  onUrlInputChange: (val: string) => void;
  onSubmitUrl: (e: React.FormEvent) => void;
  isExtracting: boolean;
  extractError: string | null;
  hasActiveApiKey: boolean;
  resolvedTheme: ResolvedColorScheme;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onEnterFocusMode: () => void;
  onLoadDemo: () => void;
  onOpenHistoryItem: (record: CachedChapterRecord) => void;
  onRenameHistoryItem: (sourceUrl: string, newTitle: string) => void;
  onDeleteHistoryItem: (sourceUrl: string) => void;
  onWebpOnlyChange: (val: boolean) => void;
  onToggleBlacklistTag: (tagName: string) => void;
  portalError: string | null;
  onClearPortalError: () => void;
  isRandomLoading: boolean;
  onNavigateCatalog: (params: CatalogQueryParams) => void;
  onUpdateCatalogParams: (patch: Partial<CatalogQueryParams>) => void;
  onNavigateTab: (tab: PortalTab) => void;
  onOpenGalleryDetail: (galleryId: number) => void;
  onSearchSubmit: (raw: string) => void;
  onRandomGallery: () => void;
  onToggleBookmark: (gallery: GalleryDetail) => void;
  onRemoveBookmark: (galleryId: number) => void;
  onStartGalleryReading: (
    gallery: GalleryDetail,
    mode: 'translated' | 'original',
    pageIndex: number,
    cachedRecord: CachedChapterRecord | null
  ) => void;
}

export function PortalShell({
  surface,
  catalogParams,
  activeGalleryId,
  bookmarks,
  history,
  settings,
  urlInput,
  onUrlInputChange,
  onSubmitUrl,
  isExtracting,
  extractError,
  hasActiveApiKey,
  resolvedTheme,
  onToggleTheme,
  onOpenSettings,
  onEnterFocusMode,
  onLoadDemo,
  onOpenHistoryItem,
  onRenameHistoryItem,
  onDeleteHistoryItem,
  onWebpOnlyChange,
  onToggleBlacklistTag,
  portalError,
  onClearPortalError,
  isRandomLoading,
  onNavigateCatalog,
  onUpdateCatalogParams,
  onNavigateTab,
  onOpenGalleryDetail,
  onSearchSubmit,
  onRandomGallery,
  onToggleBookmark,
  onRemoveBookmark,
  onStartGalleryReading,
}: PortalShellProps) {
  return (
    <>
      <HeaderBar
        urlInput={urlInput}
        onUrlInputChange={onUrlInputChange}
        onSubmitUrl={onSubmitUrl}
        isExtracting={isExtracting}
        hasChapter={false}
        hasActiveApiKey={hasActiveApiKey}
        resolvedTheme={resolvedTheme}
        onToggleTheme={onToggleTheme}
        onOpenSettings={onOpenSettings}
        onResetHome={() => onNavigateCatalog({})}
        onEnterFocusMode={onEnterFocusMode}
        activePortalTab={surface === 'gallery-detail' ? 'catalog' : surface}
        onSelectPortalTab={onNavigateTab}
        bookmarkCount={bookmarks.length}
        historyCount={history.length}
        searchDraft={catalogParams.q || ''}
        onSearchSubmit={onSearchSubmit}
        onRandomGallery={onRandomGallery}
        isRandomLoading={isRandomLoading}
      />

      {portalError && (
        <div className="mx-auto mt-3 max-w-6xl px-3 sm:px-6">
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <span>{portalError}</span>
            <button type="button" onClick={onClearPortalError} className="cursor-pointer font-semibold underline">
              Đóng
            </button>
          </div>
        </div>
      )}

      {surface === 'catalog' && (
        <CatalogView
          params={catalogParams}
          settings={settings}
          bookmarks={bookmarks}
          history={history}
          onChangeParams={onUpdateCatalogParams}
          onResetFilters={() => onNavigateCatalog({})}
          onSelectGallery={onOpenGalleryDetail}
          onOpenSettings={onOpenSettings}
          onSwitchToPaste={() => onNavigateTab('paste')}
        />
      )}

      {surface === 'gallery-detail' && activeGalleryId && (
        <GalleryDetailView
          galleryId={activeGalleryId}
          settings={settings}
          isBookmarked={bookmarks.some((b) => b.id === activeGalleryId)}
          onToggleBookmark={onToggleBookmark}
          onBackToCatalog={() => onNavigateCatalog(catalogParams)}
          onStartReading={onStartGalleryReading}
          onSelectTag={(tag: GalleryTag) => {
            if (tag.type === 'artist') {
              onNavigateCatalog({ artist: tag.name, page: 1 });
            } else if (tag.type === 'tag') {
              onNavigateCatalog({ tags: [tag.name.toLowerCase()], page: 1 });
            } else {
              onNavigateCatalog({ tagId: tag.id, tagName: tag.name, page: 1 });
            }
          }}
          onToggleBlacklistTag={onToggleBlacklistTag}
          onSelectGallery={onOpenGalleryDetail}
        />
      )}

      {surface === 'library' && (
        <LibraryView
          bookmarks={bookmarks}
          history={history}
          onSelectGallery={onOpenGalleryDetail}
          onRemoveBookmark={onRemoveBookmark}
          onSelectArtist={(artist) => onNavigateCatalog({ artist, page: 1 })}
          onBrowseCatalog={() => onNavigateCatalog({})}
        />
      )}

      {surface === 'history' && (
        <HistoryView
          history={history}
          bookmarks={bookmarks}
          settings={settings}
          onOpenItem={onOpenHistoryItem}
          onRenameItem={onRenameHistoryItem}
          onDeleteItem={onDeleteHistoryItem}
          onSelectArtist={(artist) => onNavigateCatalog({ artist, page: 1 })}
          onBrowseCatalog={() => onNavigateCatalog({})}
          onSwitchToPaste={() => onNavigateTab('paste')}
        />
      )}

      {surface === 'paste' && (
        <HeroLauncher
          urlInput={urlInput}
          onUrlInputChange={onUrlInputChange}
          onSubmitUrl={onSubmitUrl}
          onLoadDemo={onLoadDemo}
          onOpenSettings={onOpenSettings}
          isExtracting={isExtracting}
          extractError={extractError}
          hasActiveApiKey={hasActiveApiKey}
          webpOnly={settings.webpOnly}
          onWebpOnlyChange={onWebpOnlyChange}
          historyCount={history.length}
          onOpenHistory={() => onNavigateTab('history')}
        />
      )}
    </>
  );
}
