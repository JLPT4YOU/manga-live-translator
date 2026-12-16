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

async function checkSingleUrlExists(url: string, referer: string): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const headRes = await fetch(url, {
        method: 'HEAD',
        headers: { ...IMAGE_HEADERS, Referer: referer },
        redirect: 'follow',
        signal: AbortSignal.timeout(7000),
      });

      if (headRes.ok) {
        const ct = headRes.headers.get('content-type') || '';
        return ct.startsWith('image/') || ct === '';
      }

      if (headRes.status === 405 || headRes.status === 403) {
        const getRes = await fetch(url, {
          method: 'GET',
          headers: { ...IMAGE_HEADERS, Referer: referer, Range: 'bytes=0-64' },
          redirect: 'follow',
          signal: AbortSignal.timeout(7000),
        });
        const ct = getRes.headers.get('content-type') || '';
        await getRes.body?.cancel();
        return (getRes.ok || getRes.status === 206) && ct.startsWith('image/');
      }

      if (headRes.status === 404) return false;
    } catch {
      // Retry once on transient network timeout/reset
    }
  }
  return false;
}

const FALLBACK_EXTENSIONS = ['.webp', '.jpg', '.png', '.jpeg'];

async function resolveExistingImageUrl(url: string, referer: string): Promise<string | null> {
  if (await checkSingleUrlExists(url, referer)) return url;

  // Fallback if a gallery mixes extensions (e.g., .webp and .jpg)
  const extMatch = url.match(/^(.*?)(\.(?:webp|jpe?g|png|avif))(\?.*)?$/i);
  if (!extMatch) return null;
  const [, base, currentExt, query = ''] = extMatch;

  for (const altExt of FALLBACK_EXTENSIONS) {
    if (altExt.toLowerCase() === currentExt.toLowerCase()) continue;
    const altUrl = `${base}${altExt}${query}`;
    if (await checkSingleUrlExists(altUrl, referer)) return altUrl;
  }
  return null;
}

async function checkRemoteImageExists(url: string, referer: string): Promise<boolean> {
  return (await resolveExistingImageUrl(url, referer)) !== null;
}

/**
 * Probes sequential image URLs (1.webp, 2.webp, ...) using Exponential + Binary Search
 * (~10-12 HTTP requests total for a 250-page chapter instead of 250+ requests).
 */
export async function probeSequentialImageUrls(
  pattern: SequentialImagePattern,
  referer: string
): Promise<string[]> {
  const start = pattern.startNum;

  const [hasStart, hasSecond] = await Promise.all([
    checkRemoteImageExists(pattern.buildUrl(start), referer),
    checkRemoteImageExists(pattern.buildUrl(start + 1), referer),
  ]);

  if (!hasStart) return [];
  if (!hasSecond) return [pattern.buildUrl(start)];

  const maxTarget = start + MAX_SEQUENTIAL_IMAGES - 1;
  const checkpoints: number[] = [];
  for (let offset = 2; start + offset <= maxTarget; offset *= 2) {
    checkpoints.push(start + offset);
  }
  if (checkpoints[checkpoints.length - 1] !== maxTarget) {
    checkpoints.push(maxTarget);
  }

  const checkpointResults = await Promise.all(
    checkpoints.map(async (num) => ({
      num,
      exists: await checkRemoteImageExists(pattern.buildUrl(num), referer),
    }))
  );

  let low = start + 1;
  let high = maxTarget + 1;
  for (const cp of checkpointResults) {
    if (cp.exists) {
      low = cp.num;
    } else {
      high = cp.num;
      break;
    }
  }

  let left = low;
  let right = high - 1;
  while (left < right) {
    const mid = Math.ceil((left + right) / 2);
    const exists = await checkRemoteImageExists(pattern.buildUrl(mid), referer);
    if (exists) {
      left = mid;
    } else {
      right = mid - 1;
    }
  }

  const results: string[] = [];
  for (let num = start; num <= left; num += 1) {
    results.push(pattern.buildUrl(num));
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
