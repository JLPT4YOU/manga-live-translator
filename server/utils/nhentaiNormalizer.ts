import type {
  CatalogListResponse,
  GalleryDetail,
  GalleryLanguage,
  GalleryPageAsset,
  GallerySummary,
  GalleryTag,
  GalleryTagType,
} from '../../src/types/nhentai.types.ts';

type RawRecord = Record<string, unknown>;

const EXT_MAP: Record<string, string> = {
  j: 'jpg',
  p: 'png',
  w: 'webp',
  g: 'gif',
  a: 'avif',
};

const KNOWN_TAG_TYPES = new Set<GalleryTagType>([
  'artist',
  'group',
  'parody',
  'character',
  'tag',
  'language',
  'category',
]);

// Permanent nhentai tag IDs for language detection when v2 search returns tag_ids only
const LANGUAGE_TAG_ID_MAP = new Map<number, GalleryLanguage>([
  [12227, 'english'],
  [29963, 'chinese'],
  [6346, 'japanese'],
]);

function asStr(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function asNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function resolveCdnUrl(prefix: 'i' | 't', hostIdx: number, rawPath: string): string {
  const cleaned = rawPath.trim();
  if (!cleaned) return '';
  if (cleaned.startsWith('https://') || cleaned.startsWith('http://')) {
    return cleaned;
  }
  const normalizedPath = cleaned.replace(/^\/+/, '');
  return `https://${prefix}${hostIdx}.nhentai.net/${normalizedPath}`;
}

function extractPathValue(node: unknown): { path: string; width?: number; height?: number } {
  if (typeof node === 'string') {
    return { path: node.trim() };
  }
  if (node && typeof node === 'object') {
    const obj = node as RawRecord;
    return {
      path: asStr(obj.path) || asStr(obj.url),
      width: asNum(obj.width) || asNum(obj.w) || undefined,
      height: asNum(obj.height) || asNum(obj.h) || undefined,
    };
  }
  return { path: '' };
}

function parseTitles(raw: RawRecord, id: number) {
  const titleObj = raw.title && typeof raw.title === 'object' ? (raw.title as RawRecord) : null;
  const englishTitle = asStr(titleObj?.english) || asStr(raw.english_title);
  const japaneseTitle = asStr(titleObj?.japanese) || asStr(raw.japanese_title);
  const prettyTitle =
    asStr(titleObj?.pretty) ||
    asStr(raw.pretty) ||
    (typeof raw.title === 'string' ? raw.title.trim() : '');

  const title = prettyTitle || englishTitle || japaneseTitle || `Truyện #${id}`;
  return { title, englishTitle, japaneseTitle, prettyTitle };
}

function parseTags(raw: RawRecord): { tags: GalleryTag[]; tagIds: number[] } {
  const rawTags = Array.isArray(raw.tags) ? raw.tags : [];
  const tags: GalleryTag[] = [];
  for (const item of rawTags) {
    if (!item || typeof item !== 'object') continue;
    const t = item as RawRecord;
    const id = asNum(t.id);
    const name = asStr(t.name);
    const rawType = asStr(t.type) as GalleryTagType;
    if (!id || !name) continue;
    tags.push({
      id,
      type: KNOWN_TAG_TYPES.has(rawType) ? rawType : 'tag',
      name,
      count: asNum(t.count) || undefined,
    });
  }

  const rawTagIds = Array.isArray(raw.tag_ids) ? raw.tag_ids : [];
  const tagIds =
    rawTagIds.length > 0
      ? rawTagIds.map((v) => asNum(v)).filter((n) => n > 0)
      : tags.map((t) => t.id);

  return { tags, tagIds };
}

function inferLanguage(
  tags: GalleryTag[],
  tagIds: number[],
  englishTitle: string,
  japaneseTitle: string
): GalleryLanguage {
  const langTags = tags
    .filter((t) => t.type === 'language' && t.name.toLowerCase() !== 'translated')
    .map((t) => t.name.toLowerCase());

  if (langTags.includes('english')) return 'english';
  if (langTags.includes('chinese')) return 'chinese';
  if (langTags.includes('japanese')) return 'japanese';

  for (const tid of tagIds) {
    const mapped = LANGUAGE_TAG_ID_MAP.get(tid);
    if (mapped) return mapped;
  }

  const combined = `${englishTitle} ${japaneseTitle}`;
  if (/\[english\]|\(english\)|\[eng\]/i.test(combined)) return 'english';
  if (/\[chinese\]|\(chinese\)|\[中文\]|\[中国翻訳\]|\[漢化\]/i.test(combined)) return 'chinese';
  if (japaneseTitle || /\[japanese\]/i.test(combined)) return 'japanese';
  return 'unknown';
}

function inferArtists(tags: GalleryTag[], englishTitle: string, japaneseTitle: string): string[] {
  const fromTags = tags.filter((t) => t.type === 'artist').map((t) => t.name);
  if (fromTags.length > 0) return fromTags;

  const source = englishTitle || japaneseTitle;
  const match = source.match(/^\[([^\[\]]{2,48})\]/);
  if (!match) return [];
  const candidate = match[1].trim();
  const parenInner = candidate.match(/\(([^)]+)\)\s*$/);
  return [parenInner ? parenInner[1].trim() : candidate];
}

