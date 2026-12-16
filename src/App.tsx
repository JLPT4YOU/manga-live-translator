import React, { useCallback, useEffect, useState } from 'react';
import type { ChapterMeta, MangaPageItem, ReaderViewMode, SpeechBubble } from './types/manga.types.ts';
import { useTranslatorSettings } from './hooks/useTranslatorSettings.ts';
import { useLazyTranslation } from './hooks/useLazyTranslation.ts';
import { useChapterLoader } from './hooks/useChapterLoader.ts';
import {
  deleteCachedChapter,
  listChapterHistory,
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
    pages,
    resetChapterPages,
    enqueuePage,
    focusPageWithSmartPrefetch,
    translateAllPages,
    updateBubble,
    applySampledColors,
  } = useLazyTranslation(settings, hasActiveApiKey);

  const [chapterMeta, setChapterMeta] = useState<ChapterMeta | null>(null);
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
    (loadedPages: MangaPageItem[], meta: ChapterMeta, isCached = false) => {
      resetChapterPages(loadedPages);
      setChapterMeta(meta);
      setRestoredFromCache(isCached);
      window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const handleResetHome = () => {
    clearError();
    resetChapterPages([]);
    setChapterMeta(null);
    setRestoredFromCache(false);
    refreshHistory();
  };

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

  const activeEditingBubble: SpeechBubble | null = editingTarget
    ? pages[editingTarget.pageIndex]?.bubbles.find((b) => b.id === editingTarget.bubbleId) || null
    : null;

  return (
    <div className="min-h-screen text-slate-100">
      {!isFocusMode && (
        <HeaderBar
          urlInput={urlInput}
          onUrlInputChange={setUrlInput}
          onSubmitUrl={handleSubmitUrl}
          isExtracting={isExtracting}
          hasChapter={Boolean(chapterMeta && pages.length > 0)}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onPeekStart={() => setIsPeekingOriginal(true)}
          onPeekEnd={() => setIsPeekingOriginal(false)}
          hasActiveApiKey={hasActiveApiKey}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onResetHome={handleResetHome}
          onEnterFocusMode={enterFocusMode}
        />
      )}

      {!chapterMeta || pages.length === 0 ? (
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
          onDeleteHistoryItem={(u) => void handleDeleteHistory(u)}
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
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}
