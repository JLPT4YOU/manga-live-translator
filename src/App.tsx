import React, { useCallback, useEffect, useState } from 'react';
import type { ChapterMeta, MangaPageItem, ReaderViewMode, SpeechBubble } from './types/manga.types.ts';
import { useTranslatorSettings } from './hooks/useTranslatorSettings.ts';
import { useLazyTranslation } from './hooks/useLazyTranslation.ts';
import { useChapterLoader } from './hooks/useChapterLoader.ts';
import {
  deleteCachedChapter,
  listChapterHistory,
  saveCachedChapter,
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setIsPeekingOriginal(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setIsPeekingOriginal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', () => setIsPeekingOriginal(false));
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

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

  const handleDeleteHistory = async (sourceUrl: string) => {
    await deleteCachedChapter(sourceUrl);
    refreshHistory();
  };

  const activeEditingBubble: SpeechBubble | null = editingTarget
    ? pages[editingTarget.pageIndex]?.bubbles.find((b) => b.id === editingTarget.bubbleId) || null
    : null;

  return (
    <div className="min-h-screen text-slate-100">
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
      />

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
