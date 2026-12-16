/**
 * Cleans noisy SEO suffixes from scraped webpage titles and generates
 * concise, readable manga + chapter titles for history & exported filenames.
 */
export function formatSmartChapterTitle(rawTitle: string, sourceUrl: string): string {
  let cleaned = (rawTitle || '')
    .replace(/\s+/g, ' ')
    .replace(/\b(?:đọc truyện|truyện tranh|read online|free|raw|vietsub|full|hd|mới nhất)\b/gi, '')
    .replace(/\s*[|–—-]\s*(?:nettruyen|truyenqq|mangadex|blogtruyen|cmanga|manhwatop|toonily|bato|mangakakalot|chapmanganato|webtoon)[^|–—-]*$/i, '')
    .replace(/\s*[|–—-]\s*[^|–—-]*\.(?:com|net|org|vn|io|me|cc|xyz)\b.*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  cleaned = cleaned.replace(/^[\s|–—-]+|[\s|–—-]+$/g, '').trim();

  if (cleaned.length >= 4) {
    return cleaned.slice(0, 90);
  }

  try {
    const u = new URL(sourceUrl);
    const parts = u.pathname.split('/').filter(Boolean);
    const meaningful = parts.filter((p) => !/^\d+\.(?:webp|jpe?g|png|avif)$/i.test(p));
    const tail = meaningful.slice(-2).join(' / ');
    return tail ? `${tail} (${u.hostname})` : u.hostname;
  } catch {
    return 'Chương truyện đã lưu';
  }
}

export function toSafeFileName(title: string): string {
  return (
    title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9\s-_]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase()
      .slice(0, 64) || 'mangaflow-chapter'
  );
}
