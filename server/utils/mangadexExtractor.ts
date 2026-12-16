export interface MangaDexChapterResult {
  title: string;
  sourceUrl: string;
  referer: string;
  pages: string[];
  strategy: 'mangadex';
}

export async function fetchMangaDexChapter(
  chapterId: string,
  originalUrl: string
): Promise<MangaDexChapterResult> {
  const [atHomeRes, metaRes] = await Promise.all([
    fetch(`https://api.mangadex.org/at-home/server/${chapterId}`, {
      headers: { 'User-Agent': 'MangaFlowLiveTranslator/1.0' },
      signal: AbortSignal.timeout(12000),
    }),
    fetch(`https://api.mangadex.org/chapter/${chapterId}?includes[]=manga`, {
      headers: { 'User-Agent': 'MangaFlowLiveTranslator/1.0' },
      signal: AbortSignal.timeout(12000),
    }).catch(() => null),
  ]);

  if (!atHomeRes.ok) {
    throw new Error(`Không lấy được dữ liệu chương từ MangaDex (HTTP ${atHomeRes.status}).`);
  }

  const atHomeData = (await atHomeRes.json()) as {
    baseUrl: string;
    chapter: { hash: string; data: string[]; dataSaver: string[] };
  };

  const files =
    atHomeData.chapter.data?.length > 0
      ? atHomeData.chapter.data
      : atHomeData.chapter.dataSaver || [];
  const folder = atHomeData.chapter.data?.length > 0 ? 'data' : 'data-saver';
  const pages = files.map((file) => `${atHomeData.baseUrl}/${folder}/${atHomeData.chapter.hash}/${file}`);

  let title = `MangaDex Chapter ${chapterId.slice(0, 8)}`;
  if (metaRes && metaRes.ok) {
    const metaJson = (await metaRes.json()) as {
      data?: {
        attributes?: { chapter?: string; title?: string };
        relationships?: Array<{ type: string; attributes?: { title?: Record<string, string> } }>;
      };
    };
    const chapNum = metaJson.data?.attributes?.chapter;
    const chapName = metaJson.data?.attributes?.title;
    const mangaRel = metaJson.data?.relationships?.find((r) => r.type === 'manga');
    const mangaTitle =
      mangaRel?.attributes?.title?.en ||
      mangaRel?.attributes?.title?.['ja-ro'] ||
      Object.values(mangaRel?.attributes?.title || {})[0];
    title = [mangaTitle, chapNum ? `Ch. ${chapNum}` : '', chapName].filter(Boolean).join(' — ') || title;
  }

  return {
    title,
    sourceUrl: originalUrl,
    referer: 'https://mangadex.org/',
    pages,
    strategy: 'mangadex',
  };
}
