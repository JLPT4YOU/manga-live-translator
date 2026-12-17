import { useEffect, useMemo, useState } from 'react';
import type { TranslatorSettings } from '../types/manga.types.ts';
import type { CatalogListResponse, GallerySummary } from '../types/nhentai.types.ts';
import type { CatalogQueryParams } from '../utils/chapterRouter.ts';

export function buildNhAuthHeaders(settings: Pick<TranslatorSettings, 'nhentaiApiKey' | 'nhentaiApiBase'>): Record<string, string> {
  const headers: Record<string, string> = {};
  if (settings.nhentaiApiKey.trim()) {
    headers['x-nhentai-api-key'] = settings.nhentaiApiKey.trim();
  }
  if (settings.nhentaiApiBase.trim()) {
    headers['x-nhentai-api-base'] = settings.nhentaiApiBase.trim();
  }
  return headers;
}

function isBlacklistedGallery(item: GallerySummary, blacklistedLower: string[]): boolean {
  if (blacklistedLower.length === 0) return false;
  const tagNames = item.tags.map((t) => t.name.toLowerCase());
  const titleLower = `${item.title} ${item.englishTitle} ${item.japaneseTitle}`.toLowerCase();

  return blacklistedLower.some((blocked) => {
    if (tagNames.some((name) => name === blocked || name.includes(blocked))) return true;
    return titleLower.includes(blocked);
  });
}

export function useGalleryCatalog(
  params: CatalogQueryParams,
  settings: TranslatorSettings,
  isActive: boolean
) {
  const [data, setData] = useState<CatalogListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const page = Math.max(1, params.page || 1);
  const sort = params.sort || 'date';
  const lang = params.lang || 'all';
  const query = params.q?.trim() || '';
  const artist = params.artist?.trim() || '';
  const tagsKey = (params.tags || []).join(',');
  const excludeKey = (params.excludeTags || []).join(',');
  const tagId = params.tagId;
  const tagName = params.tagName?.trim() || '';

  useEffect(() => {
    if (!isActive) return;

    const controller = new AbortController();
    const qs = new URLSearchParams({
      page: String(page),
      sort,
      lang,
    });
    if (query) qs.set('query', query);
    if (artist) qs.set('artist', artist);
    if (tagsKey) qs.set('tags', tagsKey);
    if (excludeKey) qs.set('exclude', excludeKey);
    if (tagId && tagId > 0) qs.set('tagId', String(tagId));
    if (tagName) qs.set('tagName', tagName);

    setIsLoading(true);
    setError(null);

    fetch(`/api/nh/galleries?${qs.toString()}`, {
      headers: buildNhAuthHeaders(settings),
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json()) as CatalogListResponse & { error?: string };
        if (!res.ok || json.error) {
          throw new Error(json.error || `Không thể tải danh sách truyện (HTTP ${res.status})`);
        }
        setData(json);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Không thể kết nối máy chủ danh mục.';
        setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    isActive,
    page,
    sort,
    lang,
    query,
    artist,
    tagsKey,
    excludeKey,
    tagId,
    tagName,
    settings.nhentaiApiKey,
    settings.nhentaiApiBase,
    reloadNonce,
  ]);

  const { visibleItems, hiddenByBlacklistCount } = useMemo(() => {
    const items = data?.items || [];
    const blockedLower = settings.blacklistedTags.map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (blockedLower.length === 0) {
      return { visibleItems: items, hiddenByBlacklistCount: 0 };
    }
    const filtered = items.filter((item) => !isBlacklistedGallery(item, blockedLower));
    return {
      visibleItems: filtered,
      hiddenByBlacklistCount: items.length - filtered.length,
    };
  }, [data?.items, settings.blacklistedTags]);

  return {
    items: visibleItems,
    rawCount: data?.items.length || 0,
    hiddenByBlacklistCount,
    numPages: data?.numPages || 1,
    currentPage: data?.currentPage || page,
    isLoading,
    error,
    reload: () => setReloadNonce((n) => n + 1),
  };
}
