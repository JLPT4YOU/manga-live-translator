export interface GeminiModelSpec {
  id: string;
  label: string;
  group: 'Gemini 3 Free (Khuyên dùng)' | 'Gemini 4 Free' | 'Gemini 2.5 Free (Ổn định)';
}

export const GEMINI_VISION_MODELS: GeminiModelSpec[] = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite (Free — Siêu nhanh, hạn mức cao nhất)',
    group: 'Gemini 3 Free (Khuyên dùng)',
  },
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash (Free — Mới nhất, hiểu ngữ cảnh sâu)',
    group: 'Gemini 3 Free (Khuyên dùng)',
  },
  {
    id: 'gemini-3.6-flash',
    label: 'Gemini 3.6 Flash (Free — Cân bằng tốc độ & chất lượng)',
    group: 'Gemini 3 Free (Khuyên dùng)',
  },
  {
    id: 'gemini-3.5-flash',
    label: 'Gemini 3.5 Flash (Free — Ổn định)',
    group: 'Gemini 3 Free (Khuyên dùng)',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Free — Thế hệ 4 tốc độ cao)',
    group: 'Gemini 4 Free',
  },
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash (Free — Cực kỳ ổn định)',
    group: 'Gemini 2.5 Free (Ổn định)',
  },
  {
    id: 'gemini-2.5-flash-lite',
    label: 'Gemini 2.5 Flash-Lite (Free — Nhẹ, tiết kiệm quota)',
    group: 'Gemini 2.5 Free (Ổn định)',
  },
];
