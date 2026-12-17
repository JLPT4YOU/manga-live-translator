import type { MangaFontStyle, SpeechBubble } from '../types/manga.types.ts';
import type { Box2D } from './bubbleLobePartition.ts';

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
 * When `refinedBox` is available from pixel-level bubble segmentation, positions text
 * directly inside the verified safe core of that speech bubble / lobe.
 */
export function computeBubbleLayout(
  bubble: SpeechBubble,
  renderedWidthPx: number,
  renderedHeightPx: number,
  globalFontScale = 1,
  refinedBox?: Box2D
): ComputedBubbleLayout {
  let top: number;
  let left: number;
  let height: number;
  let width: number;

  const manual = bubble.customBox;
  if (manual || refinedBox) {
    const [ymin, xmin, ymax, xmax] = (manual || refinedBox)!;
    top = Math.max(0, ymin / 10);
    left = Math.max(0, xmin / 10);
    height = Math.min(100 - top, Math.max(2.4, (ymax - ymin) / 10));
    width = Math.min(100 - left, Math.max(3.2, (xmax - xmin) / 10));
  } else {
    const [ymin, xmin, ymax, xmax] = bubble.box_2d;
    top = Math.max(0, (ymin - 6) / 10);
    left = Math.max(0, (xmin - 6) / 10);
    height = Math.min(100 - top, (ymax - ymin + 12) / 10);
    width = Math.min(100 - left, (xmax - xmin + 12) / 10);

    const rawAspect = height / Math.max(width, 0.5);
    if (bubble.regionType === 'bubble' && rawAspect > 1.25 && width < 16) {
      const extraWidth = Math.min(4.5, Math.max(1.8, (height - width) * 0.24));
      left = Math.max(0, left - extraWidth / 2);
      width = Math.min(100 - left, width + extraWidth);
    }
  }

  if (!manual) {
    top = Math.max(0, Math.min(98, top + (bubble.offsetY || 0)));
    left = Math.max(0, Math.min(98, left + (bubble.offsetX || 0)));
  }

  const pageW = renderedWidthPx || 720;
  const pageH = renderedHeightPx || 1020;
  const safeW = Math.max(38, (width / 100) * pageW);
  const safeH = Math.max(24, (height / 100) * pageH);

  // Cap effective height relative to width so tall Japanese vertical ovals don't over-inflate font size
  const effectiveH = Math.min(safeH, Math.max(safeW * 1.48, pageH * 0.055));
  const charCount = Math.max(4, bubble.translatedText.length);
  const usableArea = safeW * effectiveH * 0.68;
  const estimatedSize = Math.sqrt(usableArea / charCount) * 1.5;

  const responsiveMax = Math.max(21, Math.min(31, pageW * 0.0385));
  const maxAllowedByBox = Math.min(responsiveMax, safeH * 0.6, safeW * 0.42);
  const minBase = Math.max(14, Math.min(16.5, pageW * 0.022));
  const baseFontPx = Math.max(minBase, Math.min(maxAllowedByBox, estimatedSize));
  const fontSizePx = Number((baseFontPx * (bubble.fontScale || 1) * globalFontScale).toFixed(1));

  const borderRadius =
    bubble.regionType === 'narration'
      ? '4px'
      : bubble.regionType === 'sfx'
        ? '8px'
        : '12px';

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