function resolveCover(raw: RawRecord, mediaId: string, hostIdx: number) {
  const v2Cover = extractPathValue(raw.cover);
  if (v2Cover.path) {
    return {
      coverUrl: resolveCdnUrl('t', hostIdx, v2Cover.path),
      coverWidth: v2Cover.width,
      coverHeight: v2Cover.height,
    };
  }

  const v2Thumb = extractPathValue(raw.thumbnail);
  if (v2Thumb.path) {
    return {
      coverUrl: resolveCdnUrl('t', hostIdx, v2Thumb.path),
      coverWidth: v2Thumb.width,
      coverHeight: v2Thumb.height,
    };
  }

  const imagesObj = raw.images && typeof raw.images === 'object' ? (raw.images as RawRecord) : null;
  const v1Thumb = (imagesObj?.thumbnail || imagesObj?.cover) as RawRecord | undefined;
  if (v1Thumb && mediaId) {
    const ext = EXT_MAP[asStr(v1Thumb.t)] || 'jpg';
    const fileName = imagesObj?.thumbnail ? `thumb.${ext}` : `cover.${ext}`;
    return {
      coverUrl: `https://t${hostIdx}.nhentai.net/galleries/${mediaId}/${fileName}`,
      coverWidth: asNum(v1Thumb.w) || undefined,
      coverHeight: asNum(v1Thumb.h) || undefined,
    };
  }

  return { coverUrl: '', coverWidth: undefined, coverHeight: undefined };
}

function deriveThumbFromImagePath(imagePath: string): string {
  const clean = imagePath.replace(/^\/+/, '');
  const match = clean.match(/^(.*\/)(\d+)\.([a-z0-9]+)$/i);
  if (!match) return clean;
  return `${match[1]}${match[2]}t.${match[3]}`;
}

export function normalizeGallerySummary(rawInput: unknown): GallerySummary {
  const raw = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as RawRecord;
  const id = asNum(raw.id);
  const mediaId = String(raw.media_id ?? raw.mediaId ?? '');
  const hostIdx = (Math.abs(id) % 4) + 1;
  const { title, englishTitle, japaneseTitle, prettyTitle } = parseTitles(raw, id);
  const { tags, tagIds } = parseTags(raw);
  const cover = resolveCover(raw, mediaId, hostIdx);

  return {
    id,
    mediaId,
    title,
    englishTitle,
    japaneseTitle,
    prettyTitle,
    coverUrl: cover.coverUrl,
    coverWidth: cover.coverWidth,
    coverHeight: cover.coverHeight,
    numPages: asNum(raw.num_pages ?? raw.numPages),
    numFavorites: raw.num_favorites !== undefined ? asNum(raw.num_favorites) : undefined,
    uploadDate: raw.upload_date !== undefined ? asNum(raw.upload_date) : undefined,
    language: inferLanguage(tags, tagIds, englishTitle, japaneseTitle),
    artists: inferArtists(tags, englishTitle, japaneseTitle),
    tags,
    tagIds,
  };
}

export function normalizeGalleryDetail(rawInput: unknown): GalleryDetail {
  const raw = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as RawRecord;
  const summary = normalizeGallerySummary(raw);
  const hostIdx = (Math.abs(summary.id) % 4) + 1;
  const pages: GalleryPageAsset[] = [];

  if (Array.isArray(raw.pages)) {
    raw.pages.forEach((p, idx) => {
      if (!p || typeof p !== 'object') return;
      const pageObj = p as RawRecord;
      const pagePath = asStr(pageObj.path) || asStr(pageObj.url);
      if (!pagePath) return;
      const thumbInfo = extractPathValue(pageObj.thumbnail);
      const thumbPath = thumbInfo.path || deriveThumbFromImagePath(pagePath);
      pages.push({
        pageNumber: asNum(pageObj.number, idx + 1),
        imageUrl: resolveCdnUrl('i', hostIdx, pagePath),
        thumbnailUrl: resolveCdnUrl('t', hostIdx, thumbPath),
        width: asNum(pageObj.width) || undefined,
        height: asNum(pageObj.height) || undefined,
      });
    });
  } else {
    const imagesObj = raw.images && typeof raw.images === 'object' ? (raw.images as RawRecord) : null;
    const v1Pages = Array.isArray(imagesObj?.pages) ? imagesObj.pages : [];
    v1Pages.forEach((p, idx) => {
      if (!p || typeof p !== 'object' || !summary.mediaId) return;
      const pageObj = p as RawRecord;
      const ext = EXT_MAP[asStr(pageObj.t)] || 'jpg';
      const pageNumber = idx + 1;
      pages.push({
        pageNumber,
        imageUrl: `https://i${hostIdx}.nhentai.net/galleries/${summary.mediaId}/${pageNumber}.${ext}`,
        thumbnailUrl: `https://t${hostIdx}.nhentai.net/galleries/${summary.mediaId}/${pageNumber}t.${ext}`,
        width: asNum(pageObj.w) || undefined,
        height: asNum(pageObj.h) || undefined,
      });
    });
  }

  return {
    ...summary,
    numPages: summary.numPages || pages.length,
    scanlator: asStr(raw.scanlator) || undefined,
    pages,
  };
}

export function normalizeCatalogList(rawInput: unknown, fallbackPage: number): CatalogListResponse {
  const raw = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as RawRecord;
  const rawItems = Array.isArray(raw.result)
    ? raw.result
    : Array.isArray(raw.items)
      ? raw.items
      : [];

  return {
    items: rawItems.map((item) => normalizeGallerySummary(item)),
    numPages: Math.max(1, asNum(raw.num_pages ?? raw.numPages, 1)),
    currentPage: Math.max(1, asNum(raw.page ?? raw.currentPage, fallbackPage)),
    perPage: Math.max(1, asNum(raw.per_page ?? raw.perPage, rawItems.length || 25)),
    total: raw.total !== undefined ? asNum(raw.total) : undefined,
  };
}
