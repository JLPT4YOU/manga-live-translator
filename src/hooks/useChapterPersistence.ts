import { useCallback, useEffect, useState } from 'react';
import type { ChapterMeta, MangaPageItem } from '../types/manga.types.ts';
import {
  deleteCachedChapter,
  listChapterHistory,
  renameCachedChapter,
  saveCachedChapter,
  saveReadingProgress,
  type CachedChapterRecord,
} from '../utils/chapterCacheDb.ts';

export function useChapterPersistence(
  chapterMeta: ChapterMeta | null,
  pages: MangaPageItem[],
  setChapterMeta: React.Dispatch<React.SetStateAction<ChapterMeta | null>>
) {
  const [history, setHistory] = useState<CachedChapterRecord[]>([]);

  const refreshHistory = useCallback(() => {
    void listChapterHistory().then(setHistory);
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  useEffect(() => {
    if (!chapterMeta || chapterMeta.isDemo || pages.length === 0) return;
    if (!pages.some((p) => p.status === 'done')) return;
    const timer = setTimeout(() => {
      void saveCachedChapter(chapterMeta, pages).then(refreshHistory);
    }, 550);
    return () => clearTimeout(timer);
  }, [chapterMeta, pages, refreshHistory]);

  useEffect(() => {
    if (!chapterMeta || chapterMeta.isDemo || typeof chapterMeta.lastPageIndex !== 'number') return;
    const url = chapterMeta.sourceUrl;
    const idx = chapterMeta.lastPageIndex;
    const timer = setTimeout(() => void saveReadingProgress(url, idx), 400);
    return () => clearTimeout(timer);
  }, [chapterMeta?.sourceUrl, chapterMeta?.isDemo, chapterMeta?.lastPageIndex]);

  const handleDeleteHistory = useCallback(
    async (sourceUrl: string) => {
      await deleteCachedChapter(sourceUrl);
      refreshHistory();
    },
    [refreshHistory]
  );

  const handleRenameChapter = useCallback(
    async (sourceUrl: string, newTitle: string) => {
      const cleanTitle = newTitle.trim().slice(0, 120);
      if (!cleanTitle) return;
      setChapterMeta((prev) =>
        prev && prev.sourceUrl === sourceUrl ? { ...prev, title: cleanTitle } : prev
      );
      setHistory((prev) =>
        prev.map((item) =>
          item.sourceUrl === sourceUrl ? { ...item, meta: { ...item.meta, title: cleanTitle } } : item
        )
      );
      if (!sourceUrl.startsWith('demo://')) {
        await renameCachedChapter(sourceUrl, cleanTitle);
        refreshHistory();
      }
    },
    [refreshHistory, setChapterMeta]
  );

  return {
    history,
    refreshHistory,
    handleDeleteHistory,
    handleRenameChapter,
  };
}
