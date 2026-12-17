import type { Request, Response } from 'express';
import type { GallerySortMode } from '../../src/types/nhentai.types.ts';
import {
  fetchCatalogGalleries,
  fetchGalleryDetailWithRelated,
  fetchRandomGallery,
  NhentaiApiError,
  type NhClientAuthOptions,
} from '../utils/nhentaiClient.ts';

const VALID_SORTS = new Set<GallerySortMode>([
  'date',
  'popular-today',
  'popular-week',
  'popular',
]);

const VALID_LANGS = new Set(['all', 'japanese', 'english', 'chinese']);

function readAuthHeaders(req: Request): NhClientAuthOptions {
  const apiKey = typeof req.headers['x-nhentai-api-key'] === 'string'
    ? req.headers['x-nhentai-api-key']
    : undefined;
  const apiBase = typeof req.headers['x-nhentai-api-base'] === 'string'
    ? req.headers['x-nhentai-api-base']
    : undefined;
  return { apiKey, apiBase };
}

function sendNhError(res: Response, err: unknown): void {
  if (err instanceof NhentaiApiError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Lỗi không xác định khi gọi API nhentai.';
  res.status(502).json({ error: message });
}

export async function handleListNhGalleries(req: Request, res: Response): Promise<void> {
  try {
    const pageRaw = Number(req.query.page || 1);
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;

    const sortRaw = typeof req.query.sort === 'string' ? req.query.sort : 'date';
    const sort: GallerySortMode = VALID_SORTS.has(sortRaw as GallerySortMode)
      ? (sortRaw as GallerySortMode)
      : 'date';

    const langRaw = typeof req.query.lang === 'string' ? req.query.lang : 'all';
    const lang = (VALID_LANGS.has(langRaw) ? langRaw : 'all') as
      | 'all'
      | 'japanese'
      | 'english'
      | 'chinese';

    const query = typeof req.query.query === 'string' ? req.query.query.trim() : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim() : '';
    const tagName = typeof req.query.tagName === 'string' ? req.query.tagName.trim() : '';
    const tags =
      typeof req.query.tags === 'string'
        ? req.query.tags.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
    const excludeTags =
      typeof req.query.exclude === 'string'
        ? req.query.exclude.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
    const tagIdRaw = Number(req.query.tagId || 0);
    const tagId = Number.isFinite(tagIdRaw) && tagIdRaw > 0 ? Math.floor(tagIdRaw) : undefined;

    const data = await fetchCatalogGalleries({
      ...readAuthHeaders(req),
      page,
      sort,
      query,
      artist,
      tags,
      excludeTags,
      tagId,
      tagName,
      lang,
    });
    res.json(data);
  } catch (err) {
    sendNhError(res, err);
  }
}

export async function handleGetNhGallery(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ error: 'ID truyện không hợp lệ.' });
      return;
    }
    const data = await fetchGalleryDetailWithRelated(Math.floor(id), readAuthHeaders(req));
    res.json(data);
  } catch (err) {
    sendNhError(res, err);
  }
}

export async function handleRandomNhGallery(req: Request, res: Response): Promise<void> {
  try {
    const gallery = await fetchRandomGallery(readAuthHeaders(req));
    res.json({ gallery });
  } catch (err) {
    sendNhError(res, err);
  }
}
