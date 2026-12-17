import type { Request, Response } from 'express';
import { fetchRemoteImageBuffer } from './proxyRoute.ts';
import {
  translateMangaPageWithGemini,
  type StoryContextInput,
} from '../utils/geminiVision.ts';

interface TranslateRequestBody {
  imageUrl?: string;
  referer?: string;
  imageDataUrl?: string;
  apiKey?: string;
  model?: string;
  sourceLanguage?: string;
  includeSfx?: boolean;
  contextHint?: string;
  storyContext?: StoryContextInput;
}

function collectApiKeys(userKey?: string): string[] {
  const envKeys = (process.env.GEMINI_API_KEYS || '')
    .split(/[\n,]+/)
    .map((k) => k.trim())
    .filter(Boolean);
  const singleEnvKey = (process.env.GEMINI_API_KEY || '').trim();
  const candidates = [userKey?.trim() || '', singleEnvKey, ...envKeys].filter(Boolean);
  return Array.from(new Set(candidates));
}

export async function handleTranslatePage(req: Request, res: Response): Promise<void> {
  try {
    const body = (req.body || {}) as TranslateRequestBody;
    const resolvedKeys = collectApiKeys(body.apiKey);

    if (resolvedKeys.length === 0) {
      res.status(401).json({
        error:
          'Chưa có Gemini API Key. Vui lòng bấm nút "Cấu hình AI" ở góc phải trên để nhập Gemini API Key (hoặc dùng chế độ Truyện Mẫu Demo).',
      });
      return;
    }

    let imageBase64 = '';
    let mimeType = 'image/jpeg';

    if (body.imageDataUrl && body.imageDataUrl.startsWith('data:image/')) {
      const match = body.imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: 'Định dạng ảnh base64 không hợp lệ.' });
        return;
      }
      mimeType = match[1];
      imageBase64 = match[2];
    } else if (body.imageUrl) {
      const fetched = await fetchRemoteImageBuffer(body.imageUrl, body.referer);
      mimeType = fetched.contentType.split(';')[0].trim() || 'image/jpeg';
      imageBase64 = fetched.buffer.toString('base64');
    } else {
      res.status(400).json({ error: 'Thiếu dữ liệu trang ảnh cần dịch.' });
      return;
    }

    // Gemini Vision inlineData supports PNG, JPEG, WEBP, HEIC, HEIF (not raw SVG)
    if (mimeType.includes('svg')) {
      res.status(400).json({
        error: 'Ảnh SVG cần được chuyển sang PNG/JPEG trước khi gửi lên Gemini Vision.',
      });
      return;
    }

    const result = await translateMangaPageWithGemini({
      imageBase64,
      mimeType,
      apiKeys: resolvedKeys,
      model: body.model || 'gemini-3.5-flash-lite',
      sourceLanguage: body.sourceLanguage || 'auto',
      includeSfx: Boolean(body.includeSfx),
      contextHint: body.contextHint,
      storyContext: body.storyContext,
    });

    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi dịch trang truyện.';
    res.status(500).json({ error: message });
  }
}
