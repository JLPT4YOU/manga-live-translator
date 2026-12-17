import type { ChapterMeta, MangaPageItem, SpeechBubble } from '../types/manga.types.ts';
import { extractGalleryIdFromSourceUrl } from './chapterRouter.ts';
import { formatSmartChapterTitle } from './smartTitle.ts';

export interface CachedChapterRecord {
  sourceUrl: string;
  meta: ChapterMeta;
  pages: MangaPageItem[];
  updatedAt: number;
  doneCount: number;
  totalPages: number;
  lastPageIndex?: number;
  firstPageUrl?: string;
}

const DB_NAME = 'mangaflow_cache_v1';
const STORE_NAME = 'chapters';
const DB_VERSION = 1;
const MAX_HISTORY_ITEMS = 30;

const LEGACY_GENERIC_TITLE_RE = /^(?:Chương (?:tự dò|từ |truyện)|Trang truyện \()/i;

function resolveCachedTitle(storedTitle: string, sourceUrl: string): string {
  const trimmed = (storedTitle || '').trim();
  if (sourceUrl.startsWith('demo://')) return trimmed || 'Bản Demo Tương Tác';
  if (!trimmed || LEGACY_GENERIC_TITLE_RE.test(trimmed)) {
    return formatSmartChapterTitle(trimmed, sourceUrl);
  }
  return trimmed;
}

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
  const cleanUrl = sourceUrl.trim();
  try {
    const remoteRes = await fetch(`/api/cache/chapter?sourceUrl=${encodeURIComponent(cleanUrl)}`);
    if (remoteRes.ok) {
      const data = (await remoteRes.json()) as {
        found: boolean;
        chapter?: {
          source_url: string;
          title: string;
          referer: string;
          strategy: string;
          total_pages: number;
          done_pages: number;
          last_page_index?: number;
          pages_urls: string[];
          updated_at: string;
        };
        pages?: Array<{
          page_index: number;
          image_url: string;
          bubbles: SpeechBubble[];
          used_model?: string;
          tokens_used?: number;
        }>;
      };

      if (data.found && data.chapter && Array.isArray(data.chapter.pages_urls) && data.chapter.pages_urls.length > 0) {
        const translatedMap = new Map((data.pages || []).map((p) => [p.page_index, p]));
        const referer = data.chapter.referer || '';
        const pages: MangaPageItem[] = data.chapter.pages_urls.map((pageUrl, idx) => {
          const saved = translatedMap.get(idx);
          return {
            id: `sb-page-${idx}-${Date.now()}`,
            index: idx,
            originalUrl: pageUrl,
            displayUrl: `/api/image-proxy?url=${encodeURIComponent(pageUrl)}&referer=${encodeURIComponent(referer)}`,
            referer,
            status: saved ? 'done' : 'idle',
            bubbles: saved?.bubbles || [],
            usedModel: saved?.used_model,
            tokensUsed: saved?.tokens_used,
          };
        });

        return {
          sourceUrl: data.chapter.source_url,
          meta: {
            title: resolveCachedTitle(data.chapter.title, data.chapter.source_url),
            sourceUrl: data.chapter.source_url,
            referer,
            strategy: data.chapter.strategy,
            galleryId: extractGalleryIdFromSourceUrl(data.chapter.source_url) ?? undefined,
            lastPageIndex: data.chapter.last_page_index || 0,
          },
          pages,
          updatedAt: Date.parse(data.chapter.updated_at) || Date.now(),
          doneCount: pages.filter((p) => p.status === 'done').length,
          totalPages: pages.length,
          lastPageIndex: data.chapter.last_page_index || 0,
          firstPageUrl: pages[0]?.originalUrl,
        };
      }
    }
  } catch {
    // fallback to IndexedDB
  }

  try {
    const db = await openCacheDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(cleanUrl);
      req.onsuccess = () => {
        const rec = (req.result as CachedChapterRecord) || null;
        if (!rec) return resolve(null);
        resolve({
          ...rec,
          meta: {
            ...rec.meta,
            title: resolveCachedTitle(rec.meta?.title || '', rec.sourceUrl),
          },
        });
      };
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
    lastPageIndex: meta.lastPageIndex || 0,
    firstPageUrl: sanitizedPages[0]?.originalUrl || sanitizedPages[0]?.displayUrl,
  };

  // 1. Save to local IndexedDB
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore local quota issues
  }

  // 2. Sync to Supabase PostgreSQL via backend API
  try {
    await fetch('/api/cache/chapter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceUrl: record.sourceUrl,
        title: meta.title,
        referer: meta.referer,
        strategy: meta.strategy,
        totalPages: pages.length,
        donePages: record.doneCount,
        lastPageIndex: meta.lastPageIndex,
        pagesUrls: pages.map((p) => p.originalUrl),
      }),
    });

    const donePages = sanitizedPages.filter((p) => p.status === 'done');
    await Promise.all(
      donePages.map((p) =>
        fetch('/api/cache/page', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceUrl: record.sourceUrl,
            pageIndex: p.index,
            imageUrl: p.originalUrl,
            bubbles: p.bubbles,
            usedModel: p.usedModel,
            tokensUsed: p.tokensUsed || 0,
          }),
        })
      )
    );
  } catch {
    // ignore offline sync errors
  }
}

