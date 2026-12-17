import type {
  ChapterMeta,
  CharacterRelation,
  MangaPageItem,
  StoryContextPayload,
} from '../types/manga.types.ts';

const SERIES_GLOSSARY_STORAGE_KEY = 'mangaflow_series_glossary_v1';
const MAX_GLOSSARY_ITEMS = 18;
const MAX_RECENT_DIALOGUE_PAGES = 2;
const MAX_LINES_PER_PAGE = 8;
const MAX_SUMMARY_PAGES = 4;

/**
 * Extracts a stable series key from a chapter title by stripping chapter/episode numbers
 * so character pronouns carry over across chapters of the same series.
 */
export function extractSeriesKey(chapterTitle?: string): string {
  if (!chapterTitle) return '';
  const cleaned = chapterTitle
    .toLowerCase()
    .replace(/[\[\(].*?[\]\)]/g, ' ')
    .replace(/\b(chương|chap|chapter|ch|tập|ep|episode|vol|volume)\.?\s*\d+(\.\d+)?\b/gi, ' ')
    .replace(/#\d+(\.\d+)?/g, ' ')
    .replace(/[-–—:|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 2 ? cleaned : chapterTitle.toLowerCase().trim();
}

export function loadSeriesGlossary(seriesKey: string): CharacterRelation[] {
  if (!seriesKey) return [];
  try {
    const raw = localStorage.getItem(SERIES_GLOSSARY_STORAGE_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, CharacterRelation[]>;
    return Array.isArray(map[seriesKey]) ? map[seriesKey] : [];
  } catch {
    return [];
  }
}

export function mergeCharacterRelations(
  base: CharacterRelation[],
  incoming: CharacterRelation[],
  limit = MAX_GLOSSARY_ITEMS
): CharacterRelation[] {
  const byPair = new Map<string, CharacterRelation>();
  const normalizePair = (pair: string) =>
    pair.toLowerCase().replace(/\s+/g, ' ').replace(/[↔<>-]+/g, '↔').trim();

  for (const item of [...base, ...incoming]) {
    const key = normalizePair(item.pair);
    if (!key || !item.pronouns.trim()) continue;
    byPair.set(key, {
      pair: item.pair.trim(),
      pronouns: item.pronouns.trim(),
      ...(item.note?.trim() ? { note: item.note.trim() } : {}),
    });
  }

  const all = Array.from(byPair.values());
  return all.slice(Math.max(0, all.length - limit));
}

export function saveSeriesGlossary(seriesKey: string, incoming: CharacterRelation[]): void {
  if (!seriesKey || incoming.length === 0) return;
  try {
    const raw = localStorage.getItem(SERIES_GLOSSARY_STORAGE_KEY);
    const map: Record<string, CharacterRelation[]> = raw
      ? (JSON.parse(raw) as Record<string, CharacterRelation[]>)
      : {};
    const existing = Array.isArray(map[seriesKey]) ? map[seriesKey] : [];
    map[seriesKey] = mergeCharacterRelations(existing, incoming, 25);

    // Keep storage bounded to the 30 most recently updated series
    const keys = Object.keys(map);
    if (keys.length > 30) {
      delete map[keys[0]];
    }
    localStorage.setItem(SERIES_GLOSSARY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Builds compact rolling story context from preceding translated pages (0 .. targetIndex - 1)
 * and the persisted series glossary so AI keeps pronouns and plot tone consistent.
 */
export function buildStoryContextForPage(
  pages: MangaPageItem[],
  targetIndex: number,
  meta: ChapterMeta | null,
  seriesGlossary: CharacterRelation[]
): StoryContextPayload {
  const precedingPages = pages.slice(0, Math.max(0, targetIndex));
  const donePreceding = precedingPages.filter((p) => p.status === 'done');

  let glossary = [...seriesGlossary];
  const summaries: string[] = [];

  for (const p of donePreceding) {
    if (p.contextUpdate?.characterRelations?.length) {
      glossary = mergeCharacterRelations(glossary, p.contextUpdate.characterRelations);
    }
    if (p.contextUpdate?.sceneSummary?.trim()) {
      summaries.push(`Tr.${p.index + 1}: ${p.contextUpdate.sceneSummary.trim()}`);
    }
  }

  const rollingSummary = summaries.slice(-MAX_SUMMARY_PAGES).join(' → ');

  const recentDialogues = donePreceding
    .slice(-MAX_RECENT_DIALOGUE_PAGES)
    .map((p) => {
      const lines = [...p.bubbles]
        .filter((b) => !b.hidden && b.regionType !== 'sfx' && b.translatedText.trim())
        .sort((a, b) => a.box_2d[0] - b.box_2d[0])
        .slice(0, MAX_LINES_PER_PAGE)
        .map((b) => b.translatedText.replace(/\s+/g, ' ').trim());

      return {
        pageNumber: p.index + 1,
        lines,
      };
    })
    .filter((entry) => entry.lines.length > 0);

  return {
    chapterTitle: meta?.title,
    pageNumber: targetIndex + 1,
    totalPages: pages.length,
    ...(rollingSummary ? { rollingSummary } : {}),
    ...(glossary.length > 0 ? { characterGlossary: glossary } : {}),
    ...(recentDialogues.length > 0 ? { recentDialogues } : {}),
  };
}
