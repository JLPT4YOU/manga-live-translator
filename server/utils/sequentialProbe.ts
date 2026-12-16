export interface SequentialImagePattern {
  buildUrl: (num: number) => string;
  startNum: number;
}

const IMAGE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
  Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
};

const MAX_SEQUENTIAL_IMAGES = 500;
const PROBE_BATCH_SIZE = 10;

/**
 * Detects if a single image URL ends with a page number (e.g. .../1.webp, .../001.webp, .../page-1.jpg).
 * Restricts startNum <= 5 to avoid misidentifying random timestamp/hash IDs as page numbers.
 */
export function detectNumberedImagePattern(rawUrl: string): SequentialImagePattern | null {
  try {
    const parsed = new URL(rawUrl);
    const match = parsed.pathname.match(/^(.*?)(\d+)(\.(?:webp|jpe?g|png|avif))$/i);
    if (!match) return null;

    const [, prefixPath, numStr, ext] = match;
    const startNum = Number(numStr);
    if (!Number.isFinite(startNum) || startNum < 0 || startNum > 5) return null;

    const padLength = numStr.length > 1 && numStr.startsWith('0') ? numStr.length : 0;

    return {
      startNum,
      buildUrl: (num: number) => {
        const nextUrl = new URL(parsed.toString());
        const formatted = padLength > 0 ? String(num).padStart(padLength, '0') : String(num);
        nextUrl.pathname = `${prefixPath}${formatted}${ext}`;
        return nextUrl.toString();
      },
    };
  } catch {
    return null;
  }
}

/**
 * Detects if an HTML page URL ends with a page number (e.g. .../1, .../01/, .../page-1, ?page=1).
 */
export function detectNumberedHtmlPattern(rawUrl: string): SequentialImagePattern | null {
  try {
    const parsed = new URL(rawUrl);

    for (const key of ['page', 'p']) {
      const val = parsed.searchParams.get(key);
      if (val && /^\d+$/.test(val)) {
        const startNum = Number(val);
        if (startNum >= 0 && startNum <= 3) {
          const padLength = val.length > 1 && val.startsWith('0') ? val.length : 0;
          return {
            startNum,
            buildUrl: (num: number) => {
              const nextUrl = new URL(parsed.toString());
              const formatted = padLength > 0 ? String(num).padStart(padLength, '0') : String(num);
              nextUrl.searchParams.set(key, formatted);
              return nextUrl.toString();
            },
          };
        }
      }
    }

    const pathMatch = parsed.pathname.match(/^(.*?\/(?:page[-_]?)?)(\d+)(\/?)$/i);
    if (!pathMatch) return null;

    const [, prefixPath, numStr, trailingSlash] = pathMatch;
    const startNum = Number(numStr);
    if (!Number.isFinite(startNum) || startNum < 0 || startNum > 3) return null;

    const padLength = numStr.length > 1 && numStr.startsWith('0') ? numStr.length : 0;

    return {
      startNum,
      buildUrl: (num: number) => {
        const nextUrl = new URL(parsed.toString());
        const formatted = padLength > 0 ? String(num).padStart(padLength, '0') : String(num);
        nextUrl.pathname = `${prefixPath}${formatted}${trailingSlash}`;
        return nextUrl.toString();
      },
    };
  } catch {
    return null;
  }
}

async function checkRemoteImageExists(url: string, referer: string): Promise<boolean> {
  try {
    const headRes = await fetch(url, {
      method: 'HEAD',
      headers: { ...IMAGE_HEADERS, Referer: referer },
      redirect: 'follow',
      signal: AbortSignal.timeout(6000),
    });

    if (headRes.ok) {
      const ct = headRes.headers.get('content-type') || '';
      return ct.startsWith('image/') || ct === '';
    }

    // Some CDNs block HEAD (405/403); fallback to lightweight byte-range GET
    if (headRes.status === 405 || headRes.status === 403) {
      const getRes = await fetch(url, {
        method: 'GET',
        headers: { ...IMAGE_HEADERS, Referer: referer, Range: 'bytes=0-64' },
        redirect: 'follow',
        signal: AbortSignal.timeout(6000),
      });
      const ct = getRes.headers.get('content-type') || '';
      await getRes.body?.cancel();
      return (getRes.ok || getRes.status === 206) && ct.startsWith('image/');
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Probes sequential image URLs (1.webp, 2.webp, ...) in small parallel batches until 404.
 */
export async function probeSequentialImageUrls(
  pattern: SequentialImagePattern,
  referer: string
): Promise<string[]> {
  const results: string[] = [];
  let cursor = pattern.startNum;

  while (results.length < MAX_SEQUENTIAL_IMAGES) {
    const batchNums: number[] = [];
    for (let i = 0; i < PROBE_BATCH_SIZE && results.length + i < MAX_SEQUENTIAL_IMAGES; i += 1) {
      batchNums.push(cursor + i);
    }

    const checks = await Promise.all(
      batchNums.map(async (num) => {
        const url = pattern.buildUrl(num);
        const exists = await checkRemoteImageExists(url, referer);
        return { url, exists };
      })
    );

    let hitEnd = false;
    for (const item of checks) {
      if (!item.exists) {
        hitEnd = true;
        break;
      }
      results.push(item.url);
    }

    if (hitEnd) break;
    cursor += PROBE_BATCH_SIZE;
  }

  return results;
}

export async function probeSequentialHtmlPages(
  pattern: SequentialImagePattern,
  firstImageUrl: string,
  referer: string,
  extractSingleImage: (html: string, pageUrl: string) => string | null
): Promise<string[]> {
  const MAX_HTML_PAGES = 250;
  const BATCH = 8;
  const collected = [firstImageUrl];
  const seen = new Set<string>([firstImageUrl]);
  let cursor = pattern.startNum + 1;

  while (collected.length < MAX_HTML_PAGES) {
    const batchNums: number[] = [];
    for (let i = 0; i < BATCH && collected.length + i < MAX_HTML_PAGES; i += 1) {
      batchNums.push(cursor + i);
    }

    const batchResults = await Promise.all(
      batchNums.map(async (num) => {
        const pageUrl = pattern.buildUrl(num);
        try {
          const res = await fetch(pageUrl, {
            headers: {
              'User-Agent': IMAGE_HEADERS['User-Agent'],
              Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
              Referer: referer,
            },
            redirect: 'follow',
            signal: AbortSignal.timeout(8000),
          });
          if (!res.ok) return null;
          const html = await res.text();
          return extractSingleImage(html, pageUrl);
        } catch {
          return null;
        }
      })
    );

    let hitEnd = false;
    for (const imgUrl of batchResults) {
      if (!imgUrl || seen.has(imgUrl)) {
        hitEnd = true;
        break;
      }
      seen.add(imgUrl);
      collected.push(imgUrl);
    }
    if (hitEnd) break;
    cursor += BATCH;
  }

  return collected;
}
