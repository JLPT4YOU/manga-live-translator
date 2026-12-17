import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChapterMeta, MangaPageItem, ReadingLayoutMode } from '../types/manga.types.ts';
import { SequentialImagePreloader } from '../utils/imagePreloader.ts';

interface UseReaderNavigationParams {
  meta: ChapterMeta;
  pages: MangaPageItem[];
  readingLayout: ReadingLayoutMode;
  onSmartFocusPage: (idx: number) => void;
  onReadingProgressChange?: (pageIndex: number) => void;
  initialPageIndex?: number;
  externalPageRequest?: { index: number; nonce: number } | null;
  onPageRouteChange?: (pageIndex: number) => void;
}

export function useReaderNavigation({
  meta,
  pages,
  readingLayout,
  onSmartFocusPage,
  onReadingProgressChange,
  initialPageIndex,
  externalPageRequest,
  onPageRouteChange,
}: UseReaderNavigationParams) {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [pendingResumeIdx, setPendingResumeIdx] = useState<number | null>(null);
  const [isJumping, setIsJumping] = useState(false);
  const [settledPageKey, setSettledPageKey] = useState<string | null>(null);
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const preloaderRef = useRef(new SequentialImagePreloader());
  const preloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const promptedUrlRef = useRef<string | null>(null);
  const prevReadingLayoutRef = useRef<ReadingLayoutMode>(readingLayout);
  const isJumpingRef = useRef(false);
  const jumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jumpSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollAnchorIndexRef = useRef(0);
  const userScrolledUpRef = useRef(false);
  const lastScrollYRef = useRef(0);

  const clearJumpTimers = useCallback(() => {
    if (jumpTimerRef.current) {
      clearTimeout(jumpTimerRef.current);
      jumpTimerRef.current = null;
    }
    if (jumpSettleTimerRef.current) {
      clearTimeout(jumpSettleTimerRef.current);
      jumpSettleTimerRef.current = null;
    }
  }, []);

  const clearPreloadTimer = useCallback(() => {
    if (preloadTimerRef.current) {
      clearTimeout(preloadTimerRef.current);
      preloadTimerRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      clearJumpTimers();
      clearPreloadTimer();
      preloaderRef.current.cancel();
    },
    [clearJumpTimers, clearPreloadTimer]
  );

  const jumpToScrollPage = useCallback(
    (idx: number, instant = true) => {
      clearJumpTimers();
      isJumpingRef.current = true;
      setIsJumping(true);
      scrollAnchorIndexRef.current = idx;
      userScrolledUpRef.current = false;

      jumpTimerRef.current = setTimeout(() => {
        document
          .getElementById(`manga-page-${idx}`)
          ?.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', block: 'start' });
        lastScrollYRef.current = window.scrollY;

        jumpSettleTimerRef.current = setTimeout(() => {
          isJumpingRef.current = false;
          setIsJumping(false);
          lastScrollYRef.current = window.scrollY;
          onSmartFocusPage(idx);
        }, 180);
      }, 80);
    },
    [clearJumpTimers, onSmartFocusPage]
  );

  useEffect(() => {
    const savedIdx = Math.max(0, Math.min(meta.lastPageIndex || 0, Math.max(0, pages.length - 1)));
    clearPreloadTimer();
    preloaderRef.current.clear();
    setSettledPageKey(null);

    if (promptedUrlRef.current !== meta.sourceUrl) {
      promptedUrlRef.current = meta.sourceUrl;
      userScrolledUpRef.current = false;
      if (typeof initialPageIndex === 'number') {
        const clamped = Math.max(0, Math.min(initialPageIndex, Math.max(0, pages.length - 1)));
        setPendingResumeIdx(null);
        setCurrentPageIndex(clamped);
        scrollAnchorIndexRef.current = clamped;
        if (readingLayout === 'scroll' && clamped > 0) {
          jumpToScrollPage(clamped, true);
        }
      } else if (savedIdx > 0) {
        setPendingResumeIdx(savedIdx);
        setCurrentPageIndex(0);
        scrollAnchorIndexRef.current = savedIdx;
      } else {
        setPendingResumeIdx(null);
        setCurrentPageIndex(0);
        scrollAnchorIndexRef.current = 0;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.sourceUrl, pages.length]);

  useEffect(() => {
    if (!externalPageRequest || pages.length === 0) return;
    const clamped = Math.max(0, Math.min(externalPageRequest.index, pages.length - 1));
    setPendingResumeIdx(null);
    setCurrentPageIndex(clamped);
    if (readingLayout === 'scroll') {
      jumpToScrollPage(clamped, true);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [externalPageRequest, pages.length, readingLayout, jumpToScrollPage]);

  const handleConfirmResume = useCallback(() => {
    const target = pendingResumeIdx ?? 0;
    setPendingResumeIdx(null);
    setCurrentPageIndex(target);
    scrollAnchorIndexRef.current = target;
    userScrolledUpRef.current = false;
    onPageRouteChange?.(target);
    if (readingLayout === 'scroll') {
      jumpToScrollPage(target, true);
    }
  }, [pendingResumeIdx, readingLayout, jumpToScrollPage, onPageRouteChange]);

  const handleStartOver = useCallback(() => {
    setPendingResumeIdx(null);
    setCurrentPageIndex(0);
    scrollAnchorIndexRef.current = 0;
    userScrolledUpRef.current = false;
    onReadingProgressChange?.(0);
    onPageRouteChange?.(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [onReadingProgressChange, onPageRouteChange]);

  const safeIndex = Math.min(currentPageIndex, Math.max(0, pages.length - 1));
  const canGoPrev = safeIndex > 0;
  const canGoNext = safeIndex < pages.length - 1;

  // Preserve current page when switching between paged ("click lật") and scroll ("cuộn")
  useEffect(() => {
    const prevLayout = prevReadingLayoutRef.current;
    if (prevLayout === readingLayout) return;
    prevReadingLayoutRef.current = readingLayout;

    if (pages.length === 0 || pendingResumeIdx !== null) return;

    if (prevLayout === 'paged' && readingLayout === 'scroll') {
      jumpToScrollPage(safeIndex, true);
    } else if (prevLayout === 'scroll' && readingLayout === 'paged') {
      clearJumpTimers();
      isJumpingRef.current = false;
      setIsJumping(false);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [readingLayout, pages.length, pendingResumeIdx, safeIndex, jumpToScrollPage, clearJumpTimers]);

  // Track user scroll direction in scroll mode so upward scrolling loads earlier pages on demand
  useEffect(() => {
    if (readingLayout !== 'scroll') return;
    lastScrollYRef.current = window.scrollY;

    const handleScroll = () => {
      const currentY = window.scrollY;
      if (isJumpingRef.current) {
        lastScrollYRef.current = currentY;
        return;
      }
      if (currentY < lastScrollYRef.current - 8) {
        userScrolledUpRef.current = true;
      } else if (currentY > lastScrollYRef.current + 8) {
        userScrolledUpRef.current = false;
      }
      lastScrollYRef.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [readingLayout]);

  const handleScrollPageVisible = useCallback(
    (idx: number, onPageVisible: (pageIndex: number) => void) => {
      if (pendingResumeIdx !== null || isJumpingRef.current) return;
      if (idx >= scrollAnchorIndexRef.current) {
        onPageVisible(idx);
        return;
      }
      // Only auto-load earlier pages if the user actively scrolled up toward them
      if (userScrolledUpRef.current) {
        scrollAnchorIndexRef.current = idx;
        onPageVisible(idx);
      }
    },
    [pendingResumeIdx]
  );

  const handleScrollPageCenter = useCallback(
    (idx: number) => {
      if (pendingResumeIdx !== null || isJumpingRef.current || readingLayout !== 'scroll') return;
      setCurrentPageIndex(idx);
      if (userScrolledUpRef.current || idx > scrollAnchorIndexRef.current) {
        scrollAnchorIndexRef.current = idx;
      }
      onReadingProgressChange?.(idx);
    },
    [pendingResumeIdx, readingLayout, onReadingProgressChange]
  );

  useEffect(() => {
    if (
      pendingResumeIdx === null &&
      readingLayout === 'paged' &&
      pages.length > 0 &&
      onReadingProgressChange
    ) {
      onReadingProgressChange(safeIndex);
    }
  }, [pendingResumeIdx, readingLayout, safeIndex, pages.length, onReadingProgressChange]);

  const notifyPageImageSettled = useCallback((pageIndex: number, success: boolean) => {
    const target = pagesRef.current[pageIndex];
    if (!target) return;
    if (success) {
      preloaderRef.current.markLoaded(target.displayUrl);
    }
    setSettledPageKey(`${pageIndex}:${target.displayUrl}`);
  }, []);

  const activeDisplayUrl = pages[safeIndex]?.displayUrl || '';
  const pagesCount = pages.length;

  // Smart translation prefetch + sequential priority image preloading (+1 -> +2 -> +3)
  useEffect(() => {
    if (pagesCount === 0 || pendingResumeIdx !== null) return;

    if (readingLayout === 'paged') {
      onSmartFocusPage(safeIndex);
    }

    clearPreloadTimer();
    preloaderRef.current.cancel();

    if (!activeDisplayUrl) return;

    const activeKey = `${safeIndex}:${activeDisplayUrl}`;
    const isActiveReady =
      activeDisplayUrl.startsWith('data:') ||
      preloaderRef.current.hasLoaded(activeDisplayUrl) ||
      settledPageKey === activeKey;

    const delayMs = isActiveReady ? 140 : 2500;
    preloadTimerRef.current = setTimeout(() => {
      preloaderRef.current.preloadUpcoming(pagesRef.current, safeIndex);
    }, delayMs);

    return () => {
      clearPreloadTimer();
      preloaderRef.current.cancel();
    };
  }, [pendingResumeIdx, readingLayout, safeIndex, activeDisplayUrl, pagesCount, onSmartFocusPage, settledPageKey, clearPreloadTimer]);

  const goToPage = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0 || nextIndex >= pages.length) return;
      setCurrentPageIndex(nextIndex);
      onPageRouteChange?.(nextIndex);
      if (readingLayout === 'scroll') {
        jumpToScrollPage(nextIndex, true);
        onReadingProgressChange?.(nextIndex);
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
    },
    [pages.length, readingLayout, jumpToScrollPage, onReadingProgressChange, onPageRouteChange]
  );

  useEffect(() => {
    if (readingLayout !== 'paged') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (inInput || target?.isContentEditable || document.querySelector('dialog[open]')) return;

      if (e.key === 'ArrowLeft' && canGoPrev) {
        e.preventDefault();
        goToPage(safeIndex - 1);
      } else if (e.key === 'ArrowRight' && canGoNext) {
        e.preventDefault();
        goToPage(safeIndex + 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [readingLayout, canGoPrev, canGoNext, safeIndex, goToPage]);

  return {
    safeIndex,
    canGoPrev,
    canGoNext,
    pendingResumeIdx,
    isJumping,
    goToPage,
    handleConfirmResume,
    handleStartOver,
    handleScrollPageVisible,
    handleScrollPageCenter,
    notifyPageImageSettled,
  };
}
