import type { SpeechBubble } from '../types/manga.types.ts';

interface RgbSample {
  r: number;
  g: number;
  b: number;
  lum: number;
}

/**
 * Samples pixel colors from the rendered manga page inside each detected text region
 * to pick the exact speech bubble background fill color (ignoring ink strokes).
 */
export function enrichBubblesWithSampledColors(
  img: HTMLImageElement,
  bubbles: SpeechBubble[]
): SpeechBubble[] {
  if (!img.naturalWidth || !img.naturalHeight || bubbles.length === 0) {
    return bubbles;
  }

  try {
    const scale = Math.min(1, 700 / img.naturalWidth);
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return bubbles;

    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height).data;

    return bubbles.map((bubble) => {
      if (bubble.fillColor && bubble.textColor) return bubble;
      const { fillColor, textColor } = sampleSingleBubbleColor(
        imageData,
        width,
        height,
        bubble.box_2d,
        bubble.isDarkBackground
      );
      return {
        ...bubble,
        fillColor,
        textColor,
      };
    });
  } catch {
    // Fallback if canvas is tainted or unavailable
    return bubbles.map((b) => ({
      ...b,
      fillColor: b.isDarkBackground ? '#14161F' : '#FFFFFF',
      textColor: b.isDarkBackground ? '#F8FAFC' : '#0F172A',
    }));
  }
}

function sampleSingleBubbleColor(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  box: [number, number, number, number],
  hintDark: boolean
): { fillColor: string; textColor: string } {
  const [ymin, xmin, ymax, xmax] = box;
  const x0 = Math.max(0, Math.floor((xmin / 1000) * width));
  const x1 = Math.min(width - 1, Math.ceil((xmax / 1000) * width));
  const y0 = Math.max(0, Math.floor((ymin / 1000) * height));
  const y1 = Math.min(height - 1, Math.ceil((ymax / 1000) * height));

  const samples: RgbSample[] = [];
  const stepX = Math.max(1, Math.floor((x1 - x0) / 10));
  const stepY = Math.max(1, Math.floor((y1 - y0) / 10));

  for (let y = y0; y <= y1; y += stepY) {
    for (let x = x0; x <= x1; x += stepX) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      samples.push({ r, g, b, lum });
    }
  }

  if (samples.length === 0) {
    return {
      fillColor: hintDark ? '#14161F' : '#FFFFFF',
      textColor: hintDark ? '#F8FAFC' : '#0F172A',
    };
  }

  samples.sort((a, b) => a.lum - b.lum);

  // Pick 78th percentile for light bubbles (skips dark text strokes)
  // or 22nd percentile for dark bubbles (skips white text strokes)
  const targetIdx = hintDark
    ? Math.floor(samples.length * 0.22)
    : Math.min(samples.length - 1, Math.floor(samples.length * 0.78));

  const chosen = samples[targetIdx];
  const fillColor = `rgb(${chosen.r}, ${chosen.g}, ${chosen.b})`;
  const textColor = chosen.lum >= 138 ? '#0F172A' : '#F8FAFC';

  return { fillColor, textColor };
}
