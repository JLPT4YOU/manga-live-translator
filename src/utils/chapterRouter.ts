import type { ChapterMeta } from '../types/manga.types.ts';

export type ParsedRoute =
  | { kind: 'home' }
  | { kind: 'demo'; pageIndex: number }
  | { kind: 'read'; sourceUrl: string; pageIndex: number };

const DEMO_SOURCE_URL = 'demo://midnight-gate-ch1';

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
  meta: Pick<ChapterMeta, 'title' | 'sourceUrl' | 'isDemo'>,
  pageIndex = 0
): string {
  const pageNum = Math.max(1, Math.floor(pageIndex) + 1);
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
  if (segments.length === 0) {
    return { kind: 'home' };
  }

  if (segments[0] === 'demo') {
    return {
      kind: 'demo',
      pageIndex: parsePageSegment(segments[1]),
    };
  }

  if (segments[0] === 'read') {
    const params = new URLSearchParams(loc.search);
    const sourceUrl = params.get('url')?.trim() || '';
    if (!sourceUrl) {
      return { kind: 'home' };
    }
    return {
      kind: 'read',
      sourceUrl,
      pageIndex: parsePageSegment(segments[2]),
    };
  }

  return { kind: 'home' };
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
