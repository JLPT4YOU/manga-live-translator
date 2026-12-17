import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ChapterMeta,
  MangaPageItem,
  PageContextUpdate,
  SpeechBubble,
  StoryContextPayload,
  TranslatorSettings,
} from '../types/manga.types.ts';
import {
  buildStoryContextForPage,
  extractSeriesKey,
  loadSeriesGlossary,
  saveSeriesGlossary,
} from '../utils/storyContextTracker.ts';

const MAX_CONCURRENT_TRANSLATIONS = 3;
const SMART_LOOKAHEAD_PAGES = 5;
const PREFETCH_DEBOUNCE_MS = 120;

export function useLazyTranslation(
  settings: TranslatorSettings,
  hasActiveApiKey: boolean,
  chapterMeta: ChapterMeta | null
) {
  const [pages, setPages] = useState<MangaPageItem[]>([]);
  const activeCountRef = useRef(0);
  const queueRef = useRef<number[]>([]);
  const pagesRef = useRef<MangaPageItem[]>([]);
  const settingsRef = useRef(settings);
  const hasKeyRef = useRef(hasActiveApiKey);
  const chapterMetaRef = useRef<ChapterMeta | null>(chapterMeta);
  const prefetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  useEffect(() => {
    settingsRef.current = settings;
    hasKeyRef.current = hasActiveApiKey;
  }, [settings, hasActiveApiKey]);

  useEffect(() => {
    chapterMetaRef.current = chapterMeta;
  }, [chapterMeta]);

  const clearPrefetchTimer = () => {
    if (prefetchTimerRef.current) {
      clearTimeout(prefetchTimerRef.current);
      prefetchTimerRef.current = null;
    }
  };

  useEffect(() => () => clearPrefetchTimer(), []);

  const resetChapterPages = useCallback((newPages: MangaPageItem[]) => {
    clearPrefetchTimer();
    queueRef.current = [];
    activeCountRef.current = 0;
    pagesRef.current = newPages;
    setPages(newPages);
  }, []);

  const processNextInQueue = useCallback(() => {
    const deferred: number[] = [];

    while (
      activeCountRef.current < MAX_CONCURRENT_TRANSLATIONS &&
      queueRef.current.length > 0
    ) {
      const nextIndex = queueRef.current.shift();
      if (nextIndex === undefined) break;

      const targetPage = pagesRef.current[nextIndex];
      if (!targetPage || targetPage.status === 'translating' || targetPage.status === 'done') {
        continue;
      }

      // Sequential context chaining: if the immediately preceding page is actively
      // queued or translating, wait for it to finish so this page inherits its pronouns & plot.
      const prevPage = nextIndex > 0 ? pagesRef.current[nextIndex - 1] : undefined;
      if (prevPage && (prevPage.status === 'translating' || prevPage.status === 'queued')) {
        deferred.push(nextIndex);
        continue;
      }

      activeCountRef.current += 1;
      const markedTranslating = pagesRef.current.map((p, i) =>
        i === nextIndex ? { ...p, status: 'translating' as const, errorMessage: undefined } : p
      );
      pagesRef.current = markedTranslating;
      setPages(markedTranslating);

      const meta = chapterMetaRef.current;
      const seriesKey = extractSeriesKey(meta?.title);
      const seriesGlossary = loadSeriesGlossary(seriesKey);
      const storyContext = buildStoryContextForPage(
        pagesRef.current,
        nextIndex,
        meta,
        seriesGlossary
      );

      runSinglePageTranslation(targetPage, settingsRef.current, hasKeyRef.current, storyContext)
        .then(({ bubbles, usedModel, tokensUsed, contextUpdate }) => {
          if (seriesKey && contextUpdate?.characterRelations?.length) {
            saveSeriesGlossary(seriesKey, contextUpdate.characterRelations);
          }
          const updated = pagesRef.current.map((p, i) =>
            i === nextIndex
              ? { ...p, status: 'done' as const, bubbles, usedModel, tokensUsed, contextUpdate }
              : p
          );
          pagesRef.current = updated;
          setPages(updated);
        })
        .catch((err: unknown) => {
          const msg = err instanceof Error ? err.message : 'Lỗi khi dịch trang này.';
          const updated = pagesRef.current.map((p, i) =>
            i === nextIndex ? { ...p, status: 'error' as const, errorMessage: msg } : p
          );
          pagesRef.current = updated;
          setPages(updated);
        })
        .finally(() => {
          activeCountRef.current = Math.max(0, activeCountRef.current - 1);
          processNextInQueue();
        });
    }

    if (deferred.length > 0) {
      queueRef.current = [...deferred, ...queueRef.current];
    }
  }, []);

  const enqueuePage = useCallback(
    (pageIndex: number, forceRetry = false, priority = false) => {
      const current = pagesRef.current[pageIndex];
      if (!current) return;

      if (!forceRetry && (current.status === 'done' || current.status === 'translating')) {
        return;
      }

      if (!forceRetry && current.status === 'queued') {
        if (priority) {
          queueRef.current = [
            pageIndex,
            ...queueRef.current.filter((idx) => idx !== pageIndex),
          ];
        }
        return;
      }

      const updatedPages = pagesRef.current.map((p, i) =>
        i === pageIndex
          ? { ...p, status: 'queued' as const, errorMessage: undefined, ...(forceRetry ? { bubbles: [] } : {}) }
          : p
      );
      pagesRef.current = updatedPages;
      setPages(updatedPages);

      const withoutCurrent = queueRef.current.filter((idx) => idx !== pageIndex);
      queueRef.current = priority ? [pageIndex, ...withoutCurrent] : [...withoutCurrent, pageIndex];
      processNextInQueue();
    },
    [processNextInQueue]
  );

  /**
   * Smart sliding-window prefetch:
   * 1. Prioritizes the active page immediately.
   * 2. Drops queued (not-yet-started) pages outside [currentIndex .. currentIndex + 2] to save tokens when skipping.
   * 3. Debounces prefetching the next 2 pages so rapid page flips don't waste API calls.
   */
  const focusPageWithSmartPrefetch = useCallback(
    (currentIndex: number) => {
      clearPrefetchTimer();
      const maxWindowIdx = Math.min(pagesRef.current.length - 1, currentIndex + SMART_LOOKAHEAD_PAGES);

      const prunedQueue: number[] = [];
      const droppedSet = new Set<number>();
      for (const idx of queueRef.current) {
        if (idx >= currentIndex && idx <= maxWindowIdx) {
          prunedQueue.push(idx);
        } else {
          droppedSet.add(idx);
        }
      }
      queueRef.current = prunedQueue;

      if (droppedSet.size > 0) {
        const cleaned = pagesRef.current.map((p, i) =>
          droppedSet.has(i) && p.status === 'queued' ? { ...p, status: 'idle' as const } : p
        );
        pagesRef.current = cleaned;
        setPages(cleaned);
      }

      enqueuePage(currentIndex, false, true);

      prefetchTimerRef.current = setTimeout(() => {
        for (let offset = 1; offset <= SMART_LOOKAHEAD_PAGES; offset += 1) {
          const nextIdx = currentIndex + offset;
          const target = pagesRef.current[nextIdx];
          if (target && target.status === 'idle') {
            enqueuePage(nextIdx, false, false);
          }
        }
      }, PREFETCH_DEBOUNCE_MS);
    },
    [enqueuePage]
  );

  const translateAllPages = useCallback(() => {
    clearPrefetchTimer();
    pagesRef.current.forEach((p, idx) => {
      if (p.status === 'idle' || p.status === 'error') {
        enqueuePage(idx, p.status === 'error', false);
      }
    });
  }, [enqueuePage]);

  const updateBubble = useCallback(
    (pageIndex: number, bubbleId: string, patch: Partial<SpeechBubble>) => {
      setPages((prev) =>
        prev.map((page, idx) => {
          if (idx !== pageIndex) return page;
          return {
            ...page,
            bubbles: page.bubbles.map((b) => (b.id === bubbleId ? { ...b, ...patch } : b)),
          };
        })
      );
    },
    []
  );

  const addBubble = useCallback((pageIndex: number, bubble: SpeechBubble) => {
    setPages((prev) =>
      prev.map((page, idx) =>
        idx === pageIndex
          ? { ...page, status: 'done' as const, bubbles: [...page.bubbles, bubble] }
          : page
      )
    );
  }, []);

  const removeBubble = useCallback((pageIndex: number, bubbleId: string) => {
    setPages((prev) =>
      prev.map((page, idx) =>
        idx === pageIndex ? { ...page, bubbles: page.bubbles.filter((b) => b.id !== bubbleId) } : page
      )
    );
  }, []);

  const applySampledColors = useCallback((pageIndex: number, enriched: SpeechBubble[]) => {
    setPages((prev) =>
      prev.map((page, idx) => (idx === pageIndex ? { ...page, bubbles: enriched } : page))
    );
  }, []);

  return {
    pages,
    resetChapterPages,
    enqueuePage,
    focusPageWithSmartPrefetch,
    translateAllPages,
    updateBubble,
    addBubble,
    removeBubble,
    applySampledColors,
  };
}

