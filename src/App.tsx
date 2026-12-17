import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ChapterMeta, MangaPageItem, ReaderViewMode, SpeechBubble } from './types/manga.types.ts';
import { useTranslatorSettings } from './hooks/useTranslatorSettings.ts';
import { useColorScheme } from './hooks/useColorScheme.ts';
import { useLazyTranslation } from './hooks/useLazyTranslation.ts';
import { useChapterLoader, type ChapterLoadOptions } from './hooks/useChapterLoader.ts';
import { buildChapterPath, parseLocationRoute, pushAppRoute } from './utils/chapterRouter.ts';
import {
  deleteCachedChapter,
  listChapterHistory,
  renameCachedChapter,
  saveCachedChapter,
  saveReadingProgress,
  type CachedChapterRecord,
} from './utils/chapterCacheDb.ts';
import { HeaderBar } from './components/layout/HeaderBar.tsx';
import { HeroLauncher } from './components/hero/HeroLauncher.tsx';
import { ReaderWorkspace } from './components/reader/ReaderWorkspace.tsx';
import { BubbleEditorModal } from './components/reader/BubbleEditorModal.tsx';
import { SettingsDialog } from './components/settings/SettingsDialog.tsx';

export function App() {
  const { settings, updateSettings, hasServerApiKey, hasActiveApiKey } = useTranslatorSettings();
  const {
    preference: colorScheme,
    systemTheme,
    resolvedTheme,
    setPreference: setColorScheme,
    toggleQuick: toggleColorScheme,
  } = useColorScheme();
  const [chapterMeta, setChapterMeta] = useState<ChapterMeta | null>(null);
  const {
    pages,
    resetChapterPages,
    enqueuePage,
    focusPageWithSmartPrefetch,
    translateAllPages,
    updateBubble,
    applySampledColors,
  } = useLazyTranslation(settings, hasActiveApiKey, chapterMeta);
  const [restoredFromCache, setRestoredFromCache] = useState(false);
  const [history, setHistory] = useState<CachedChapterRecord[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [viewMode, setViewMode] = useState<ReaderViewMode>('translated');
  const [isPeekingOriginal, setIsPeekingOriginal] = useState(false);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<{ pageIndex: number; bubbleId: string } | null>(
    null
  );
  const [initialPageIndex, setInitialPageIndex] = useState<number | undefined>(undefined);
  const [externalPageRequest, setExternalPageRequest] = useState<{
    index: number;
    nonce: number;
  } | null>(null);
  const didInitRouteRef = useRef(false);

  const refreshHistory = useCallback(() => {
    void listChapterHistory().then(setHistory);
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  // Auto-save translated pages & manual edits into IndexedDB cache
  useEffect(() => {
    if (!chapterMeta || chapterMeta.isDemo || pages.length === 0) return;
    const hasTranslatedPage = pages.some((p) => p.status === 'done');
    if (!hasTranslatedPage) return;

    const timer = setTimeout(() => {
      void saveCachedChapter(chapterMeta, pages).then(refreshHistory);
    }, 550);
    return () => clearTimeout(timer);
  }, [chapterMeta, pages, refreshHistory]);

  const handlePagesLoaded = useCallback(
    (
      loadedPages: MangaPageItem[],
      meta: ChapterMeta,
      isCached = false,
      options?: ChapterLoadOptions
    ) => {
      resetChapterPages(loadedPages);
      setChapterMeta(meta);
      setRestoredFromCache(isCached);
      setInitialPageIndex(options?.initialPageIndex);
      setExternalPageRequest(null);
      if (!meta.isDemo) {
        setUrlInput(meta.sourceUrl);
      }
      if (!options?.skipHistoryPush) {
        pushAppRoute(buildChapterPath(meta, options?.initialPageIndex ?? 0), {
          sourceUrl: meta.sourceUrl,
        });
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [resetChapterPages]
  );

  const {
    isExtracting,
    extractError,
    loadFromUrl,
    openFromCacheRecord,
    loadDemoChapter,
    clearError,
  } = useChapterLoader(handlePagesLoaded);

  const enterFocusMode = useCallback(() => {
    setIsFocusMode(true);
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        void document.documentElement.requestFullscreen();
      }
    } catch {
      // iOS Safari fallback: Zen Focus Mode still hides toolbars & fits 97dvh
    }
  }, []);

  const exitFocusMode = useCallback(() => {
    setIsFocusMode(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) setIsFocusMode(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setIsPeekingOriginal(true);
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (!inInput && !document.querySelector('dialog[open]') && (e.key === 'f' || e.key === 'F')) {
        if (chapterMeta && pages.length > 0) {
          e.preventDefault();
          if (isFocusMode) exitFocusMode();
          else enterFocusMode();
        }
      }
      if (e.key === 'Escape' && isFocusMode && !document.fullscreenElement) {
        exitFocusMode();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setIsPeekingOriginal(false);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => setIsPeekingOriginal(false));
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [chapterMeta, pages.length, isFocusMode, enterFocusMode, exitFocusMode]);

  const handleSubmitUrl = (e: React.FormEvent) => {
    e.preventDefault();
    void loadFromUrl(urlInput, settings.webpOnly);
  };

  const handleResetHome = useCallback(() => {
    clearError();
    resetChapterPages([]);
    setChapterMeta(null);
    setRestoredFromCache(false);
    setInitialPageIndex(undefined);
    setExternalPageRequest(null);
    pushAppRoute('/');
    refreshHistory();
  }, [clearError, resetChapterPages, refreshHistory]);

  const handlePageRouteChange = useCallback(
    (pageIndex: number) => {
      if (!chapterMeta) return;
      pushAppRoute(buildChapterPath(chapterMeta, pageIndex), {
        sourceUrl: chapterMeta.sourceUrl,
      });
    },
    [chapterMeta]
  );

  useEffect(() => {
    if (chapterMeta && pages.length > 0) {
      document.title = `${chapterMeta.title} — MangaFlow`;
    } else {
      document.title = 'MangaFlow — Dịch Truyện Manga Trực Tiếp Từ Link';
    }
  }, [chapterMeta, pages.length]);

  useEffect(() => {
    if (didInitRouteRef.current) return;
    didInitRouteRef.current = true;
    const route = parseLocationRoute();
    if (route.kind === 'demo') {
      loadDemoChapter({ skipHistoryPush: true, initialPageIndex: route.pageIndex });
    } else if (route.kind === 'read') {
      setUrlInput(route.sourceUrl);
      void loadFromUrl(route.sourceUrl, settings.webpOnly, false, {
        skipHistoryPush: true,
        initialPageIndex: route.pageIndex,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const route = parseLocationRoute();
      if (route.kind === 'home') {
        clearError();
        resetChapterPages([]);
        setChapterMeta(null);
        setRestoredFromCache(false);
        setInitialPageIndex(undefined);
        setExternalPageRequest(null);
        refreshHistory();
        return;
      }

      if (route.kind === 'demo') {
        if (chapterMeta?.isDemo) {
          setExternalPageRequest({ index: route.pageIndex, nonce: Date.now() });
        } else {
          loadDemoChapter({ skipHistoryPush: true, initialPageIndex: route.pageIndex });
        }
        return;
      }

      if (route.kind === 'read') {
        setUrlInput(route.sourceUrl);
        if (chapterMeta && chapterMeta.sourceUrl === route.sourceUrl) {
          setExternalPageRequest({ index: route.pageIndex, nonce: Date.now() });
        } else {
          void loadFromUrl(route.sourceUrl, settings.webpOnly, false, {
            skipHistoryPush: true,
            initialPageIndex: route.pageIndex,
          });
        }
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [
    chapterMeta,
    settings.webpOnly,
    clearError,
    resetChapterPages,
    refreshHistory,
    loadDemoChapter,
    loadFromUrl,
  ]);

  const handleReadingProgressChange = useCallback(
    (pageIndex: number) => {
      if (!chapterMeta || chapterMeta.isDemo) return;
      setChapterMeta((prev) => (prev ? { ...prev, lastPageIndex: pageIndex } : prev));
    },
    [chapterMeta?.sourceUrl, chapterMeta?.isDemo]
  );

  // Debounced sync of reading position to Supabase & IndexedDB
  useEffect(() => {
    if (!chapterMeta || chapterMeta.isDemo || typeof chapterMeta.lastPageIndex !== 'number') return;
    const url = chapterMeta.sourceUrl;
    const idx = chapterMeta.lastPageIndex;
    const timer = setTimeout(() => {
      void saveReadingProgress(url, idx);
    }, 400);
    return () => clearTimeout(timer);
  }, [chapterMeta?.sourceUrl, chapterMeta?.isDemo, chapterMeta?.lastPageIndex]);

  const handleDeleteHistory = async (sourceUrl: string) => {
    await deleteCachedChapter(sourceUrl);
    refreshHistory();
  };

  const handleRenameChapter = async (sourceUrl: string, newTitle: string) => {
    const cleanTitle = newTitle.trim().slice(0, 120);
    if (!cleanTitle) return;

    setChapterMeta((prev) =>
      prev && prev.sourceUrl === sourceUrl ? { ...prev, title: cleanTitle } : prev
    );
    setHistory((prev) =>
      prev.map((item) =>
        item.sourceUrl === sourceUrl
          ? { ...item, meta: { ...item.meta, title: cleanTitle } }
          : item
      )
    );

    if (!sourceUrl.startsWith('demo://')) {
      await renameCachedChapter(sourceUrl, cleanTitle);
      refreshHistory();
    }
  };

  const activeEditingBubble: SpeechBubble | null = editingTarget
    ? pages[editingTarget.pageIndex]?.bubbles.find((b) => b.id === editingTarget.bubbleId) || null
    : null;

  return (
    <div className="min-h-dvh bg-zinc-100 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {!chapterMeta || pages.length === 0 ? (
        <>
          <HeaderBar
            urlInput={urlInput}
            onUrlInputChange={setUrlInput}
            onSubmitUrl={handleSubmitUrl}
            isExtracting={isExtracting}
            hasChapter={false}
            hasActiveApiKey={hasActiveApiKey}
            resolvedTheme={resolvedTheme}
            onToggleTheme={toggleColorScheme}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onResetHome={handleResetHome}
            onEnterFocusMode={enterFocusMode}
          />
          <HeroLauncher
            urlInput={urlInput}
            onUrlInputChange={setUrlInput}
            onSubmitUrl={handleSubmitUrl}
            onLoadDemo={loadDemoChapter}
            onOpenSettings={() => setIsSettingsOpen(true)}
            isExtracting={isExtracting}
            extractError={extractError}
            hasActiveApiKey={hasActiveApiKey}
            webpOnly={settings.webpOnly}
            onWebpOnlyChange={(webpOnly) => updateSettings({ webpOnly })}
            history={history}
            onOpenHistoryItem={openFromCacheRecord}
            onRenameHistoryItem={(u, t) => void handleRenameChapter(u, t)}
            onDeleteHistoryItem={(u) => void handleDeleteHistory(u)}
          />
        </>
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
          onPageVisible={(idx) => enqueuePage(idx, false)}
          onSmartFocusPage={focusPageWithSmartPrefetch}
          onRetryPage={(idx) => enqueuePage(idx, true, true)}
          onTranslateAll={translateAllPages}
          onApplyColors={applySampledColors}
          onSelectBubble={(pageIndex, bubble) =>
            setEditingTarget({ pageIndex, bubbleId: bubble.id })
          }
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
          onSubmitUrl={handleSubmitUrl}
          resolvedTheme={resolvedTheme}
          onToggleTheme={toggleColorScheme}
          onResetHome={handleResetHome}
        />
      )}

      <BubbleEditorModal
        isOpen={Boolean(activeEditingBubble)}
        bubble={activeEditingBubble}
        pageIndex={editingTarget?.pageIndex ?? null}
        onClose={() => setEditingTarget(null)}
        onUpdateBubble={updateBubble}
      />

      <SettingsDialog
        isOpen={isSettingsOpen}
        settings={settings}
        hasServerApiKey={hasServerApiKey}
        onUpdateSettings={updateSettings}
        colorScheme={colorScheme}
        systemTheme={systemTheme}
        onColorSchemeChange={setColorScheme}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}
