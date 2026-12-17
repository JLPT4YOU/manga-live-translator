import type { DetectedSpeechBubble, StoryContextInput } from './geminiVision.ts';

export const GEMINI_RESPONSE_SCHEMA = {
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
              'Full 2D bounding box [ymin, xmin, ymax, xmax] (0..1000) enclosing ALL characters, vertical columns, furigana, and punctuation (…, !, ?) of originalText from topmost stroke to bottommost stroke and leftmost column to rightmost column inside this bubble/lobe (stay inside the black bubble border).',
            items: { type: 'INTEGER' },
          },
          originalText: {
            type: 'STRING',
            description:
              'Complete original text inside this single speech bubble, single lobe of a joined bubble, or narration box.',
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
    contextUpdate: {
      type: 'OBJECT',
      description:
        'Brief story-memory update from this page to keep pronouns and plot consistent across subsequent pages.',
      properties: {
        sceneSummary: {
          type: 'STRING',
          description:
            'One short Vietnamese sentence (<= 20 words) summarizing the key event or conversation on this page.',
        },
        characterRelations: {
          type: 'ARRAY',
          description:
            'Only newly introduced or clarified character addressing/pronoun pairs on this page.',
          items: {
            type: 'OBJECT',
            properties: {
              pair: {
                type: 'STRING',
                description: 'Speaker pair or character role, e.g. "Kuro ↔ Yuki" or "Nam chính ↔ Sư phụ".',
              },
              pronouns: {
                type: 'STRING',
                description: 'Consistent Vietnamese pronoun pair, e.g. "tôi - cậu", "con - thầy", "ta - ngươi".',
              },
              note: {
                type: 'STRING',
                description: 'Optional short tone note (<= 8 words).',
              },
            },
            required: ['pair', 'pronouns'],
          },
        },
      },
    },
  },
  required: ['bubbles'],
};

export function formatStoryContextBlock(storyContext?: StoryContextInput): string {
  if (!storyContext) return '';

  const sections: string[] = [];

  if (storyContext.chapterTitle || storyContext.pageNumber) {
    const pos =
      storyContext.pageNumber && storyContext.totalPages
        ? `Trang ${storyContext.pageNumber}/${storyContext.totalPages}`
        : storyContext.pageNumber
          ? `Trang ${storyContext.pageNumber}`
          : '';
    const header = [storyContext.chapterTitle, pos].filter(Boolean).join(' • ');
    if (header) sections.push(`- Chương / Vị trí: ${header}`);
  }

  if (storyContext.characterGlossary && storyContext.characterGlossary.length > 0) {
    const glossaryLines = storyContext.characterGlossary
      .slice(0, 18)
      .map((item) => `  • ${item.pair}: "${item.pronouns}"${item.note ? ` (${item.note})` : ''}`)
      .join('\n');
    sections.push(`- Sổ tay xưng hô đã thiết lập (BẮT BUỘC giữ nhất quán):\n${glossaryLines}`);
  }

  if (storyContext.rollingSummary?.trim()) {
    sections.push(`- Diễn biến mạch truyện trước đó: ${storyContext.rollingSummary.trim()}`);
  }

  if (storyContext.recentDialogues && storyContext.recentDialogues.length > 0) {
    const dialogueText = storyContext.recentDialogues
      .map((d) => `  [Trang ${d.pageNumber}]: ${d.lines.join(' | ')}`)
      .join('\n');
    sections.push(`- Hội thoại liền trước (để nối mạch & giữ đúng ngôi xưng):\n${dialogueText}`);
  }

  if (sections.length === 0) return '';
  return `\n=== BỘ NHỚ MẠCH TRUYỆN & XƯNG HÔ ===\n${sections.join('\n')}\n====================================\n`;
}