async function runSinglePageTranslation(
  page: MangaPageItem,
  currentSettings: TranslatorSettings,
  hasActiveKey: boolean,
  storyContext: StoryContextPayload
): Promise<{
  bubbles: SpeechBubble[];
  usedModel?: string;
  tokensUsed?: number;
  contextUpdate?: PageContextUpdate;
}> {
  if (page.isDemo && !hasActiveKey && page.demoFallbackBubbles) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    return { bubbles: page.demoFallbackBubbles };
  }

  const isDataUrl = page.originalUrl.startsWith('data:image/');
  const response = await fetch('/api/translate-page', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageUrl: isDataUrl ? undefined : page.originalUrl,
      imageDataUrl: isDataUrl ? page.originalUrl : undefined,
      referer: page.referer,
      apiKey: currentSettings.apiKey,
      model: currentSettings.model,
      sourceLanguage: currentSettings.sourceLanguage,
      includeSfx: currentSettings.includeSfx,
      contextHint: currentSettings.contextHint,
      storyContext,
    }),
  });

  const data = (await response.json()) as {
    bubbles?: SpeechBubble[];
    usedModel?: string;
    tokensUsed?: number;
    contextUpdate?: PageContextUpdate;
    error?: string;
  };
  if (!response.ok || data.error) {
    throw new Error(data.error || `Dịch thất bại (HTTP ${response.status})`);
  }

  return {
    bubbles: data.bubbles || [],
    usedModel: data.usedModel,
    tokensUsed: data.tokensUsed,
    contextUpdate: data.contextUpdate,
  };
}
