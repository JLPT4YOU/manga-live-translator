import type { Request, Response } from 'express';
import {
  deleteSupabaseChapter,
  getSupabaseChapterWithPages,
  isSupabaseEnabled,
  listSupabaseChapters,
  updateSupabaseChapterTitle,
  updateSupabaseReadingProgress,
  upsertSupabaseChapter,
  upsertSupabasePageTranslation,
} from '../utils/supabaseStore.ts';

export async function handleListHistory(_req: Request, res: Response): Promise<void> {
  try {
    if (!isSupabaseEnabled()) {
      res.json({ enabled: false, chapters: [] });
      return;
    }
    const chapters = await listSupabaseChapters(30);
    res.json({ enabled: true, chapters });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi tải lịch sử từ Supabase.';
    res.status(500).json({ error: message });
  }
}

export async function handleGetCachedChapter(req: Request, res: Response): Promise<void> {
  try {
    const sourceUrl = typeof req.query.sourceUrl === 'string' ? req.query.sourceUrl.trim() : '';
    if (!sourceUrl || !isSupabaseEnabled()) {
      res.json({ found: false });
      return;
    }
    const result = await getSupabaseChapterWithPages(sourceUrl);
    if (!result) {
      res.json({ found: false });
      return;
    }
    res.json({ found: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi đọc cache Supabase.';
    res.status(500).json({ error: message });
  }
}

export async function handleSaveChapterMeta(req: Request, res: Response): Promise<void> {
  try {
    if (!isSupabaseEnabled()) {
      res.json({ ok: false });
      return;
    }
    const body = req.body as {
      sourceUrl?: string;
      title?: string;
      referer?: string;
      strategy?: string;
      totalPages?: number;
      donePages?: number;
      lastPageIndex?: number;
      pagesUrls?: string[];
    };
    if (!body.sourceUrl) {
      res.status(400).json({ error: 'Thiếu sourceUrl.' });
      return;
    }
    await upsertSupabaseChapter({
      source_url: body.sourceUrl.trim(),
      title: body.title || 'Chương truyện',
      referer: body.referer || '',
      strategy: body.strategy || 'html-dom',
      total_pages: Number(body.totalPages || 0),
      done_pages: Number(body.donePages || 0),
      ...(typeof body.lastPageIndex === 'number' ? { last_page_index: body.lastPageIndex } : {}),
      pages_urls: Array.isArray(body.pagesUrls) ? body.pagesUrls : [],
    });
    res.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi lưu chương lên Supabase.';
    res.status(500).json({ error: message });
  }
}

export async function handleSaveTranslatedPage(req: Request, res: Response): Promise<void> {
  try {
    if (!isSupabaseEnabled()) {
      res.json({ ok: false });
      return;
    }
    const body = req.body as {
      sourceUrl?: string;
      pageIndex?: number;
      imageUrl?: string;
      bubbles?: unknown[];
      usedModel?: string;
      tokensUsed?: number;
    };
    if (!body.sourceUrl || typeof body.pageIndex !== 'number') {
      res.status(400).json({ error: 'Thiếu sourceUrl hoặc pageIndex.' });
      return;
    }
    await upsertSupabasePageTranslation({
      source_url: body.sourceUrl.trim(),
      page_index: body.pageIndex,
      image_url: body.imageUrl || '',
      bubbles: Array.isArray(body.bubbles) ? body.bubbles : [],
      used_model: body.usedModel || null,
      tokens_used: Number(body.tokensUsed || 0),
    });
    res.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi lưu trang dịch lên Supabase.';
    res.status(500).json({ error: message });
  }
}

export async function handleUpdateReadingProgress(req: Request, res: Response): Promise<void> {
  try {
    if (!isSupabaseEnabled()) {
      res.json({ ok: false });
      return;
    }
    const body = req.body as { sourceUrl?: string; lastPageIndex?: number };
    if (!body.sourceUrl || typeof body.lastPageIndex !== 'number') {
      res.status(400).json({ error: 'Thiếu sourceUrl hoặc lastPageIndex.' });
      return;
    }
    await updateSupabaseReadingProgress(body.sourceUrl.trim(), body.lastPageIndex);
    res.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi cập nhật tiến độ đọc.';
    res.status(500).json({ error: message });
  }
}

export async function handleUpdateChapterTitle(req: Request, res: Response): Promise<void> {
  try {
    if (!isSupabaseEnabled()) {
      res.json({ ok: false });
      return;
    }
    const body = req.body as { sourceUrl?: string; title?: string };
    const cleanTitle = typeof body.title === 'string' ? body.title.trim() : '';
    if (!body.sourceUrl || !cleanTitle) {
      res.status(400).json({ error: 'Thiếu sourceUrl hoặc tiêu đề hợp lệ.' });
      return;
    }
    await updateSupabaseChapterTitle(body.sourceUrl.trim(), cleanTitle.slice(0, 120));
    res.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi cập nhật tiêu đề chương.';
    res.status(500).json({ error: message });
  }
}

export async function handleDeleteCachedChapter(req: Request, res: Response): Promise<void> {
  try {
    const sourceUrl = typeof req.query.sourceUrl === 'string' ? req.query.sourceUrl.trim() : '';
    if (sourceUrl && isSupabaseEnabled()) {
      await deleteSupabaseChapter(sourceUrl);
    }
    res.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi xoá chương trên Supabase.';
    res.status(500).json({ error: message });
  }
}
