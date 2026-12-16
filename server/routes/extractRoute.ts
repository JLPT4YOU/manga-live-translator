import type { Request, Response } from 'express';
import { extractMangaPagesFromInput } from '../utils/htmlImageExtractor.ts';

export async function handleExtractChapter(req: Request, res: Response): Promise<void> {
  try {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const webpOnly = req.body?.webpOnly !== false;
    const extracted = await extractMangaPagesFromInput(rawUrl, { webpOnly });
    res.json(extracted);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi không xác định khi quét trang truyện.';
    res.status(400).json({ error: message });
  }
}
