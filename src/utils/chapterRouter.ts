import type { ChapterMeta } from '../types/manga.types.ts';
import type { GallerySortMode } from '../types/nhentai.types.ts';

export type PortalTab = 'catalog' | 'library' | 'history' | 'paste';

export interface CatalogQueryParams {
  q?: string;
  sort?: GallerySortMode;
  lang?: 'all' | 'japanese' | 'english' | 'chinese';
  artist?: string;
  tags?: string[];
  excludeTags?: string[];
  tagId?: number;
  tagName?: string;
  page?: number;
}

export type ParsedRoute =
  | { kind: 'catalog'; params: CatalogQueryParams }
  | { kind: 'library' }
  | { kind: 'history' }
  | { kind: 'paste' }
  | { kind: 'gallery-detail'; galleryId: number }
  | { kind: 'gallery-read'; galleryId: number; pageIndex: number }
  | { kind: 'demo'; pageIndex: number }
  | { kind: 'read'; sourceUrl: string; pageIndex: number };

const DEMO_SOURCE_URL = 'demo://midnight-gate-ch1';

const VALID_SORTS = new Set<GallerySortMode>([
  'date',
  'popular-today',
  'popular-week',
  'popular',
]);

const VALID_LANGS = new Set(['all', 'japanese', 'english', 'chinese']);

export function extractGalleryIdFromSourceUrl(sourceUrl: string): number | null {
  const match = sourceUrl.match(/nhentai\.net\/g\/(\d+)/i);
  if (!match) return null;
  const id = Number.parseInt(match[1], 10);
  return Number.isFinite(id) && id > 0 ? id : null;
}

/**
 * Parse quick gallery code (#177013, 177013, g/177013, https://nhentai.net/g/177013).
 */
export function parseQuickGalleryCode(input: string): number | null {
  const trimmed = input.trim();
  const match =
    trimmed.match(/^#?(\d{1,7})$/) ||
    trimmed.match(/(?:^|\/)g\/(\d{1,7})(?:\/|$|\?|#)/i);
  if (!match) return null;
  const num = Number.parseInt(match[1], 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function parseCsvList(raw: string | null): string[] | undefined {
  if (!raw) return undefined;
  const list = Array.from(
    new Set(
      raw
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    )
  );
  return list.length > 0 ? list : undefined;
}

/**
 * Build URL path for catalog filtering & pagination.
 */
export function buildCatalogPath(params: CatalogQueryParams): string {
  const search = new URLSearchParams();
  if (params.q && params.q.trim()) search.set('q', params.q.trim());
  if (params.sort && params.sort !== 'date') search.set('sort', params.sort);
  if (params.lang && params.lang !== 'all') search.set('lang', params.lang);
  if (params.artist && params.artist.trim()) search.set('artist', params.artist.trim());
  if (params.tags && params.tags.length > 0) search.set('tags', params.tags.join(','));
  if (params.excludeTags && params.excludeTags.length > 0) {
    search.set('exclude', params.excludeTags.join(','));
  }
  if (params.tagId && params.tagId > 0) search.set('tagId', String(params.tagId));
  if (params.tagName && params.tagName.trim()) search.set('tagName', params.tagName.trim());
  if (params.page && params.page > 1) search.set('page', String(params.page));
  const qs = search.toString();
  return qs ? `/?${qs}` : '/';
}

/**
 * Convert a chapter title (including Vietnamese diacritics) into a clean URL slug.
 */
export function slugifyTitle(title: string): string {
  const normalized = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);

  return normalized || 'truyen';
}

/**
 * Build an app URL path with `/` segments for the active chapter and 1-based page.
 */
export function buildChapterPath(
  meta: Pick<ChapterMeta, 'title' | 'sourceUrl' | 'isDemo' | 'galleryId'>,
  pageIndex = 0
): string {
  const pageNum = Math.max(1, Math.floor(pageIndex) + 1);
  if (meta.galleryId && meta.galleryId > 0) {
    return `/gallery/${meta.galleryId}/trang-${pageNum}`;
  }
  if (meta.isDemo || meta.sourceUrl === DEMO_SOURCE_URL || meta.sourceUrl.startsWith('demo://')) {
    return `/demo/trang-${pageNum}`;
  }
  const slug = slugifyTitle(meta.title);
  return `/read/${slug}/trang-${pageNum}?url=${encodeURIComponent(meta.sourceUrl)}`;
}

function parsePageSegment(segment: string | undefined): number {
  if (!segment) return 0;
  const match = segment.match(/^trang-(\d+)$/i) || segment.match(/^(\d+)$/);
  if (!match) return 0;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed - 1 : 0;
}

/**
 * Parse `window.location` pathname & search into a structured app route.
 */
export function parseLocationRoute(
  loc: Pick<Location, 'pathname' | 'search'> = window.location
): ParsedRoute {
  const segments = loc.pathname.split('/').filter(Boolean);
  const params = new URLSearchParams(loc.search);

  if (segments.length === 0) {
    const sortRaw = params.get('sort') || 'date';
    const langRaw = params.get('lang') || 'all';
    const tagIdRaw = Number(params.get('tagId') || 0);
    const pageRaw = Number(params.get('page') || 1);
    return {
      kind: 'catalog',
      params: {
        q: params.get('q')?.trim() || undefined,
        sort: VALID_SORTS.has(sortRaw as GallerySortMode) ? (sortRaw as GallerySortMode) : 'date',
        lang: VALID_LANGS.has(langRaw)
          ? (langRaw as 'all' | 'japanese' | 'english' | 'chinese')
          : 'all',
        artist: params.get('artist')?.trim() || undefined,
        tags: parseCsvList(params.get('tags')),
        excludeTags: parseCsvList(params.get('exclude')),
        tagId: Number.isFinite(tagIdRaw) && tagIdRaw > 0 ? Math.floor(tagIdRaw) : undefined,
        tagName: params.get('tagName')?.trim() || undefined,
        page: Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1,
      },
    };
  }

  if (segments[0] === 'library') {
    return { kind: 'library' };
  }

  if (segments[0] === 'history') {
    return { kind: 'history' };
  }

  if (segments[0] === 'paste') {
    return { kind: 'paste' };
  }

  if (segments[0] === 'gallery') {
    const galleryId = Number.parseInt(segments[1] || '', 10);
    if (!Number.isFinite(galleryId) || galleryId <= 0) {
      return { kind: 'catalog', params: {} };
    }
    if (segments[2]) {
      return {
        kind: 'gallery-read',
        galleryId,
        pageIndex: parsePageSegment(segments[2]),
      };
    }
    return { kind: 'gallery-detail', galleryId };
  }

  if (segments[0] === 'demo') {
    return {
      kind: 'demo',
      pageIndex: parsePageSegment(segments[1]),
    };
  }

  if (segments[0] === 'read') {
    const sourceUrl = params.get('url')?.trim() || '';
    if (!sourceUrl) {
      return { kind: 'catalog', params: {} };
    }
    return {
      kind: 'read',
      sourceUrl,
      pageIndex: parsePageSegment(segments[2]),
    };
  }

  return { kind: 'catalog', params: {} };
}

/**
 * Push or replace a browser history entry only when the target URL actually changed.
 */
export function pushAppRoute(
  targetPath: string,
  state: Record<string, unknown> = {},
  replace = false
): void {
  const current = `${window.location.pathname}${window.location.search}`;
  if (current === targetPath) return;

  if (replace) {
    window.history.replaceState(state, '', targetPath);
  } else {
    window.history.pushState(state, '', targetPath);
  }
}