export function buildMangaTranslationPrompt(opts: {
  sourceLanguage: string;
  includeSfx: boolean;
  contextHint?: string;
  storyContext?: StoryContextInput;
}): string {
  const langLabel =
    opts.sourceLanguage === 'auto'
      ? 'tự động nhận diện (Nhật / Anh / Hàn / Trung)'
      : opts.sourceLanguage;

  const sfxInstruction = opts.includeSfx
    ? 'Bao gồm cả chữ hiệu ứng âm thanh (sfx) quan trọng nếu dễ đọc.'
    : 'BỎ QUA các chữ hiệu ứng âm thanh nghệ thuật (SFX) vẽ đè lên nhân vật; chỉ tập trung vào bong bóng hội thoại (bubble) và khung dẫn chuyện (narration).';

  const storyContextBlock = formatStoryContextBlock(opts.storyContext);

  return `Bạn là biên tập viên dịch truyện Manga / Manhwa / Manhua chuyên nghiệp sang Tiếng Việt.
Ngôn ngữ gốc: ${langLabel}.
${opts.contextHint ? `Ghi chú thể loại / xưng hô từ người đọc: ${opts.contextHint}` : ''}
${storyContextBlock}
Nhiệm vụ:
1. Quét toàn bộ trang truyện và phát hiện TẤT CẢ các cụm chữ hội thoại trong bong bóng thoại (bubble) và khung dẫn chuyện (narration). ${sfxInstruction}
2. Phân tách bong bóng & bong bóng nhiều thuỳ (multi-lobe):
   - Mỗi bong bóng thoại rời nhau tách thành 1 phần tử độc lập.
   - Với bong bóng thoại ghép nhiều thuỳ/ngăn nối liền nhau (2–4 bầu thoại dính nhau): tách MỖI thuỳ có cụm chữ riêng thành 1 phần tử độc lập (theo thứ tự đọc phải sang trái, trên xuống dưới) và đặt box_2d đúng vào cụm chữ của thuỳ đó. KHÔNG tạo 2 phần tử trùng lên cùng một cụm chữ.
3. Toạ độ box_2d [ymin, xmin, ymax, xmax] (thang 0..1000) BẮT BUỘC BAO TRỌN 100% CHỮ GỐC:
   - Với chữ dọc tiếng Nhật/Trung (1 hoặc nhiều cột): ymin phải chạm đỉnh ký tự cao nhất, ymax phải kéo hết tới đáy ký tự hoặc dấu câu thấp nhất (…, !, ?), xmin..xmax phải bao trọn từ cột chữ trái nhất sang cột chữ phải nhất (kể cả furigana).
   - TUYỆT ĐỐI KHÔNG chỉ khoanh một phần cột chữ hoặc đặt lệch khung xuống khoảng trắng làm sót chữ gốc bên trên/bên dưới; đồng thời không ăn lẹm vào đường viền đen của bong bóng.
4. Dịch sang Tiếng Việt tự nhiên, giàu cảm xúc đúng văn phong truyện tranh và ĐỒNG BỘ MẠCH TRUYỆN:
   - BẮT BUỘC giữ nhất quán cặp đại từ xưng hô trong "Sổ tay xưng hô" và "Hội thoại liền trước" (chỉ đổi nếu trên trang có biến cố/chuyển biến quan hệ rõ rệt).
   - Quan sát biểu cảm, độ tuổi, vai vế trên trang và ngữ cảnh trang trước để xác định đúng ai đang nói với ai, câu nói nối tiếp từ trang trước, hoặc độc thoại nội tâm ("tôi" / "mình" / "ta").
   - Chọn văn phong đúng thể loại (học đường: cậu-tớ/mình-cậu; gia đình/tình cảm: anh-em/chị-em; giang hồ/bắt nạt: mày-tao; cổ trang/tu tiên: ta-ngươi/tại hạ-các hạ/sư huynh-sư muội). Giữ câu gọn gàng để vừa khít khung thoại.
5. Cập nhật ngắn gọn trường contextUpdate (1 câu tóm tắt sceneSummary <= 20 từ và chỉ thêm characterRelations nếu trang này có cặp nhân vật/xưng hô mới hoặc cần làm rõ).`;
}

export function deduplicateDetectedBubbles(
  bubbles: DetectedSpeechBubble[]
): DetectedSpeechBubble[] {
  const kept: DetectedSpeechBubble[] = [];

  for (const candidate of bubbles) {
    const [cy1, cx1, cy2, cx2] = candidate.box_2d;
    const cArea = Math.max(1, (cy2 - cy1) * (cx2 - cx1));
    if (cy2 - cy1 < 8 || cx2 - cx1 < 8) continue;

    let duplicateIdx = -1;
    for (let i = 0; i < kept.length; i += 1) {
      const existing = kept[i];
      const [ey1, ex1, ey2, ex2] = existing.box_2d;
      const eArea = Math.max(1, (ey2 - ey1) * (ex2 - ex1));

      const iy1 = Math.max(cy1, ey1);
      const ix1 = Math.max(cx1, ex1);
      const iy2 = Math.min(cy2, ey2);
      const ix2 = Math.min(cx2, ex2);

      if (iy2 <= iy1 || ix2 <= ix1) continue;
      const inter = (iy2 - iy1) * (ix2 - ix1);
      const iou = inter / (cArea + eArea - inter);
      const minCover = inter / Math.min(cArea, eArea);

      const normC = candidate.originalText.replace(/\s+/g, '');
      const normE = existing.originalText.replace(/\s+/g, '');
      const sameText =
        normC.length > 0 &&
        normE.length > 0 &&
        (normC === normE || normC.includes(normE) || normE.includes(normC));

      if (iou > 0.68 || (minCover > 0.85 && sameText)) {
        duplicateIdx = i;
        break;
      }
    }

    if (duplicateIdx === -1) {
      kept.push(candidate);
    } else {
      const prev = kept[duplicateIdx];
      if (candidate.originalText.length > prev.originalText.length) {
        const [py1, px1, py2, px2] = prev.box_2d;
        kept[duplicateIdx] = {
          ...candidate,
          box_2d: [Math.min(cy1, py1), Math.min(cx1, px1), Math.max(cy2, py2), Math.max(cx2, px2)],
        };
      } else {
        const [py1, px1, py2, px2] = prev.box_2d;
        kept[duplicateIdx] = {
          ...prev,
          box_2d: [Math.min(cy1, py1), Math.min(cx1, px1), Math.max(cy2, py2), Math.max(cx2, px2)],
        };
      }
    }
  }

  return kept;
}
