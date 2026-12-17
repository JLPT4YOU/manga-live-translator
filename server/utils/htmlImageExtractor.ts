import * as cheerio from 'cheerio';
import { validatePublicHttpUrl } from './urlSecurity.ts';
import { fetchMangaDexChapter } from './mangadexExtractor.ts';
import { fetchGalleryDetailWithRelated } from './nhentaiClient.ts';
import {
  detectNumberedHtmlPattern,
  detectNumberedImagePattern,
  probeSequentialHtmlPages,
  probeSequentialImageUrls,
} from './sequentialProbe.ts';

export interface ExtractOptions {
  webpOnly?: boolean;
}

export interface ExtractedChapterResult {
  title: string;
  sourceUrl: string;
  referer: string;
  pages: string[];
  strategy:
    | 'mangadex'
    | 'nhentai-v2'
    | 'direct-image'
    | 'html-dom'
    | 'script-json'
    | 'sequential-image'
    | 'sequential-html';
  filteredWebpCount?: number;
}

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7,ja;q=0.6',
};

const IGNORED_IMAGE_PATTERNS =
  /(?:logo|favicon|avatar|banner|icon|emoji|ads|adserver|doubleclick|analytics|pixel|spinner|loading|placeholder|badge|button|footer|header-bg|sponsor|promo|popup|donate|discord|telegram|shopee|lazada|casino|bet88|thumb|cover-small|\.svg(?:\?|$)|\.gif(?:\?|$))/i;

const DIRECT_IMAGE_EXT = /\.(?:jpe?g|png|webp|avif)(?:\?.*)?$/i;
const WEBP_PATTERN = /\.webp(?:\?.*)?$|[?&](?:format|f)=webp/i;

const READER_CONTAINER_SELECTORS = [
  '.reading-content img',
  '.page-chapter img',
  '#chapter_content img',
  '.chapter-content img',
  '.container-chapter-reader img',
  '#vungdoc img',
  '.viewer-cnt img',
  '.comic-contain img',
  '#readerarea img',
  '.chapter_content img',
  'article img',
  'main img',
];

const AD_CONTAINER_SELECTOR =
  'aside, header, footer, nav, .ads, .ad, .ad-box, .advertisement, .banner, .sidebar, .related, .comments, #comments, .recommend';

