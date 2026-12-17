import {
  buildMangaTranslationPrompt,
  deduplicateDetectedBubbles,
  GEMINI_RESPONSE_SCHEMA,
} from './geminiPromptBuilder.ts';

export interface DetectedSpeechBubble {
  id: string;
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0..1000
  originalText: string;
  translatedText: string;
  regionType: 'bubble' | 'narration' | 'sfx';
  isDarkBackground: boolean;
}

export interface CharacterRelationHint {
  pair: string;
  pronouns: string;
  note?: string;
}

export interface PageContextUpdate {
  sceneSummary?: string;
  characterRelations?: CharacterRelationHint[];
}

export interface StoryContextInput {
  chapterTitle?: string;
  pageNumber?: number;
  totalPages?: number;
  rollingSummary?: string;
  characterGlossary?: CharacterRelationHint[];
  recentDialogues?: Array<{
    pageNumber: number;
    lines: string[];
  }>;
}

export interface TranslatePageOptions {
  imageBase64: string;
  mimeType: string;
  apiKeys: string[];
  model: string;
  sourceLanguage: string;
  includeSfx: boolean;
  contextHint?: string;
  storyContext?: StoryContextInput;
}

export interface TranslatePageResult {
  bubbles: DetectedSpeechBubble[];
  usedModel: string;
  tokensUsed: number;
  contextUpdate?: PageContextUpdate;
}

const FALLBACK_VISION_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3.6-flash',
];

export async function translateMangaPageWithGemini(
  opts: TranslatePageOptions
): Promise<TranslatePageResult> {
  const {
    imageBase64,
    mimeType,
    apiKeys,
    model,
    sourceLanguage,
    includeSfx,
    contextHint,
    storyContext,
  } = opts;

  const prompt = buildMangaTranslationPrompt({
    sourceLanguage,
    includeSfx,
    contextHint,
    storyContext,
  });

  const primaryModel = (model || 'gemini-3.5-flash-lite').trim();
  const candidates = [
    primaryModel,
    ...FALLBACK_VISION_MODELS.filter((m) => m !== primaryModel),
  ];

  let lastErrorMessage = 'Không thể kết nối tới Gemini Vision API.';

  for (let mIdx = 0; mIdx < candidates.length; mIdx += 1) {
    const candidateModel = candidates[mIdx];

    for (let kIdx = 0; kIdx < apiKeys.length; kIdx += 1) {
      const candidateKey = apiKeys[kIdx];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        candidateModel
      )}:generateContent?key=${encodeURIComponent(candidateKey)}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                { inlineData: { mimeType, data: imageBase64 } },
                { text: prompt },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.15,
            responseMimeType: 'application/json',
            responseSchema: GEMINI_RESPONSE_SCHEMA,
          },
        }),
        signal: AbortSignal.timeout(45000),
      });

      if (!res.ok) {
        const errText = await res.text();
        let detail = errText;
        try {
          const parsedErr = JSON.parse(errText) as { error?: { message?: string } };
          if (parsedErr.error?.message) detail = parsedErr.error.message;
        } catch {
          // keep raw text
        }
        lastErrorMessage = `Gemini API (${candidateModel}, key #${kIdx + 1}) lỗi ${res.status}: ${detail}`;

        const isRetryable =
          res.status === 429 || res.status === 503 || res.status === 401 || res.status === 403;
        const hasMoreKeys = kIdx < apiKeys.length - 1;
        const hasMoreModels = mIdx < candidates.length - 1;

        if (isRetryable && (hasMoreKeys || hasMoreModels)) {
          continue;
        }
        throw new Error(lastErrorMessage);
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
        usageMetadata?: {
          totalTokenCount?: number;
        };
      };

      const rawJsonText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      const tokensUsed = data.usageMetadata?.totalTokenCount || 0;
      if (!rawJsonText) {
        return { bubbles: [], usedModel: candidateModel, tokensUsed };
      }

      const parsed = JSON.parse(rawJsonText) as {
        bubbles?: Array<{
          box_2d: number[];
          originalText?: string;
          translatedText?: string;
          regionType?: 'bubble' | 'narration' | 'sfx';
          isDarkBackground?: boolean;
        }>;
        contextUpdate?: {
          sceneSummary?: string;
          characterRelations?: Array<{
            pair?: string;
            pronouns?: string;
            note?: string;
          }>;
        };
      };

      const rawBubbles: DetectedSpeechBubble[] = (parsed.bubbles || [])
        .filter((b) => Array.isArray(b.box_2d) && b.box_2d.length === 4 && b.translatedText?.trim())
        .map((b, idx) => {
          const [y1, x1, y2, x2] = b.box_2d.map((n) => Math.max(0, Math.min(1000, Math.round(n))));
          return {
            id: `bubble-${idx}-${Date.now()}`,
            box_2d: [Math.min(y1, y2), Math.min(x1, x2), Math.max(y1, y2), Math.max(x1, x2)] as [
              number,
              number,
              number,
              number,
            ],
            originalText: (b.originalText || '').trim(),
            translatedText: b.translatedText!.trim(),
            regionType: b.regionType || 'bubble',
            isDarkBackground: Boolean(b.isDarkBackground),
          };
        });

      const bubbles = deduplicateDetectedBubbles(rawBubbles);

      const cleanRelations = (parsed.contextUpdate?.characterRelations || [])
        .filter((r) => r.pair?.trim() && r.pronouns?.trim())
        .map((r) => ({
          pair: r.pair!.trim(),
          pronouns: r.pronouns!.trim(),
          ...(r.note?.trim() ? { note: r.note.trim() } : {}),
        }));

      const sceneSummary = parsed.contextUpdate?.sceneSummary?.trim();
      const contextUpdate =
        sceneSummary || cleanRelations.length > 0
          ? {
              ...(sceneSummary ? { sceneSummary } : {}),
              ...(cleanRelations.length > 0 ? { characterRelations: cleanRelations } : {}),
            }
          : undefined;

      return { bubbles, usedModel: candidateModel, tokensUsed, contextUpdate };
    }
  }

  throw new Error(lastErrorMessage);
}
