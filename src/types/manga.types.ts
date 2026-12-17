import type { GalleryLanguage } from './nhentai.types.ts';

export type BubbleRegionType = 'bubble' | 'narration' | 'sfx';

export interface CharacterRelation {
  pair: string;
  pronouns: string;
  note?: string;
}

export interface PageContextUpdate {
  sceneSummary?: string;
  characterRelations?: CharacterRelation[];
}

export interface StoryContextPayload {
  chapterTitle?: string;
  pageNumber?: number;
  totalPages?: number;
  rollingSummary?: string;
  characterGlossary?: CharacterRelation[];
  recentDialogues?: Array<{
    pageNumber: number;
    lines: string[];
  }>;
}

export interface SpeechBubble {
  id: string;
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] (0..1000)
  originalText: string;
  translatedText: string;
  regionType: BubbleRegionType;
  isDarkBackground: boolean;
  fillColor?: string;
  textColor?: string;
  fontScale?: number;
  offsetX?: number;
  offsetY?: number;
  hidden?: boolean;
  /** Manual layout box [ymin, xmin, ymax, xmax] (0..1000); overrides all automatic placement. */
  customBox?: [number, number, number, number];
  /** Always paint an opaque background (covers leftover original text). */
  forceSolid?: boolean;
  fillColorOverride?: string;
  textColorOverride?: string;
  isManual?: boolean;
}

export type PageTranslationStatus = 'idle' | 'queued' | 'translating' | 'done' | 'error';

export interface MangaPageItem {
  id: string;
  index: number;
  originalUrl: string;
  displayUrl: string;
  referer: string;
  status: PageTranslationStatus;
  bubbles: SpeechBubble[];
  errorMessage?: string;
  usedModel?: string;
  tokensUsed?: number;
  contextUpdate?: PageContextUpdate;
  isDemo?: boolean;
  demoFallbackBubbles?: SpeechBubble[];
}

export type MangaFontStyle = 'manga-hand' | 'clean-viet' | 'modern-bold';

export type GeminiModelOption = string;

export type ReaderViewMode = 'translated' | 'original' | 'split';

export type ReadingLayoutMode = 'paged' | 'scroll';

export interface TranslatorSettings {
  apiKey: string;
  model: GeminiModelOption;
  sourceLanguage: string;
  fontStyle: MangaFontStyle;
  fontScale: number;
  includeSfx: boolean;
  contextHint: string;
  webpOnly: boolean;
  readingLayout: ReadingLayoutMode;
  nhentaiApiKey: string;
  nhentaiApiBase: string;
  blacklistedTags: string[];
}

export interface ChapterMeta {
  title: string;
  sourceUrl: string;
  referer: string;
  strategy: string;
  isDemo?: boolean;
  filteredWebpCount?: number;
  lastPageIndex?: number;
  galleryId?: number;
  coverUrl?: string;
  language?: GalleryLanguage;
  artists?: string[];
}
