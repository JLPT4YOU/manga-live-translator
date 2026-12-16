export interface DetectedSpeechBubble {
  id: string;
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0..1000
  originalText: string;
  translatedText: string;
  regionType: 'bubble' | 'narration' | 'sfx';
  isDarkBackground: boolean;
}

export interface TranslatePageOptions {
  imageBase64: string;
  mimeType: string;
  apiKeys: string[];
  model: string;
  sourceLanguage: string;
  includeSfx: boolean;
  contextHint?: string;
}

export interface TranslatePageResult {
  bubbles: DetectedSpeechBubble[];
  usedModel: string;
  tokensUsed: number;
}

const FALLBACK_VISION_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3.6-flash',
];

const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    bubbles: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          box_2d: {
            type: 'ARRAY',
            description:
              'Tight 2D bounding box [ymin, xmin, ymax, xmax] from 0 to 1000 covering ONLY the original text characters inside the speech bubble or narration box (do NOT include the black outline border or tail of the bubble).',
            items: { type: 'INTEGER' },
          },
          originalText: {
            type: 'STRING',
            description: 'Exact original text inside this single speech bubble or box.',
          },
          translatedText: {
            type: 'STRING',
            description:
              'Natural, expressive Vietnamese manga dialogue translation matching character tone, emotion, and pronouns.',
          },
          regionType: {
            type: 'STRING',
            enum: ['bubble', 'narration', 'sfx'],
          },
          isDarkBackground: {
            type: 'BOOLEAN',
            description: 'True if original text is light-colored on a dark/black background.',
          },
        },
        required: ['box_2d', 'originalText', 'translatedText', 'regionType', 'isDarkBackground'],
      },
    },
  },
  required: ['bubbles'],
};

export async function translateMangaPageWithGemini(
  opts: TranslatePageOptions
): Promise<TranslatePageResult> {
  const { imageBase64, mimeType, apiKeys, model, sourceLanguage, includeSfx, contextHint } = opts;

  const langLabel =
    sourceLanguage === 'auto'
      ? 'tự động nhận diện (Nhật / Anh / Hàn / Trung)'
      : sourceLanguage;

  const sfxInstruction = includeSfx
    ? 'Bao gồm cả chữ hiệu ứng âm thanh (sfx) quan trọng nếu dễ đọc.'
    : 'BỎ QUA các chữ hiệu ứng âm thanh nghệ thuật (SFX) vẽ đè lên nhân vật; chỉ tập trung vào bong bóng hội thoại (bubble) và khung dẫn chuyện (narration).';

  const prompt = `Bạn là biên tập viên dịch truyện Manga / Manhwa / Manhua chuyên nghiệp sang Tiếng Việt.
Ngôn ngữ gốc: ${langLabel}.
${contextHint ? `Bối cảnh truyện / ghi chú thêm: ${contextHint}` : ''}

Nhiệm vụ:
1. Quét toàn bộ trang truyện và phát hiện TẤT CẢ các cụm chữ hội thoại trong bong bóng thoại (bubble) và khung dẫn chuyện (narration). ${sfxInstruction}
2. Mỗi bong bóng thoại tách riêng thành 1 phần tử độc lập (KHÔNG gộp 2 bong bóng rời nhau làm 1).
3. Toạ độ box_2d theo chuẩn [ymin, xmin, ymax, xmax] trên thang 0..1000, bao SÁT vùng chữ gốc bên trong lòng bong bóng thoại (KHÔNG ăn lẹm vào đường viền đen của bong bóng để khi phủ màu nền lên sẽ giữ nguyên khung viền đẹp).
4. Dịch sang Tiếng Việt tự nhiên, giàu cảm xúc đúng văn phong truyện tranh (chọn đại từ xưng hô phù hợp biểu cảm & mối quan hệ nhân vật trên trang: cậu - tớ, anh - em, ta - ngươi, mày - tao, đại ca, tiền bối...). Giữ câu gọn gàng để vừa khít khung thoại.`;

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
            temperature: 0.2,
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

        const isRetryable = res.status === 429 || res.status === 503 || res.status === 401 || res.status === 403;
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
          originalText: string;
          translatedText: string;
          regionType: 'bubble' | 'narration' | 'sfx';
          isDarkBackground: boolean;
        }>;
      };

      const bubbles = (parsed.bubbles || [])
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
            originalText: b.originalText.trim(),
            translatedText: b.translatedText.trim(),
            regionType: b.regionType || 'bubble',
            isDarkBackground: Boolean(b.isDarkBackground),
          };
        });

      return { bubbles, usedModel: candidateModel, tokensUsed };
    }
  }

  throw new Error(lastErrorMessage);
}
