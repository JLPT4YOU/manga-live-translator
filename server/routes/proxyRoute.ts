import { Readable } from 'node:stream';
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web';
import type { Request, Response } from 'express';
import {
  fetchUpstreamImageWithFallback,
  resolveImageRequestParams,
} from '../utils/imageFetchHelper.ts';

interface CachedImageEntry {
  buffer: Buffer;
  contentType: string;
  cachedAt: number;
}

const MAX_CACHED_IMAGES = 48;
const MAX_CACHE_IMAGE_BYTES = 6 * 1024 * 1024;
const CACHE_TTL_MS = 10 * 60 * 1000;
const imageCache = new Map<string, CachedImageEntry>();
const inflightFetches = new Map<string, Promise<{ buffer: Buffer; contentType: string }>>();

function readFromImageCache(key: string): CachedImageEntry | null {
  const entry = imageCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt > CACHE_TTL_MS) {
    imageCache.delete(key);
    return null;
  }
  imageCache.delete(key);
  imageCache.set(key, entry);
  return entry;
}

function writeToImageCache(key: string, entry: CachedImageEntry): void {
  if (entry.buffer.byteLength === 0 || entry.buffer.byteLength > MAX_CACHE_IMAGE_BYTES) {
    return;
  }
  if (imageCache.size >= MAX_CACHED_IMAGES) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey) imageCache.delete(oldestKey);
  }
  imageCache.set(key, entry);
}

function sendBufferedImage(res: Response, buffer: Buffer, contentType: string): void {
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Length', buffer.byteLength);
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.send(buffer);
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
    const { response: upstream, contentType } = await fetchUpstreamImageWithFallback(
      url,
      refererHeader
    );
    const arrayBuf = await upstream.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (buffer.byteLength === 0) {
      throw new Error('Ảnh gốc trả về dữ liệu rỗng.');
    }
    const result = { buffer, contentType };
    writeToImageCache(cacheKey, {
      ...result,
      cachedAt: Date.now(),
    });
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
    const retryParam = typeof req.query._imgRetry === 'string' ? Number(req.query._imgRetry) : 0;
    if (!rawUrl) {
      res.status(400).json({ error: 'Thiếu tham số url.' });
      return;
    }

    const { url, refererHeader, cacheKey } = resolveImageRequestParams(rawUrl, rawReferer);
    if (retryParam > 0) {
      imageCache.delete(cacheKey);
    } else {
      const cached = readFromImageCache(cacheKey);
      if (cached) {
        sendBufferedImage(res, cached.buffer, cached.contentType);
        return;
      }

      const existingInflight = inflightFetches.get(cacheKey);
      if (existingInflight) {
        const shared = await existingInflight;
        if (controller.signal.aborted || res.destroyed) return;
        sendBufferedImage(res, shared.buffer, shared.contentType);
        return;
      }
    }

    const { response: upstream, contentType } = await fetchUpstreamImageWithFallback(
      url,
      refererHeader,
      controller.signal
    );
    const contentLength = upstream.headers.get('content-length');

    if (!upstream.body) {
      const fallbackBuf = Buffer.from(await upstream.arrayBuffer());
      if (fallbackBuf.byteLength === 0) {
        throw new Error('Ảnh gốc trả về dữ liệu rỗng.');
      }
      writeToImageCache(cacheKey, {
        buffer: fallbackBuf,
        contentType,
        cachedAt: Date.now(),
      });
      sendBufferedImage(res, fallbackBuf, contentType);
      return;
    }

    res.setHeader('Content-Type', contentType);
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');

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
        if (cacheChunks && cacheChunks.length > 0 && accumulatedBytes > 0 && !res.destroyed) {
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
      res.setHeader('Cache-Control', 'no-store');
      res.status(502).json({ error: message });
    } else {
      res.destroy();
    }
  } finally {
    res.off('close', onResponseClose);
  }
}
