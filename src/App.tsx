import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChapterMeta, MangaPageItem, ReaderViewMode } from './types/manga.types.ts';
import { useTranslatorSettings } from './hooks/useTranslatorSettings.ts';
import { useColorScheme } from './hooks/useColorScheme.ts';
import { useLazyTranslation } from './hooks/useLazyTranslation.ts';
import { useChapterLoader, type ChapterLoadOptions } from './hooks/useChapterLoader.ts';
import { usePortalState } from './hooks/usePortalState.ts';
import { useFocusAndKeys } from './hooks/useFocusAndKeys.ts';
import { useAppRouting } from './hooks/useAppRouting.ts';
import { useChapterPersistence } from './hooks/useChapterPersistence.ts';
import { buildChapterPath, pushAppRoute } from './utils/chapterRouter.ts';
import { PortalShell } from './components/catalog/PortalShell.tsx';
import { ReaderWorkspace } from './components/reader/ReaderWorkspace.tsx';
import { BubbleEditorPanel } from './components/reader/BubbleEditorPanel.tsx';
import { BubbleEditContext } from './components/reader/BubbleEditContext.tsx';
import { useBubbleEditing } from './hooks/useBubbleEditing.ts';
import { SettingsDialog } from './components/settings/SettingsDialog.tsx';

