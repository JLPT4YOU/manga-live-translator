import type { BookmarkedGallery, GallerySummary } from '../types/nhentai.types.ts';
import type { CachedChapterRecord } from './chapterCacheDb.ts';

const BOOKMARKS_KEY = 'mangaflow_bookmarks_v1';

export function proxiedNhImage(remoteUrl: string): string {
  if (!remoteUrl) return '';
  return `/api/image-proxy?url=${encodeURIComponent(remoteUrl)}&referer=${encodeURIComponent(
    'https://nhentai.net/'
  )}`;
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
    const match = rec.sourceUrl.match(/nhentai\.net\/g\/(\d+)/i);
    if (match && rec.doneCount > 0) {
      map.set(Number(match[1]), rec.doneCount);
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
