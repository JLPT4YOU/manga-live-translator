import type {
  CatalogListResponse,
  GalleryDetail,
  GalleryDetailResponse,
  GallerySortMode,
  GallerySummary,
} from '../../src/types/nhentai.types.ts';
import {
  normalizeCatalogList,
  normalizeGalleryDetail,
  normalizeGallerySummary,
} from './nhentaiNormalizer.ts';
import { validatePublicHttpUrl } from './urlSecurity.ts';

const DEFAULT_API_BASE = 'https://nhentai.net/api/v2';
const CACHE_TTL_MS = 60 * 1000;
const MAX_CACHE_ENTRIES = 64;

const JSON_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
  Accept: 'application/json',
};

export interface NhClientAuthOptions {
  apiKey?: string;
  apiBase?: string;
}

export interface NhCatalogQueryOptions extends NhClientAuthOptions {
  page?: number;
  sort?: GallerySortMode;
  query?: string;
  artist?: string;
  tags?: string[];
  excludeTags?: string[];
  tagId?: number;
  tagName?: string;
  lang?: 'all' | 'japanese' | 'english' | 'chinese';
}

interface CacheEntry {
  data: unknown;
  cachedAt: number;
}

const jsonCache = new Map<string, CacheEntry>();

export class NhentaiApiError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

function resolveApiBase(overrideBase?: string): string {
  const raw = (overrideBase || process.env.NHENTAI_API_BASE || DEFAULT_API_BASE).trim();
  const validated = validatePublicHttpUrl(raw);
  return validated.toString().replace(/\/+$/, '');
}

function resolveAuthHeader(overrideKey?: string): string | null {
  const rawKey = (overrideKey || process.env.NHENTAI_API_KEY || '').trim();
  if (!rawKey) return null;
  if (/^(?:Key|Bearer)\s+/i.test(rawKey)) return rawKey;
  return `Key ${rawKey}`;
}

function readCache(key: string): unknown | null {
  const entry = jsonCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
    jsonCache.delete(key);
    return null;
  }
  jsonCache.delete(key);
  jsonCache.set(key, entry);
  return entry.data;
}

function writeCache(key: string, data: unknown): void {
  if (jsonCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = jsonCache.keys().next().value;
    if (oldest) jsonCache.delete(oldest);
  }
  jsonCache.set(key, { data, cachedAt: Date.now() });
}

