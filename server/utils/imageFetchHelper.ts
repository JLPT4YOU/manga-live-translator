import { validatePublicHttpUrl } from './urlSecurity.ts';

export const IMAGE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
  Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
};

const NHENTAI_CDN_RE = /^https:\/\/([it])([1-9]?)\.nhentai\.net(\/.*)$/i;
const RETRYABLE_STATUSES = new Set([403, 404, 408, 425, 429, 500, 502, 503, 504, 520, 521, 522, 523, 524]);

export function resolveImageRequestParams(rawUrl: string, rawReferer?: string) {
  const target = validatePublicHttpUrl(rawUrl);
  let refererHeader = target.origin + '/';
  if (rawReferer) {
    try {
      refererHeader = validatePublicHttpUrl(rawReferer).toString();
    } catch {
      // fallback to target origin
    }
  }
  const url = target.toString();
  return {
    url,
    refererHeader,
    cacheKey: `${url}|${refererHeader}`,
  };
}

/**
 * Builds an ordered list of candidate URLs when fetching an image.
 * For nhentai CDN URLs (i1..i4 / t1..t4), appends fallback CDN nodes so a single
 * stalled or rate-limited edge server does not break page rendering.
 */
export function buildCandidateImageUrls(primaryUrl: string): string[] {
  const candidates = [primaryUrl];
  const nhMatch = primaryUrl.match(NHENTAI_CDN_RE);
  if (!nhMatch) return candidates;

  const prefix = nhMatch[1].toLowerCase();
  const currentIdx = nhMatch[2];
  const pathSuffix = nhMatch[3];
  const alternateHosts = ['', '1', '2', '3', '4']
    .filter((idx) => idx !== currentIdx)
    .slice(0, 3);

  for (const hostIdx of alternateHosts) {
    candidates.push(`https://${prefix}${hostIdx}.nhentai.net${pathSuffix}`);
  }
  return candidates;
}

export function isValidImageContentType(contentTypeHeader: string | null): boolean {
  if (!contentTypeHeader) return true;
  const normalized = contentTypeHeader.split(';')[0].trim().toLowerCase();
  if (!normalized) return true;
  return normalized.startsWith('image/') || normalized === 'application/octet-stream';
}

export async function fetchUpstreamImageWithFallback(
  primaryUrl: string,
  refererHeader: string,
  externalSignal?: AbortSignal
): Promise<{ response: Response; contentType: string }> {
  const candidates = buildCandidateImageUrls(primaryUrl);
  const attempts = candidates.length > 1 ? candidates : [primaryUrl, primaryUrl];
  let lastError: Error = new Error('Không tải được ảnh gốc.');

  for (let i = 0; i < attempts.length; i += 1) {
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const candidateUrl = attempts[i];
    const timeoutSignal = AbortSignal.timeout(15000);
    const signal = externalSignal
      ? AbortSignal.any([externalSignal, timeoutSignal])
      : timeoutSignal;

    try {
      const upstream = await fetch(candidateUrl, {
        headers: {
          ...IMAGE_HEADERS,
          Referer: refererHeader,
        },
        redirect: 'follow',
        signal,
      });

      if (!upstream.ok) {
        await upstream.body?.cancel().catch(() => {});
        lastError = new Error(`Không tải được ảnh gốc (HTTP ${upstream.status}).`);
        if (RETRYABLE_STATUSES.has(upstream.status) && i < attempts.length - 1) {
          continue;
        }
        throw lastError;
      }

      const contentTypeHeader = upstream.headers.get('content-type');
      if (!isValidImageContentType(contentTypeHeader)) {
        await upstream.body?.cancel().catch(() => {});
        lastError = new Error(`Nguồn trả về định dạng không phải ảnh (${contentTypeHeader}).`);
        if (i < attempts.length - 1) {
          continue;
        }
        throw lastError;
      }

      return {
        response: upstream,
        contentType: contentTypeHeader || 'image/jpeg',
      };
    } catch (err) {
      if (externalSignal?.aborted) {
        throw err;
      }
      lastError = err instanceof Error ? err : new Error(String(err));
      if (i === attempts.length - 1) {
        throw lastError;
      }
    }
  }

  throw lastError;
}
