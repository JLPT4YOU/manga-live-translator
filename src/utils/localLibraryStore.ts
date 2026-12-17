import type { BookmarkedGallery, GalleryLanguage, GallerySummary } from '../types/nhentai.types.ts';
import type { CachedChapterRecord } from './chapterCacheDb.ts';
import { extractGalleryIdFromSourceUrl } from './chapterRouter.ts';

const BOOKMARKS_KEY = 'mangaflow_bookmarks_v1';
const NH_COVER_CACHE_KEY = 'mangaflow_nh_cover_cache_v1';
const MAX_COVER_CACHE_ITEMS = 120;

export interface CachedNhCoverMeta {
  coverUrl: string;
  language: GalleryLanguage;
  artists: string[];
}

export function proxiedNhImage(remoteUrl: string): string {
  if (!remoteUrl) return '';
  return `/api/image-proxy?url=${encodeURIComponent(remoteUrl)}&referer=${encodeURIComponent(
    'https://nhentai.net/'
  )}`;
}

export function proxiedChapterImage(remoteUrl: string, referer = ''): string {
  const clean = (remoteUrl || '').trim();
  if (!clean) return '';
  if (clean.startsWith('data:') || clean.startsWith('blob:') || clean.startsWith('/')) {
    return clean;
  }
  return `/api/image-proxy?url=${encodeURIComponent(clean)}&referer=${encodeURIComponent(referer)}`;
}

export function readNhCoverCache(): Record<number, CachedNhCoverMeta> {
  try {
    const raw = localStorage.getItem(NH_COVER_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, CachedNhCoverMeta>;
    return parsed && typeof parsed === 'object' ? (parsed as Record<number, CachedNhCoverMeta>) : {};
  } catch {
    return {};
  }
}

export function writeNhCoverCacheEntries(
  entries: Array<{ id: number; meta: CachedNhCoverMeta }>
): Record<number, CachedNhCoverMeta> {
  const current = readNhCoverCache();
  for (const { id, meta } of entries) {
    if (id > 0 && meta.coverUrl) {
      current[id] = meta;
    }
  }
  const keys = Object.keys(current);
  if (keys.length > MAX_COVER_CACHE_ITEMS) {
    for (const k of keys.slice(0, keys.length - MAX_COVER_CACHE_ITEMS)) {
      delete current[Number(k)];
    }
  }
  try {
    localStorage.setItem(NH_COVER_CACHE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
  return current;
}

export function listBookmarks(): BookmarkedGallery[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BookmarkedGallery[];
    return Array.isArray(parsed)
      ? parsed.filter((item) => item && typeof item.id === 'number')
      : [];
  } catch {
    return [];
  }
}

function saveBookmarks(items: BookmarkedGallery[]): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function isGalleryBookmarked(galleryId: number): boolean {
  return listBookmarks().some((b) => b.id === galleryId);
}

export function toggleGalleryBookmark(
  gallery: Pick<GallerySummary, 'id' | 'title' | 'coverUrl' | 'language' | 'numPages' | 'artists'>
): BookmarkedGallery[] {
  const existing = listBookmarks();
  const exists = existing.some((item) => item.id === gallery.id);
  const next = exists
    ? existing.filter((item) => item.id !== gallery.id)
    : [
        {
          id: gallery.id,
          title: gallery.title,
          coverUrl: gallery.coverUrl,
          language: gallery.language,
          numPages: gallery.numPages,
          artist: gallery.artists[0] || '',
          savedAt: Date.now(),
        },
        ...existing,
      ];
  saveBookmarks(next);
  return next;
}

export function getTranslatedPagesByGalleryId(
  history: CachedChapterRecord[]
): Map<number, number> {
  const map = new Map<number, number>();
  for (const rec of history) {
    const id = rec.meta.galleryId ?? extractGalleryIdFromSourceUrl(rec.sourceUrl);
    if (id && rec.doneCount > 0) {
      map.set(id, rec.doneCount);
    }
  }
  return map;
}

export function bookmarkToGallerySummary(item: BookmarkedGallery): GallerySummary {
  return {
    id: item.id,
    mediaId: '',
    title: item.title,
    englishTitle: item.title,
    japaneseTitle: '',
    prettyTitle: item.title,
    coverUrl: item.coverUrl,
    numPages: item.numPages,
    uploadDate: item.savedAt,
    language: item.language,
    artists: item.artist ? [item.artist] : [],
    tags: [],
    tagIds: [],
  };
}

export function removeGalleryBookmark(galleryId: number): BookmarkedGallery[] {
  const next = listBookmarks().filter((item) => item.id !== galleryId);
  saveBookmarks(next);
  return next;
}