export async function listChapterHistory(): Promise<CachedChapterRecord[]> {
  try {
    const res = await fetch('/api/cache/history');
    if (res.ok) {
      const data = (await res.json()) as {
        enabled: boolean;
        chapters: Array<{
          source_url: string;
          title: string;
          referer: string;
          strategy: string;
          total_pages: number;
          done_pages: number;
          last_page_index?: number;
          pages_urls: string[];
          updated_at: string;
        }>;
      };
      if (data.enabled && Array.isArray(data.chapters)) {
        return data.chapters.map((c) => {
          const galleryId = extractGalleryIdFromSourceUrl(c.source_url) ?? undefined;
          const firstPageUrl =
            Array.isArray(c.pages_urls) && c.pages_urls.length > 0 ? c.pages_urls[0] : undefined;
          return {
            sourceUrl: c.source_url,
            meta: {
              title: resolveCachedTitle(c.title, c.source_url),
              sourceUrl: c.source_url,
              referer: c.referer,
              strategy: c.strategy,
              galleryId,
              lastPageIndex: c.last_page_index || 0,
            },
            pages: [],
            updatedAt: Date.parse(c.updated_at) || Date.now(),
            doneCount: c.done_pages,
            totalPages: c.total_pages,
            lastPageIndex: c.last_page_index || 0,
            firstPageUrl,
          };
        });
      }
    }
  } catch {
    // fallback to local IndexedDB
  }

  try {
    const db = await openCacheDb();
    const all = await new Promise<CachedChapterRecord[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as CachedChapterRecord[]) || []);
      req.onerror = () => resolve([]);
    });
    return all
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_HISTORY_ITEMS)
      .map((rec) => ({
        ...rec,
        meta: {
          ...rec.meta,
          title: formatSmartChapterTitle(rec.meta?.title || '', rec.sourceUrl),
          galleryId:
            rec.meta?.galleryId ?? extractGalleryIdFromSourceUrl(rec.sourceUrl) ?? undefined,
        },
        firstPageUrl:
          rec.firstPageUrl || rec.pages?.[0]?.originalUrl || rec.pages?.[0]?.displayUrl,
      }));
  } catch {
    return [];
  }
}

export async function saveReadingProgress(
  sourceUrl: string,
  lastPageIndex: number
): Promise<void> {
  const cleanUrl = sourceUrl.trim();
  if (!cleanUrl) return;

  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(cleanUrl);
      getReq.onsuccess = () => {
        const rec = getReq.result as CachedChapterRecord | undefined;
        if (rec) {
          rec.lastPageIndex = lastPageIndex;
          rec.meta = { ...rec.meta, lastPageIndex };
          rec.updatedAt = Date.now();
          store.put(rec);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }

  try {
    await fetch('/api/cache/progress', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceUrl: cleanUrl, lastPageIndex }),
    });
  } catch {
    // ignore
  }
}

export async function renameCachedChapter(
  sourceUrl: string,
  newTitle: string
): Promise<void> {
  const cleanUrl = sourceUrl.trim();
  const cleanTitle = newTitle.trim().slice(0, 120);
  if (!cleanUrl || !cleanTitle) return;

  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(cleanUrl);
      getReq.onsuccess = () => {
        const rec = getReq.result as CachedChapterRecord | undefined;
        if (rec) {
          rec.meta = { ...rec.meta, title: cleanTitle };
          rec.updatedAt = Date.now();
          store.put(rec);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }

  try {
    await fetch('/api/cache/title', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceUrl: cleanUrl, title: cleanTitle }),
    });
  } catch {
    // ignore
  }
}

export async function deleteCachedChapter(sourceUrl: string): Promise<void> {
  const cleanUrl = sourceUrl.trim();
  try {
    await fetch(`/api/cache/chapter?sourceUrl=${encodeURIComponent(cleanUrl)}`, {
      method: 'DELETE',
    });
  } catch {
    // ignore
  }
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(cleanUrl);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}