export async function extractMangaPagesFromInput(
  rawInput: string,
  options: ExtractOptions = {}
): Promise<ExtractedChapterResult> {
  const webpOnly = options.webpOnly !== false;
  const lines = rawInput
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error('Vui lòng dán đường dẫn chương truyện hoặc link ảnh.');
  }

  // Case 0: Direct nhentai gallery code (#177013 or 177013) or nhentai.net/g/:id URL
  const nhCodeMatch =
    lines.length === 1
      ? lines[0].match(/^#?(\d{1,7})$/) ||
        lines[0].match(/nhentai\.net\/g\/(\d+)/i)
      : null;
  if (nhCodeMatch) {
    const galleryId = Number(nhCodeMatch[1]);
    const { gallery } = await fetchGalleryDetailWithRelated(galleryId);
    return {
      title: gallery.title,
      sourceUrl: `https://nhentai.net/g/${gallery.id}`,
      referer: 'https://nhentai.net/',
      pages: gallery.pages.map((p) => p.imageUrl),
      strategy: 'nhentai-v2',
    };
  }

  // Case 1: Direct image URL(s) pasted by user
  if (lines.length > 1 || DIRECT_IMAGE_EXT.test(lines[0])) {
    const validPages = lines.map((line) => validatePublicHttpUrl(line).toString());
    const firstOrigin = new URL(validPages[0]).origin;

    // Single numbered image URL (e.g. .../1.webp): auto-probe 2.webp, 3.webp... until 404
    if (validPages.length === 1) {
      const seqPattern = detectNumberedImagePattern(validPages[0]);
      if (seqPattern) {
        const probedPages = await probeSequentialImageUrls(seqPattern, firstOrigin + '/');
        if (probedPages.length > 1) {
          return {
            title: `Chương tự dò tuần tự (${probedPages.length} trang từ ${new URL(validPages[0]).hostname})`,
            sourceUrl: validPages[0],
            referer: firstOrigin + '/',
            pages: probedPages,
            strategy: 'sequential-image',
            filteredWebpCount: probedPages.filter((u) => WEBP_PATTERN.test(u)).length,
          };
        }
      }
    }

    return {
      title: `Chương từ ${new URL(validPages[0]).hostname} (${validPages.length} trang)`,
      sourceUrl: validPages[0],
      referer: firstOrigin,
      pages: validPages,
      strategy: 'direct-image',
    };
  }

  const targetUrl = validatePublicHttpUrl(lines[0]);

  // Case 2: MangaDex chapter URL
  const mangadexMatch = targetUrl.pathname.match(/\/chapter\/([0-9a-f-]{36})/i);
  if (targetUrl.hostname.includes('mangadex.org') && mangadexMatch) {
    return fetchMangaDexChapter(mangadexMatch[1], targetUrl.toString());
  }

  // Case 3: Generic HTML + embedded reader script scraping
  const response = await fetch(targetUrl.toString(), {
    headers: {
      ...BROWSER_HEADERS,
      Referer: targetUrl.origin + '/',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.startsWith('image/')) {
    return {
      title: `Trang truyện (${targetUrl.hostname})`,
      sourceUrl: targetUrl.toString(),
      referer: targetUrl.origin + '/',
      pages: [targetUrl.toString()],
      strategy: 'direct-image',
    };
  }

  const html = await response.text();

  if (
    (response.status === 403 || response.status === 503) &&
    (html.includes('cf-turnstile') ||
      html.includes('Just a moment...') ||
      html.includes('challenge-platform'))
  ) {
    throw new Error(
      `Trang ${targetUrl.hostname} đang bật lớp chặn chống bot / CAPTCHA (Cloudflare). Bạn hãy dán link từ nguồn không khoá CAPTCHA hoặc dán trực tiếp danh sách link ảnh .webp.`
    );
  }

  if (!response.ok) {
    throw new Error(`Không thể tải trang truyện (HTTP ${response.status} từ ${targetUrl.hostname}).`);
  }

  const $ = cheerio.load(html);
  const pageTitle =
    $('h1').first().text().trim() ||
    $('title').first().text().trim() ||
    `Chương truyện (${targetUrl.hostname})`;

  // Strip obvious ad/comment/sidebar containers before scanning DOM
  $(AD_CONTAINER_SELECTOR).remove();

  const domImages = extractImagesFromDom($, targetUrl.toString());
  const scriptImages = extractImagesFromScripts($, targetUrl.toString());
  const rawMerged = Array.from(new Set([...domImages, ...scriptImages]));

  const cleanPages = filterChapterImages(rawMerged, webpOnly);

  if (cleanPages.length === 0) {
    throw new Error(
      webpOnly
        ? 'Không tìm thấy ảnh .webp của chương truyện trên trang này. Thử tắt chế độ "Chỉ lấy ảnh .webp" hoặc dán trực tiếp danh sách link ảnh.'
        : 'Không tìm thấy ảnh trang truyện trên đường dẫn này. Thử dán trực tiếp link ảnh (.webp/.jpg/.png) hoặc link chương MangaDex.'
    );
  }

  // Case 4: Single-page HTML reader (e.g. .../1 or ?page=1 returning only 1 image) -> probe /2, /3...
  if (cleanPages.length === 1) {
    const htmlPattern = detectNumberedHtmlPattern(targetUrl.toString());
    if (htmlPattern) {
      const seqHtmlPages = await probeSequentialHtmlPages(
        htmlPattern,
        cleanPages[0],
        targetUrl.origin + '/',
        (nextHtml, nextUrl) => {
          const nextDom = cheerio.load(nextHtml);
          nextDom(AD_CONTAINER_SELECTOR).remove();
          const candidates = filterChapterImages(
            Array.from(
              new Set([
                ...extractImagesFromDom(nextDom, nextUrl),
                ...extractImagesFromScripts(nextDom, nextUrl),
              ])
            ),
            webpOnly
          );
          return candidates[0] || null;
        }
      );
      if (seqHtmlPages.length > 1) {
        return {
          title: `${pageTitle} (${seqHtmlPages.length} trang tự dò)`,
          sourceUrl: targetUrl.toString(),
          referer: targetUrl.origin + '/',
          pages: seqHtmlPages,
          strategy: 'sequential-html',
          filteredWebpCount: seqHtmlPages.filter((u) => WEBP_PATTERN.test(u)).length,
        };
      }
    }
  }

  return {
    title: pageTitle,
    sourceUrl: targetUrl.toString(),
    referer: targetUrl.origin + '/',
    pages: cleanPages,
    strategy: domImages.length >= 2 ? 'html-dom' : 'script-json',
    filteredWebpCount: cleanPages.filter((u) => WEBP_PATTERN.test(u)).length,
  };
}

function filterChapterImages(urls: string[], webpOnly: boolean): string[] {
  if (urls.length === 0) return [];

  const webpUrls = urls.filter((u) => WEBP_PATTERN.test(u));
  // When webpOnly is enabled and the page has .webp images, drop all non-.webp ads/thumbnails
  const pool = webpOnly && webpUrls.length > 0 ? webpUrls : urls;

  if (pool.length <= 2) return pool;

  // Group by origin + parent folder to isolate the chapter's CDN sequence from stray ad domains
  const groupCounts = new Map<string, string[]>();
  for (const urlStr of pool) {
    try {
      const parsed = new URL(urlStr);
      const lastSlash = parsed.pathname.lastIndexOf('/');
      const dirKey = `${parsed.origin}${lastSlash > 0 ? parsed.pathname.slice(0, lastSlash) : ''}`;
      const list = groupCounts.get(dirKey) || [];
      list.push(urlStr);
      groupCounts.set(dirKey, list);
    } catch {
      // ignore invalid URL
    }
  }

  let dominantGroup: string[] = [];
  for (const group of groupCounts.values()) {
    if (group.length > dominantGroup.length) {
      dominantGroup = group;
    }
  }

  if (dominantGroup.length >= 3 && dominantGroup.length >= pool.length * 0.45) {
    return dominantGroup;
  }

  return pool;
}

function resolveCandidateUrl(rawSrc: string | undefined, baseUrl: string): string | null {
  if (!rawSrc) return null;
  const cleaned = rawSrc.trim().split(/\s+/)[0];
  if (!cleaned || cleaned.startsWith('data:')) return null;
  try {
    const resolved = new URL(cleaned, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
    if (IGNORED_IMAGE_PATTERNS.test(resolved.toString())) return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

function extractImagesFromDom($: cheerio.CheerioAPI, baseUrl: string): string[] {
  const collectFromSelector = (selector: string): string[] => {
    const urls: string[] = [];
    $(selector).each((_, el) => {
      const node = $(el);
      const widthAttr = Number(node.attr('width') || 0);
      const heightAttr = Number(node.attr('height') || 0);
      if ((widthAttr > 0 && widthAttr < 180) || (heightAttr > 0 && heightAttr < 180)) {
        return;
      }

      const rawCandidate =
        node.attr('data-src') ||
        node.attr('data-original') ||
        node.attr('data-lazy-src') ||
        node.attr('data-cfsrc') ||
        node.attr('data-url') ||
        node.attr('srcset')?.split(',')[0]?.trim().split(' ')[0] ||
        node.attr('src');

      const resolved = resolveCandidateUrl(rawCandidate, baseUrl);
      if (resolved) urls.push(resolved);
    });
    return Array.from(new Set(urls));
  };

  for (const selector of READER_CONTAINER_SELECTORS) {
    const found = collectFromSelector(selector);
    if (found.length >= 3) return found;
  }

  return collectFromSelector('img');
}

function extractImagesFromScripts($: cheerio.CheerioAPI, baseUrl: string): string[] {
  const found: string[] = [];
  const urlRegex = /https?:\/\/[^"'\s\\<>]+?\.(?:jpe?g|png|webp|avif)(?:\?[^"'\s\\<>]*)?/gi;

  $('script').each((_, el) => {
    const content = $(el).html() || '';
    if (!content) return;
    const unescaped = content.replace(/\\\//g, '/');
    const matches = unescaped.match(urlRegex);
    if (!matches || matches.length < 2) return;
    for (const m of matches) {
      const resolved = resolveCandidateUrl(m, baseUrl);
      if (resolved) found.push(resolved);
    }
  });

  return Array.from(new Set(found));
}
