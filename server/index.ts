import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { handleExtractChapter } from './routes/extractRoute.ts';
import { handleImageProxy } from './routes/proxyRoute.ts';
import { handleTranslatePage } from './routes/translateRoute.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 3456);
const IS_PROD = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();

  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasServerApiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/extract', handleExtractChapter);
  app.get('/api/image-proxy', handleImageProxy);
  app.post('/api/translate-page', handleTranslatePage);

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