export function App() {
  const { settings, updateSettings, hasServerApiKey, hasServerNhentaiKey, hasActiveApiKey } =
    useTranslatorSettings();
  const { preference: colorScheme, systemTheme, resolvedTheme, setPreference: setColorScheme, toggleQuick: toggleColorScheme } =
    useColorScheme();
  const [chapterMeta, setChapterMeta] = useState<ChapterMeta | null>(null);
  const {
    pages,
    resetChapterPages,
    enqueuePage,
    focusPageWithSmartPrefetch,
    translateAllPages,
    updateBubble,
    addBubble,
    removeBubble,
    applySampledColors,
  } = useLazyTranslation(settings, hasActiveApiKey, chapterMeta);
  const [restoredFromCache, setRestoredFromCache] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [viewMode, setViewMode] = useState<ReaderViewMode>('translated');
  const [isPeekingOriginal, setIsPeekingOriginal] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [initialPageIndex, setInitialPageIndex] = useState<number | undefined>(undefined);
  const [externalPageRequest, setExternalPageRequest] = useState<{ index: number; nonce: number } | null>(null);
  const activePageIdxRef = useRef(0);
  const prevViewModeRef = useRef<ReaderViewMode>('translated');

  const { isFocusMode, enterFocusMode, exitFocusMode } = useFocusAndKeys(
    chapterMeta,
    pages,
    setIsPeekingOriginal
  );

  const { history, refreshHistory, handleDeleteHistory, handleRenameChapter } =
    useChapterPersistence(chapterMeta, pages, setChapterMeta);

  const handlePagesLoaded = useCallback(
    (loadedPages: MangaPageItem[], meta: ChapterMeta, isCached = false, options?: ChapterLoadOptions) => {
      resetChapterPages(loadedPages);
      setChapterMeta(meta);
      setRestoredFromCache(isCached);
      const startIdx = options?.initialPageIndex ?? 0;
      activePageIdxRef.current = startIdx;
      setInitialPageIndex(options?.initialPageIndex);
      setExternalPageRequest(null);
      if (!meta.isDemo) setUrlInput(meta.sourceUrl);
      if (!options?.skipHistoryPush) {
        pushAppRoute(buildChapterPath(meta, startIdx), { sourceUrl: meta.sourceUrl });
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [resetChapterPages]
  );

  const { isExtracting, extractError, loadFromUrl, openFromCacheRecord, loadDemoChapter, clearError } =
    useChapterLoader(handlePagesLoaded);

  const clearReaderState = useCallback(() => {
    clearError();
    resetChapterPages([]);
    setChapterMeta(null);
    setRestoredFromCache(false);
    setInitialPageIndex(undefined);
    setExternalPageRequest(null);
    refreshHistory();
  }, [clearError, resetChapterPages, refreshHistory]);

  const portal = usePortalState({
    settings,
    onOpenChapter: handlePagesLoaded,
    onSetViewMode: setViewMode,
    onClearReader: clearReaderState,
  });

  useEffect(() => {
    if (prevViewModeRef.current === 'original' && viewMode !== 'original' && pages.length > 0) {
      focusPageWithSmartPrefetch(activePageIdxRef.current);
    }
    prevViewModeRef.current = viewMode;
  }, [viewMode, pages.length, focusPageWithSmartPrefetch]);

  const handlePageRouteChange = useCallback(
    (pageIndex: number) => {
      activePageIdxRef.current = pageIndex;
      if (!chapterMeta) return;
      pushAppRoute(buildChapterPath(chapterMeta, pageIndex), { sourceUrl: chapterMeta.sourceUrl });
    },
    [chapterMeta]
  );

  useAppRouting({
    chapterMeta,
    pages,
    portalSurface: portal.surface,
    activeGalleryId: portal.activeGalleryId,
    webpOnly: settings.webpOnly,
    navigateToCatalog: portal.navigateToCatalog,
    navigateToTab: portal.navigateToTab,
    openGalleryDetail: portal.openGalleryDetail,
    openGalleryReaderById: portal.openGalleryReaderById,
    loadDemoChapter,
    loadFromUrl,
    onSyncUrlInput: setUrlInput,
    onRequestPageJump: setExternalPageRequest,
  });

  const handleReadingProgressChange = useCallback(
    (pageIndex: number) => {
      activePageIdxRef.current = pageIndex;
      if (!chapterMeta || chapterMeta.isDemo) return;
      setChapterMeta((prev) => (prev ? { ...prev, lastPageIndex: pageIndex } : prev));
    },
    [chapterMeta?.sourceUrl, chapterMeta?.isDemo]
  );

  const guardedEnqueuePage = useCallback(
    (idx: number, forceRetry = false) => {
      if (viewMode === 'original' && !forceRetry) return;
      enqueuePage(idx, forceRetry);
    },
    [viewMode, enqueuePage]
  );

  const guardedSmartFocusPage = useCallback(
    (idx: number) => {
      activePageIdxRef.current = idx;
      if (viewMode === 'original') return;
      focusPageWithSmartPrefetch(idx);
    },
    [viewMode, focusPageWithSmartPrefetch]
  );

  const {
    editingTarget,
    setEditingTarget,
    activeBubble: activeEditingBubble,
    editApi,
    addManualBubble,
    deleteActiveBubble,
    autoFill,
    autoText,
  } = useBubbleEditing({ pages, updateBubble, addBubble, removeBubble });

  return (
    <BubbleEditContext.Provider value={editApi}>
    <div className="min-h-dvh bg-zinc-100 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {!chapterMeta || pages.length === 0 ? (
        <PortalShell
          surface={portal.surface}
          catalogParams={portal.catalogParams}
          activeGalleryId={portal.activeGalleryId}
          bookmarks={portal.bookmarks}
          history={history}
          settings={settings}
          urlInput={urlInput}
          onUrlInputChange={setUrlInput}
          onSubmitUrl={(e) => {
            e.preventDefault();
            void loadFromUrl(urlInput, settings.webpOnly);
          }}
          isExtracting={isExtracting}
          extractError={extractError}
          hasActiveApiKey={hasActiveApiKey}
          resolvedTheme={resolvedTheme}
          onToggleTheme={toggleColorScheme}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onEnterFocusMode={enterFocusMode}
          onLoadDemo={loadDemoChapter}
          onOpenHistoryItem={openFromCacheRecord}
          onRenameHistoryItem={(u, t) => void handleRenameChapter(u, t)}
          onDeleteHistoryItem={(u) => void handleDeleteHistory(u)}
          onWebpOnlyChange={(webpOnly) => updateSettings({ webpOnly })}
          onToggleBlacklistTag={(tagName) => {
            const exists = settings.blacklistedTags.some((t) => t.toLowerCase() === tagName.toLowerCase());
            updateSettings({
              blacklistedTags: exists
                ? settings.blacklistedTags.filter((t) => t.toLowerCase() !== tagName.toLowerCase())
                : [...settings.blacklistedTags, tagName],
            });
          }}
          portalError={portal.portalError}
          onClearPortalError={portal.clearPortalError}
          isRandomLoading={portal.isRandomLoading}
          onNavigateCatalog={(p) => portal.navigateToCatalog(p)}
          onUpdateCatalogParams={portal.updateCatalogParams}
          onNavigateTab={(tab) => portal.navigateToTab(tab)}
          onOpenGalleryDetail={(id) => portal.openGalleryDetail(id)}
          onSearchSubmit={portal.handleSearchSubmit}
          onRandomGallery={() => void portal.handleRandomGallery()}
          onToggleBookmark={portal.handleToggleBookmark}
          onRemoveBookmark={portal.handleRemoveBookmark}
          onStartGalleryReading={(g, mode, idx, cached) => portal.startGalleryReading(g, mode, idx, cached)}
        />
      ) : (
        <ReaderWorkspace
          meta={chapterMeta}
          pages={pages}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          readingLayout={settings.readingLayout}
          onReadingLayoutChange={(readingLayout) => updateSettings({ readingLayout })}
          isPeekingOriginal={isPeekingOriginal}
          onPeekStart={() => setIsPeekingOriginal(true)}
          onPeekEnd={() => setIsPeekingOriginal(false)}
          fontStyle={settings.fontStyle}
          onFontStyleChange={(fontStyle) => updateSettings({ fontStyle })}
          fontScale={settings.fontScale}
          onFontScaleChange={(fontScale) => updateSettings({ fontScale })}
          extractError={extractError}
          hasActiveApiKey={hasActiveApiKey}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onPageVisible={(idx) => guardedEnqueuePage(idx, false)}
          onSmartFocusPage={guardedSmartFocusPage}
          onRetryPage={(idx) => enqueuePage(idx, true, true)}
          onTranslateAll={translateAllPages}
          onApplyColors={applySampledColors}
          onSelectBubble={(pageIndex, bubble) => setEditingTarget({ pageIndex, bubbleId: bubble.id })}
          restoredFromCache={restoredFromCache}
          isFocusMode={isFocusMode}
          onEnterFocusMode={enterFocusMode}
          onExitFocusMode={exitFocusMode}
          onRefreshChapterPages={() => void loadFromUrl(chapterMeta.sourceUrl, settings.webpOnly, true)}
          isExtracting={isExtracting}
          onReadingProgressChange={handleReadingProgressChange}
          onRenameTitle={(t) => void handleRenameChapter(chapterMeta.sourceUrl, t)}
          initialPageIndex={initialPageIndex}
          externalPageRequest={externalPageRequest}
          onPageRouteChange={handlePageRouteChange}
          urlInput={urlInput}
          onUrlInputChange={setUrlInput}
          onSubmitUrl={(e) => {
            e.preventDefault();
            void loadFromUrl(urlInput, settings.webpOnly);
          }}
          resolvedTheme={resolvedTheme}
          onToggleTheme={toggleColorScheme}
          onResetHome={() => portal.navigateToCatalog({})}
          onBackToDetail={
            chapterMeta.galleryId ? () => portal.openGalleryDetail(chapterMeta.galleryId!) : undefined
          }
        />
      )}

      {editingTarget && activeEditingBubble && (
        <BubbleEditorPanel
          bubble={activeEditingBubble}
          pageIndex={editingTarget.pageIndex}
          pageBubbles={pages[editingTarget.pageIndex]?.bubbles ?? []}
          autoFill={autoFill}
          autoText={autoText}
          onSelect={(id) => setEditingTarget({ pageIndex: editingTarget.pageIndex, bubbleId: id })}
          onPatch={(patch) => updateBubble(editingTarget.pageIndex, editingTarget.bubbleId, patch)}
          onAdd={addManualBubble}
          onDelete={deleteActiveBubble}
          onClose={() => setEditingTarget(null)}
        />
      )}

      <SettingsDialog
        isOpen={isSettingsOpen}
        settings={settings}
        hasServerApiKey={hasServerApiKey}
        hasServerNhentaiKey={hasServerNhentaiKey}
        onUpdateSettings={updateSettings}
        colorScheme={colorScheme}
        systemTheme={systemTheme}
        onColorSchemeChange={setColorScheme}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
    </BubbleEditContext.Provider>
  );
}