function formatNetworkError(err: unknown, apiBase: string): NhentaiApiError {
  if (err instanceof NhentaiApiError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  const causeCode =
    err && typeof err === 'object' && 'cause' in err && err.cause && typeof err.cause === 'object'
      ? String((err.cause as { code?: unknown }).code || '')
      : '';

  if (/ECONNRESET|SSL|TLS|UND_ERR|fetch failed|ENOTFOUND|ETIMEDOUT/i.test(`${msg} ${causeCode}`)) {
    return new NhentaiApiError(
      `Không thể kết nối tới ${apiBase} (${causeCode || 'lỗi mạng/TLS'}). Nếu mạng hiện tại đang chặn nhentai.net, hãy bật 1.1.1.1 WARP, chạy trên Render hoặc cấu hình API Base/Mirror trong Cài đặt.`,
      502
    );
  }
  return new NhentaiApiError(msg || 'Lỗi kết nối API nhentai.', 502);
}

async function fetchNhJson(endpointPath: string, opts: NhClientAuthOptions = {}): Promise<unknown> {
  const apiBase = resolveApiBase(opts.apiBase);
  const authHeader = resolveAuthHeader(opts.apiKey);
  const url = `${apiBase}${endpointPath}`;
  const cacheKey = `${apiBase}|${authHeader ? 'auth' : 'anon'}|${endpointPath}`;

  const cached = readCache(cacheKey);
  if (cached !== null) return cached;

  const headers: Record<string, string> = { ...JSON_HEADERS };
  if (authHeader) {
    headers.Authorization = authHeader;
  }

  let res: Response;
  try {
    res = await fetch(url, {
      headers,
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    throw formatNetworkError(err, apiBase);
  }

  if (res.status === 401 || res.status === 403) {
    const bodyText = await res.text().catch(() => '');
    const isCf = /cf-turnstile|Just a moment|challenge-platform/i.test(bodyText);
    throw new NhentaiApiError(
      isCf
        ? 'API nhentai trả về lớp kiểm tra Cloudflare (403). Hãy kiểm tra lại NHENTAI_API_KEY trong .env hoặc Cài đặt.'
        : `API nhentai từ chối truy cập (HTTP ${res.status}). Vui lòng kiểm tra nhentai API Key.`,
      res.status
    );
  }

  if (res.status === 404) {
    throw new NhentaiApiError('Không tìm thấy truyện hoặc endpoint yêu cầu (HTTP 404).', 404);
  }

  if (res.status === 429) {
    throw new NhentaiApiError('API nhentai đang giới hạn tần suất (HTTP 429). Vui lòng thử lại sau ít giây.', 429);
  }

  if (!res.ok) {
    throw new NhentaiApiError(`Lỗi máy chủ API nhentai (HTTP ${res.status}).`, res.status);
  }

  const data = (await res.json()) as unknown;
  writeCache(cacheKey, data);
  return data;
}

function sanitizeSearchTerm(term: string): string {
  return term.replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

export async function fetchCatalogGalleries(
  options: NhCatalogQueryOptions
): Promise<CatalogListResponse> {
  const page = Math.max(1, options.page || 1);
  const sort = options.sort || 'date';
  const query = (options.query || '').trim();
  const artist = sanitizeSearchTerm(options.artist || '');
  const tagName = sanitizeSearchTerm(options.tagName || '');
  const tags = (options.tags || []).map(sanitizeSearchTerm).filter(Boolean);
  const excludeTags = (options.excludeTags || []).map(sanitizeSearchTerm).filter(Boolean);
  const lang = options.lang || 'all';
  const tagId = options.tagId && options.tagId > 0 ? options.tagId : undefined;

  const hasExtraFilters =
    Boolean(query) ||
    Boolean(artist) ||
    tags.length > 0 ||
    excludeTags.length > 0 ||
    lang !== 'all';

  if (tagId && !hasExtraFilters) {
    const params = new URLSearchParams({
      tag_id: String(tagId),
      page: String(page),
      sort,
    });
    const raw = await fetchNhJson(`/galleries/tagged?${params.toString()}`, options);
    return normalizeCatalogList(raw, page);
  }

  if (hasExtraFilters || Boolean(tagName) || sort !== 'date') {
    const parts: string[] = [];
    if (query) parts.push(query);
    if (artist) parts.push(`artist:"${artist}"`);
    if (tagName) parts.push(`"${tagName}"`);
    for (const t of tags) {
      parts.push(`tag:"${t}"`);
    }
    for (const et of excludeTags) {
      parts.push(`-tag:"${et}"`);
    }
    if (lang !== 'all') parts.push(`language:${lang}`);

    if (parts.length === 0 && sort === 'popular' && page === 1) {
      try {
        const popRaw = await fetchNhJson('/galleries/popular', options);
        return normalizeCatalogList(popRaw, 1);
      } catch (err) {
        if (!(err instanceof NhentaiApiError && err.status === 404)) throw err;
      }
    }

    const effectiveQuery = parts.length > 0 ? parts.join(' ') : 'pages:>0';
    const params = new URLSearchParams({
      query: effectiveQuery,
      sort,
      page: String(page),
    });
    const raw = await fetchNhJson(`/search?${params.toString()}`, options);
    return normalizeCatalogList(raw, page);
  }

  const params = new URLSearchParams({ page: String(page) });
  const raw = await fetchNhJson(`/galleries?${params.toString()}`, options);
  return normalizeCatalogList(raw, page);
}

export async function fetchGalleryDetailWithRelated(
  galleryId: number,
  options: NhClientAuthOptions = {}
): Promise<GalleryDetailResponse> {
  if (!Number.isFinite(galleryId) || galleryId <= 0) {
    throw new NhentaiApiError('Mã truyện không hợp lệ.', 400);
  }

  const [detailResult, relatedResult] = await Promise.allSettled([
    fetchNhJson(`/galleries/${galleryId}`, options),
    fetchNhJson(`/galleries/${galleryId}/related`, options),
  ]);

  if (detailResult.status === 'rejected') {
    throw formatNetworkError(detailResult.reason, resolveApiBase(options.apiBase));
  }

  const gallery = normalizeGalleryDetail(detailResult.value);
  let related: GallerySummary[] = [];
  if (relatedResult.status === 'fulfilled') {
    const rawRel = relatedResult.value as { result?: unknown[]; related?: unknown[] };
    const relArr = Array.isArray(rawRel?.result)
      ? rawRel.result
      : Array.isArray(rawRel?.related)
        ? rawRel.related
        : [];
    related = relArr.map((item) => normalizeGallerySummary(item));
  }

  return { gallery, related };
}

export async function fetchRandomGallery(options: NhClientAuthOptions = {}): Promise<GalleryDetail> {
  const raw = await fetchNhJson('/galleries/random', options);
  return normalizeGalleryDetail(raw);
}
