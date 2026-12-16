import type { Request, Response } from 'express';
import { validatePublicHttpUrl } from '../utils/urlSecurity.ts';

const IMAGE_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36',
  Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
};

export async function fetchRemoteImageBuffer(
  rawUrl: string,
  rawReferer?: string
): Promise<{ buffer: Buffer; contentType: string }> {
  const target = validatePublicHttpUrl(rawUrl);
  let refererHeader = target.origin + '/';
  if (rawReferer) {
    try {
      refererHeader = validatePublicHttpUrl(rawReferer).toString();
    } catch {
      // fallback to target origin
    }
  }

  const upstream = await fetch(target.toString(), {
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
  return {
    buffer: Buffer.from(arrayBuf),
    contentType,
  };
}

export async function handleImageProxy(req: Request, res: Response): Promise<void> {
  try {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const rawReferer = typeof req.query.referer === 'string' ? req.query.referer : undefined;
    if (!rawUrl) {
      res.status(400).json({ error: 'Thiếu tham số url.' });
      return;
    }

    const { buffer, contentType } = await fetchRemoteImageBuffer(rawUrl, rawReferer);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(buffer);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi tải ảnh qua proxy.';
    res.status(502).json({ error: message });
  }
}
