import { useState } from 'react';
import type { ChapterMeta, MangaPageItem } from '../types/manga.types.ts';
import { createBuiltInDemoPages } from '../constants/demoChapter.ts';
import { getCachedChapter, type CachedChapterRecord } from '../utils/chapterCacheDb.ts';
import { formatSmartChapterTitle } from '../utils/smartTitle.ts';

interface ExtractApiResponse {
  title: string;
  sourceUrl: string;
  referer: string;
  pages: string[];
  strategy: string;
  filteredWebpCount?: number;
  error?: string;
}

export interface ChapterLoadOptions {
  skipHistoryPush?: boolean;
  initialPageIndex?: number;
}

export function useChapterLoader(
  onPagesLoaded: (
    pages: MangaPageItem[],
    meta: ChapterMeta,
    restoredFromCache?: boolean,
    options?: ChapterLoadOptions
  ) => void
) {
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const loadFromUrl = async (
    rawUrl: string,
    webpOnly = true,
    forceRefresh = false,
    options?: ChapterLoadOptions
  ) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setExtractError('Vui lòng dán đường dẫn chương truyện cần dịch.');
      return;
    }

    setIsExtracting(true);
    setExtractError(null);

    try {
      const existingCached = await getCachedChapter(trimmed);
      if (!forceRefresh && existingCached && existingCached.pages.length > 0) {
        onPagesLoaded(existingCached.pages, existingCached.meta, true, options);
        return;
      }

      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed, webpOnly }),
      });

      const data = (await res.json()) as ExtractApiResponse;
      if (!res.ok || data.error) {
        throw new Error(data.error || `Không thể trích xuất trang truyện (HTTP ${res.status})`);
      }

      const cachedByUrl = new Map(
        (existingCached?.pages || []).map((p) => [p.originalUrl, p])
      );

      const smartTitle = formatSmartChapterTitle(data.title, data.sourceUrl);
      const items: MangaPageItem[] = data.pages.map((pageUrl, idx) => {
        const prev = cachedByUrl.get(pageUrl);
        if (prev && prev.status === 'done') {
          return { ...prev, index: idx };
        }
        return {
          id: `page-${idx}-${Date.now()}`,
          index: idx,
          originalUrl: pageUrl,
          displayUrl: `/api/image-proxy?url=${encodeURIComponent(pageUrl)}&referer=${encodeURIComponent(
            data.referer || ''
          )}`,
          referer: data.referer || '',
          status: 'idle',
          bubbles: [],
        };
      });

      onPagesLoaded(
        items,
        {
          title: smartTitle,
          sourceUrl: trimmed,
          referer: data.referer,
          strategy: data.strategy,
          filteredWebpCount: data.filteredWebpCount,
        },
        false,
        options
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi không xác định khi tải chương truyện.';
      setExtractError(msg);
    } finally {
      setIsExtracting(false);
    }
  };

  const openFromCacheRecord = async (record: CachedChapterRecord, options?: ChapterLoadOptions) => {
    setExtractError(null);
    if (record.pages.length > 0) {
      onPagesLoaded(record.pages, record.meta, true, options);
      return;
    }
    setIsExtracting(true);
    try {
      const full = await getCachedChapter(record.sourceUrl);
      if (full && full.pages.length > 0) {
        onPagesLoaded(full.pages, full.meta, true, options);
      } else {
        await loadFromUrl(record.sourceUrl, true, true, options);
      }
    } finally {
      setIsExtracting(false);
    }
  };

  const loadDemoChapter = (options?: ChapterLoadOptions) => {
    setExtractError(null);
    const demoPages = createBuiltInDemoPages();
    onPagesLoaded(
      demoPages,
      {
        title: 'Midnight Gate — Phân Khu 7 (Bản Demo Tương Tác)',
        sourceUrl: 'demo://midnight-gate-ch1',
        referer: '',
        strategy: 'built-in-demo',
        isDemo: true,
      },
      false,
      options
    );
  };

  const clearError = () => setExtractError(null);

  return {
    isExtracting,
    extractError,
    loadFromUrl,
    openFromCacheRecord,
    loadDemoChapter,
    clearError,
  };
}
