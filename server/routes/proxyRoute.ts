import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web';
import type { Request, Response } from 'express';
import { validatePublicHttpUrl } from '../utils/urlSecurity.ts';

const IMAGE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
  Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
};

interface CachedImageEntry {
  buffer: Buffer;
  contentType: string;
  cachedAt: number;
}

const MAX_CACHED_IMAGES = 32;
const MAX_CACHE_IMAGE_BYTES = 6 * 1024 * 1024;
const CACHE_TTL_MS = 10 * 60 * 1000;
const imageCache = new Map<string, CachedImageEntry>();
const inflightFetches = new Map<string, Promise<{ buffer: Buffer; contentType: string }>>();

function resolveImageRequestParams(rawUrl: string, rawReferer?: string) {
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

function readFromImageCache(key: string): CachedImageEntry | null {
  const entry = imageCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
    imageCache.delete(key);
    return null;
  }
  // Refresh LRU order
  imageCache.delete(key);
  imageCache.set(key, entry);
  return entry;
}

function writeToImageCache(key: string, entry: CachedImageEntry): void {
  if (imageCache.size >= MAX_CACHED_IMAGES) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey) imageCache.delete(oldestKey);
  }
  imageCache.set(key, entry);
}

export async function fetchRemoteImageBuffer(
  rawUrl: string,
  rawReferer?: string
): Promise<{ buffer: Buffer; contentType: string }> {
  const { url, refererHeader, cacheKey } = resolveImageRequestParams(rawUrl, rawReferer);
  const cached = readFromImageCache(cacheKey);
  if (cached) {
    return { buffer: cached.buffer, contentType: cached.contentType };
  }

  const existingInflight = inflightFetches.get(cacheKey);
  if (existingInflight) {
    return existingInflight;
  }

  const fetchPromise = (async () => {
    const upstream = await fetch(url, {
      headers: {
        ...IMAGE_HEADERS,
        Referer: refererHeader,
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
    });

    if (!upstream.ok) {
      throw new Error(`Không tải được ảnh gốc (HTTP ${upstream.status}).`);
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    const arrayBuf = await upstream.arrayBuffer();
    const result = {
      buffer: Buffer.from(arrayBuf),
      contentType,
    };

    // Cache images <= 6 MB in RAM so Browser Proxy & Gemini Vision share the same download
    if (result.buffer.byteLength <= MAX_CACHE_IMAGE_BYTES) {
      writeToImageCache(cacheKey, {
        ...result,
        cachedAt: Date.now(),
      });
    }
    return result;
  })();

  inflightFetches.set(cacheKey, fetchPromise);
  try {
    return await fetchPromise;
  } finally {
    inflightFetches.delete(cacheKey);
  }
}

export async function handleImageProxy(req: Request, res: Response): Promise<void> {
  const controller = new AbortController();
  const onResponseClose = () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  };
  res.on('close', onResponseClose);

  try {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const rawReferer = typeof req.query.referer === 'string' ? req.query.referer : undefined;
    if (!rawUrl) {
      res.status(400).json({ error: 'Thiếu tham số url.' });
      return;
    }

    const { url, refererHeader, cacheKey } = resolveImageRequestParams(rawUrl, rawReferer);
    const cached = readFromImageCache(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Content-Length', cached.buffer.byteLength);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.send(cached.buffer);
      return;
    }

    const upstream = await fetch(url, {
      headers: {
        ...IMAGE_HEADERS,
        Referer: refererHeader,
      },
      redirect: 'follow',
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
    });

    if (!upstream.ok) {
      throw new Error(`Không tải được ảnh gốc (HTTP ${upstream.status}).`);
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    const contentLength = upstream.headers.get('content-length');

    res.setHeader('Content-Type', contentType);
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (!upstream.body) {
      const fallbackBuf = Buffer.from(await upstream.arrayBuffer());
      if (fallbackBuf.byteLength <= MAX_CACHE_IMAGE_BYTES) {
        writeToImageCache(cacheKey, {
          buffer: fallbackBuf,
          contentType,
          cachedAt: Date.now(),
        });
      }
      res.send(fallbackBuf);
      return;
    }

    const nodeStream = Readable.fromWeb(upstream.body as unknown as NodeWebReadableStream);
    let cacheChunks: Buffer[] | null = [];
    let accumulatedBytes = 0;

    nodeStream.on('data', (chunk: Buffer) => {
      if (cacheChunks) {
        accumulatedBytes += chunk.byteLength;
        if (accumulatedBytes <= MAX_CACHE_IMAGE_BYTES) {
          cacheChunks.push(chunk);
        } else {
          cacheChunks = null;
        }
      }
      if (!res.write(chunk)) {
        nodeStream.pause();
      }
    });

    res.on('drain', () => {
      nodeStream.resume();
    });

    await new Promise<void>((resolve, reject) => {
      nodeStream.on('end', () => {
        if (cacheChunks && cacheChunks.length > 0 && !res.destroyed) {
          writeToImageCache(cacheKey, {
            buffer: Buffer.concat(cacheChunks),
            contentType,
            cachedAt: Date.now(),
          });
        }
        res.end();
        resolve();
      });
      nodeStream.on('error', reject);
      res.on('error', reject);
    });
  } catch (err) {
    if (controller.signal.aborted || res.destroyed) return;
    const message = err instanceof Error ? err.message : 'Lỗi tải ảnh qua proxy.';
    if (!res.headersSent) {
      res.status(502).json({ error: message });
    } else {
      res.destroy();
    }
  } finally {
    res.off('close', onResponseClose);
  }
}
