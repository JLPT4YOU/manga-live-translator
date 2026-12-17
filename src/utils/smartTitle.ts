/**
 * Generates clean, human-readable manga + chapter titles primarily from
 * the source URL slug, falling back to cleaned webpage titles when the URL
 * only contains opaque IDs (such as MangaDex UUIDs).
 */

const GENERIC_PATH_SEGMENTS = new Set([
  'truyen-tranh',
  'truyen',
  'manga',
  'manhwa',
  'manhua',
  'comic',
  'comics',
  'webtoon',
  'webtoons',
  'read',
  'doc-truyen',
  'series',
  'title',
  'book',
  'books',
  'viewer',
  'reader',
  'view',
  'chapter',
  'chap',
  'ch',
  'chuong',
  'tap',
  'ep',
  'episode',
  'cdn',
  'images',
  'image',
  'img',
  'uploads',
  'upload',
  'content',
  'wp-content',
  'storage',
  'media',
  'files',
  'data',
  'static',
  'assets',
  'v1',
  'v2',
  'en',
  'vi',
  'jp',
  'kr',
  'cn',
  'raw',
]);

const GENERIC_PAGE_IMAGE_RE =
  /^(?:page[-_]?|p[-_]?|img[-_]?|image[-_]?)?\d+(?:[-_]\d+)?\.(?:webp|jpe?g|png|avif|gif)$/i;
const UUID_OR_HASH_RE =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{16,})$/i;
const CHAPTER_TOKEN_RE =
  /^(?:chapter|chap|ch|chuong|chương|tap|tập|ep|episode)[-_.\s]*(\d+(?:[.-]\d+)?[a-z]?)$/i;
const INLINE_CHAPTER_RE =
  /^(.*?)[-_.\s]+(chapter|chap|ch|chuong|chương|tap|tập|ep|episode)[-_.\s]*(\d+(?:[.-]\d+)?[a-z]?)$/i;
