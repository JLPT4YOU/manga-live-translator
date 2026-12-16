import type { MangaFontStyle, SpeechBubble } from '../types/manga.types.ts';

export interface ComputedBubbleLayout {
  topPercent: number;
  leftPercent: number;
  widthPercent: number;
  heightPercent: number;
  fontSizePx: number;
  borderRadius: string;
}

/**
 * Computes responsive overlay coordinates and auto-fitted Vietnamese font size.
 * Gently widens ultra-narrow vertical Japanese text columns so horizontal Vietnamese words wrap cleanly.
 */
export function computeBubbleLayout(
  bubble: SpeechBubble,
  renderedWidthPx: number,
  renderedHeightPx: number
): ComputedBubbleLayout {
  const [ymin, xmin, ymax, xmax] = bubble.box_2d;

  // Small 3‰ breathing margin to cover stray ink serifs of original characters
  let top = Math.max(0, (ymin - 3) / 10);
  let left = Math.max(0, (xmin - 3) / 10);
  let height = Math.min(100 - top, (ymax - ymin + 6) / 10);
  let width = Math.min(100 - left, (xmax - xmin + 6) / 10);

  // If original text was a narrow vertical Japanese column, widen slightly inside the oval bubble
  const rawAspect = height / Math.max(width, 0.5);
  if (bubble.regionType === 'bubble' && rawAspect > 1.55 && width < 9.5) {
    const extraWidth = Math.min(2.6, (height - width) * 0.16);
    left = Math.max(0, left - extraWidth / 2);
    width = Math.min(100 - left, width + extraWidth);
  }

  top += bubble.offsetY || 0;
  left += bubble.offsetX || 0;

  const safeW = Math.max(36, (width / 100) * (renderedWidthPx || 720));
  const safeH = Math.max(24, (height / 100) * (renderedHeightPx || 1020));

  const charCount = Math.max(4, bubble.translatedText.length);
  const usableArea = safeW * safeH * 0.58;
  const estimatedSize = Math.sqrt(usableArea / charCount);

  const maxAllowedByBox = Math.min(22, safeH * 0.44, safeW * 0.28);
  const baseFontPx = Math.max(9.5, Math.min(maxAllowedByBox, estimatedSize));
  const fontSizePx = Number((baseFontPx * (bubble.fontScale || 1)).toFixed(1));

  const borderRadius =
    bubble.regionType === 'narration'
      ? '4px'
      : bubble.regionType === 'sfx'
        ? '8px'
        : '42%';

  return {
    topPercent: top,
    leftPercent: left,
    widthPercent: width,
    heightPercent: height,
    fontSizePx,
    borderRadius,
  };
}

export function getFontFamilyCss(style: MangaFontStyle): string {
  switch (style) {
    case 'manga-hand':
      return '"Patrick Hand", "Be Vietnam Pro", sans-serif';
    case 'modern-bold':
      return '"Plus Jakarta Sans", "Be Vietnam Pro", sans-serif';
    case 'clean-viet':
    default:
      return '"Be Vietnam Pro", sans-serif';
  }
}
