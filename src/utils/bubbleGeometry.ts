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
 * Computes responsive overlay coordinates and initial Vietnamese font size.
 * Gently widens narrow vertical Japanese text columns so horizontal Vietnamese words wrap cleanly
 * without shrinking font size unnecessarily.
 */
export function computeBubbleLayout(
  bubble: SpeechBubble,
  renderedWidthPx: number,
  renderedHeightPx: number,
  globalFontScale = 1
): ComputedBubbleLayout {
  const [ymin, xmin, ymax, xmax] = bubble.box_2d;

  let top = Math.max(0, (ymin - 4) / 10);
  let left = Math.max(0, (xmin - 4) / 10);
  let height = Math.min(100 - top, (ymax - ymin + 8) / 10);
  let width = Math.min(100 - left, (xmax - xmin + 8) / 10);

  // Widen narrow vertical columns inside speech bubbles so horizontal Vietnamese wraps cleanly
  const rawAspect = height / Math.max(width, 0.5);
  if (bubble.regionType === 'bubble' && rawAspect > 1.25 && width < 16) {
    const extraWidth = Math.min(4.5, Math.max(1.8, (height - width) * 0.24));
    left = Math.max(0, left - extraWidth / 2);
    width = Math.min(100 - left, width + extraWidth);
  }

  top += bubble.offsetY || 0;
  left += bubble.offsetX || 0;

  const safeW = Math.max(42, (width / 100) * (renderedWidthPx || 720));
  const safeH = Math.max(26, (height / 100) * (renderedHeightPx || 1020));

  const charCount = Math.max(4, bubble.translatedText.length);
  const usableArea = safeW * safeH * 0.74;
  const estimatedSize = Math.sqrt(usableArea / charCount);

  const maxAllowedByBox = Math.min(24, safeH * 0.5, safeW * 0.34);
  const baseFontPx = Math.max(10.5, Math.min(maxAllowedByBox, estimatedSize));
  const fontSizePx = Number((baseFontPx * (bubble.fontScale || 1) * globalFontScale).toFixed(1));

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
