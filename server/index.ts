import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { handleExtractChapter } from './routes/extractRoute.ts';
import { handleImageProxy } from './routes/proxyRoute.ts';
import { handleTranslatePage } from './routes/translateRoute.ts';
import {
  handleDeleteCachedChapter,
  handleGetCachedChapter,
  handleListHistory,
  handleSaveChapterMeta,
  handleSaveTranslatedPage,
  handleUpdateChapterTitle,
  handleUpdateReadingProgress,
} from './routes/cacheRoute.ts';
import { isSupabaseEnabled } from './utils/supabaseStore.ts';
import {
  handleGetNhGallery,
  handleListNhGalleries,
  handleRandomNhGallery,
} from './routes/nhentaiRoute.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function loadLocalEnv(): void {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}
loadLocalEnv();

const PORT = Number(process.env.PORT || 3456);
const IS_PROD = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();

  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasServerApiKey: Boolean(process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEYS),
      hasNhentaiApiKey: Boolean(process.env.NHENTAI_API_KEY),
      hasSupabase: isSupabaseEnabled(),
    });
  });

  app.get('/api/nh/galleries', handleListNhGalleries);
  app.get('/api/nh/gallery/:id', handleGetNhGallery);
  app.get('/api/nh/random', handleRandomNhGallery);

  app.post('/api/extract', handleExtractChapter);
  app.get('/api/image-proxy', handleImageProxy);
  app.post('/api/translate-page', handleTranslatePage);
  app.get('/api/cache/history', handleListHistory);
  app.get('/api/cache/chapter', handleGetCachedChapter);
  app.post('/api/cache/chapter', handleSaveChapterMeta);
  app.post('/api/cache/page', handleSaveTranslatedPage);
  app.patch('/api/cache/progress', handleUpdateReadingProgress);
  app.patch('/api/cache/title', handleUpdateChapterTitle);
  app.delete('/api/cache/chapter', handleDeleteCachedChapter);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: ROOT_DIR,
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, () => {
    console.log(`[MangaFlow AI] Server running at http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start MangaFlow server:', err);
  process.exit(1);
});
