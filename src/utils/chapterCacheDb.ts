import type { ChapterMeta, MangaPageItem } from '../types/manga.types.ts';

export interface CachedChapterRecord {
  sourceUrl: string;
  meta: ChapterMeta;
  pages: MangaPageItem[];
  updatedAt: number;
  doneCount: number;
  totalPages: number;
}

const DB_NAME = 'mangaflow_cache_v1';
const STORE_NAME = 'chapters';
const DB_VERSION = 1;
const MAX_HISTORY_ITEMS = 30;

function openCacheDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'sourceUrl' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getCachedChapter(sourceUrl: string): Promise<CachedChapterRecord | null> {
  try {
    const db = await openCacheDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(sourceUrl.trim());
      req.onsuccess = () => resolve((req.result as CachedChapterRecord) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveCachedChapter(
  meta: ChapterMeta,
  pages: MangaPageItem[]
): Promise<void> {
  if (!meta.sourceUrl || pages.length === 0) return;

  const sanitizedPages: MangaPageItem[] = pages.map((p) => ({
    ...p,
    status: p.status === 'done' ? 'done' : 'idle',
    errorMessage: undefined,
  }));

  const record: CachedChapterRecord = {
    sourceUrl: meta.sourceUrl.trim(),
    meta,
    pages: sanitizedPages,
    updatedAt: Date.now(),
    doneCount: sanitizedPages.filter((p) => p.status === 'done').length,
    totalPages: sanitizedPages.length,
  };

  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage quota / private mode failures silently
  }
}

export async function listChapterHistory(): Promise<CachedChapterRecord[]> {
  try {
    const db = await openCacheDb();
    const all = await new Promise<CachedChapterRecord[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as CachedChapterRecord[]) || []);
      req.onerror = () => resolve([]);
    });

    return all.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export async function deleteCachedChapter(sourceUrl: string): Promise<void> {
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(sourceUrl.trim());
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}
