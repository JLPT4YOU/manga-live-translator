export interface SupabaseChapterRow {
  source_url: string;
  title: string;
  referer: string;
  strategy: string;
  total_pages: number;
  done_pages: number;
  last_page_index: number;
  pages_urls: string[];
  updated_at: string;
}

export interface SupabasePageRow {
  source_url: string;
  page_index: number;
  image_url: string;
  bubbles: unknown[];
  used_model?: string | null;
  tokens_used?: number;
  updated_at?: string;
}

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!url || !key) return null;
  return { url, key };
}

export function isSupabaseEnabled(): boolean {
  return Boolean(getSupabaseConfig());
}

async function sbFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error('Supabase chưa được cấu hình (thiếu SUPABASE_URL / SUPABASE_KEY).');

  const headers = new Headers(init.headers);
  headers.set('apikey', cfg.key);
  headers.set('Authorization', `Bearer ${cfg.key}`);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(`${cfg.url}/rest/v1/${path}`, {
    ...init,
    headers,
    signal: AbortSignal.timeout(10000),
  });
}

export async function listSupabaseChapters(limit = 30): Promise<SupabaseChapterRow[]> {
  if (!isSupabaseEnabled()) return [];
  const res = await sbFetch(
    `mangaflow_chapters?select=source_url,title,referer,strategy,total_pages,done_pages,last_page_index,pages_urls,updated_at&order=updated_at.desc&limit=${limit}`
  );
  if (!res.ok) return [];
  return (await res.json()) as SupabaseChapterRow[];
}

export async function getSupabaseChapterWithPages(sourceUrl: string): Promise<{
  chapter: SupabaseChapterRow;
  pages: SupabasePageRow[];
} | null> {
  if (!isSupabaseEnabled()) return null;
  const encoded = encodeURIComponent(sourceUrl);

  const [chapRes, pagesRes] = await Promise.all([
    sbFetch(`mangaflow_chapters?source_url=eq.${encoded}&limit=1`),
    sbFetch(
      `mangaflow_page_translations?source_url=eq.${encoded}&order=page_index.asc`
    ),
  ]);

  if (!chapRes.ok) return null;
  const chapters = (await chapRes.json()) as SupabaseChapterRow[];
  if (chapters.length === 0) return null;

  const pages = pagesRes.ok ? ((await pagesRes.json()) as SupabasePageRow[]) : [];
  return { chapter: chapters[0], pages };
}

export async function upsertSupabaseChapter(row: {
  source_url: string;
  title: string;
  referer: string;
  strategy: string;
  total_pages: number;
  done_pages: number;
  last_page_index?: number;
  pages_urls: string[];
}): Promise<void> {
  if (!isSupabaseEnabled()) return;
  const res = await sbFetch('mangaflow_chapters?on_conflict=source_url', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
      ...row,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error(`Supabase upsert chapter error (${res.status}): ${await res.text()}`);
  }
}

export async function upsertSupabasePageTranslation(page: SupabasePageRow): Promise<void> {
  if (!isSupabaseEnabled()) return;
  const res = await sbFetch('mangaflow_page_translations?on_conflict=source_url,page_index', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({
      ...page,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error(`Supabase upsert page error (${res.status}): ${await res.text()}`);
  }

  // Recompute done_pages count accurately for this chapter
  const encoded = encodeURIComponent(page.source_url);
  const countRes = await sbFetch(
    `mangaflow_page_translations?source_url=eq.${encoded}&select=page_index`
  );
  if (countRes.ok) {
    const rows = (await countRes.json()) as Array<{ page_index: number }>;
    await sbFetch(`mangaflow_chapters?source_url=eq.${encoded}`, {
      method: 'PATCH',
      body: JSON.stringify({
        done_pages: rows.length,
        updated_at: new Date().toISOString(),
      }),
    });
  }
}

export async function updateSupabaseReadingProgress(
  sourceUrl: string,
  lastPageIndex: number
): Promise<void> {
  if (!isSupabaseEnabled()) return;
  const encoded = encodeURIComponent(sourceUrl);
  await sbFetch(`mangaflow_chapters?source_url=eq.${encoded}`, {
    method: 'PATCH',
    body: JSON.stringify({
      last_page_index: Math.max(0, Math.floor(lastPageIndex)),
      updated_at: new Date().toISOString(),
    }),
  });
}

export async function updateSupabaseChapterTitle(
  sourceUrl: string,
  title: string
): Promise<void> {
  if (!isSupabaseEnabled()) return;
  const encoded = encodeURIComponent(sourceUrl);
  await sbFetch(`mangaflow_chapters?source_url=eq.${encoded}`, {
    method: 'PATCH',
    body: JSON.stringify({
      title: title.trim(),
      updated_at: new Date().toISOString(),
    }),
  });
}

export async function deleteSupabaseChapter(sourceUrl: string): Promise<void> {
  if (!isSupabaseEnabled()) return;
  const encoded = encodeURIComponent(sourceUrl);
  await sbFetch(`mangaflow_chapters?source_url=eq.${encoded}`, { method: 'DELETE' });
}