const VOLUME_TOKEN_RE = /^(?:vol|volume|tập)[-_.\s]*\d+$/i;
const NUMERIC_ONLY_RE = /^\d+(?:\.\d+)?$/;

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function toTitleCaseSlug(slug: string): string {
  const cleaned = slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .map((word) => {
      if (!word) return '';
      if (/^\d+$/.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function formatChapterLabel(keyword: string, rawNum: string): string {
  const num = rawNum.replace(/-(?=\d)/g, '.');
  const lower = keyword.toLowerCase();
  if (lower.startsWith('chuong') || lower.startsWith('chương')) {
    return `Chương ${num}`;
  }
  if (lower.startsWith('tap') || lower.startsWith('tập')) {
    return `Tập ${num}`;
  }
  if (lower === 'ep' || lower === 'episode') {
    return `Ep. ${num}`;
  }
  return `Chapter ${num}`;
}

export function extractTitleFromUrl(sourceUrl: string): string | null {
  const firstLine = (sourceUrl || '').split(/\r?\n/).map((l) => l.trim()).find(Boolean);
  if (!firstLine) return null;

  let parsed: URL;
  try {
    parsed = new URL(firstLine);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const rawSegments = parsed.pathname.split('/').filter(Boolean).map(safeDecode);
  const meaningful: string[] = [];

  for (let i = 0; i < rawSegments.length; i++) {
    let seg = rawSegments[i].trim();
    if (!seg) continue;

    const isLast = i === rawSegments.length - 1;
    if (isLast && (GENERIC_PAGE_IMAGE_RE.test(seg) || /^index\.html?$/i.test(seg))) {
      continue;
    }

    seg = seg.replace(/\.(?:html?|php|aspx?|webp|jpe?g|png|avif|gif)$/i, '').trim();
    if (!seg || UUID_OR_HASH_RE.test(seg)) continue;
    if (GENERIC_PATH_SEGMENTS.has(seg.toLowerCase())) continue;

    meaningful.push(seg);
  }

  if (meaningful.length === 0) return null;

  let storySlug = '';
  let chapterLabel = '';

  // Scan from the end to locate chapter token (skipping trailing numeric site IDs if a chapter exists before them)
  let chapterIdx = -1;
  for (let i = meaningful.length - 1; i >= 0; i--) {
    const seg = meaningful[i];
    if (CHAPTER_TOKEN_RE.test(seg) || INLINE_CHAPTER_RE.test(seg)) {
      chapterIdx = i;
      break;
    }
  }

  if (chapterIdx !== -1) {
    const seg = meaningful[chapterIdx];
    const tokenMatch = seg.match(CHAPTER_TOKEN_RE);
    if (tokenMatch) {
      const keyword = seg.replace(tokenMatch[1], '').replace(/[-_.\s]+$/, '');
      chapterLabel = formatChapterLabel(keyword, tokenMatch[1]);
      for (let j = chapterIdx - 1; j >= 0; j--) {
        if (!VOLUME_TOKEN_RE.test(meaningful[j]) && !NUMERIC_ONLY_RE.test(meaningful[j])) {
          storySlug = meaningful[j];
          break;
        }
      }
    } else {
      const inlineMatch = seg.match(INLINE_CHAPTER_RE);
      if (inlineMatch) {
        storySlug = inlineMatch[1];
        chapterLabel = formatChapterLabel(inlineMatch[2], inlineMatch[3]);
      }
    }
  } else if (
    meaningful.length >= 2 &&
    NUMERIC_ONLY_RE.test(meaningful[meaningful.length - 1])
  ) {
    chapterLabel = `Chapter ${meaningful[meaningful.length - 1]}`;
    for (let j = meaningful.length - 2; j >= 0; j--) {
      if (!VOLUME_TOKEN_RE.test(meaningful[j]) && !NUMERIC_ONLY_RE.test(meaningful[j])) {
        storySlug = meaningful[j];
        break;
      }
    }
  } else {
    const nonNumeric = meaningful.filter(
      (s) => !NUMERIC_ONLY_RE.test(s) && !VOLUME_TOKEN_RE.test(s)
    );
    storySlug = nonNumeric[nonNumeric.length - 1] || '';
  }

  // Fallback check on query string for chapter number if storySlug exists without chapter
  if (storySlug && !chapterLabel) {
    const qChap =
      parsed.searchParams.get('chapter') ||
      parsed.searchParams.get('chap') ||
      parsed.searchParams.get('ch');
    if (qChap && /^\d+(?:\.\d+)?$/.test(qChap.trim())) {
      chapterLabel = `Chapter ${qChap.trim()}`;
    }
  }

  const storyTitle = toTitleCaseSlug(storySlug);
  if (!storyTitle) return null;

  const combined = chapterLabel ? `${storyTitle} — ${chapterLabel}` : storyTitle;
  return combined.slice(0, 90);
}

export function formatSmartChapterTitle(rawTitle: string, sourceUrl: string): string {
  if (sourceUrl?.startsWith('demo://')) {
    return rawTitle || 'Bản Demo Tương Tác';
  }

  const urlTitle = extractTitleFromUrl(sourceUrl);
  if (urlTitle && urlTitle.length >= 2) {
    return urlTitle;
  }

  let cleaned = (rawTitle || '')
    .replace(/\s+/g, ' ')
    .replace(/\b(?:đọc truyện|truyện tranh|read online|free|raw|vietsub|full|hd|mới nhất)\b/gi, '')
    .replace(/\s*[|–—-]\s*(?:nettruyen|truyenqq|mangadex|blogtruyen|cmanga|manhwatop|toonily|bato|mangakakalot|chapmanganato|webtoon)[^|–—-]*$/i, '')
    .replace(/\s*[|–—-]\s*[^|–—-]*\.(?:com|net|org|vn|io|me|cc|xyz)\b.*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  cleaned = cleaned.replace(/^[\s|–—-]+|[\s|–—-]+$/g, '').trim();

  if (cleaned.length >= 4) {
    return cleaned.slice(0, 90);
  }

  try {
    const u = new URL(sourceUrl);
    return `Chương truyện (${u.hostname})`;
  } catch {
    return 'Chương truyện đã lưu';
  }
}

export function toSafeFileName(title: string): string {
  return (
    title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9\s-_]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase()
      .slice(0, 64) || 'mangaflow-chapter'
  );
}
