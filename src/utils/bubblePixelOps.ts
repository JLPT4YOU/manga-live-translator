import { computeRoiWallDistance, type BoundingRect, type Box2D } from './bubbleLobePartition.ts';

export interface SampledPaperColor {
  r: number;
  g: number;
  b: number;
  lum: number;
  isDark: boolean;
  fillColor: string;
  textColor: string;
}

export function ensureContrastingTextColor(bgCss: string, fallbackDark = false): string {
  let r = fallbackDark ? 20 : 255;
  let g = fallbackDark ? 22 : 255;
  let b = fallbackDark ? 31 : 255;

  const rgbMatch = bgCss.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    r = Number(rgbMatch[1]);
    g = Number(rgbMatch[2]);
    b = Number(rgbMatch[3]);
  } else {
    const hexMatch = bgCss.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hexMatch) {
      const hex = hexMatch[1];
      if (hex.length === 3) {
        r = parseInt(hex[0] + hex[0], 16);
        g = parseInt(hex[1] + hex[1], 16);
        b = parseInt(hex[2] + hex[2], 16);
      } else {
        r = parseInt(hex.slice(0, 2), 16);
        g = parseInt(hex.slice(2, 4), 16);
        b = parseInt(hex.slice(4, 6), 16);
      }
    }
  }

  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return lum >= 135 ? '#0F172A' : '#F8FAFC';
}

export function samplePaperColorInBox(
  rgba: Uint8ClampedArray,
  lum: Uint8Array,
  gw: number,
  gh: number,
  box: Box2D,
  hintDark: boolean
): SampledPaperColor {
  const ymin = Math.max(0, box[0] - 15);
  const xmin = Math.max(0, box[1] - 15);
  const ymax = Math.min(1000, box[2] + 15);
  const xmax = Math.min(1000, box[3] + 15);

  const x0 = Math.max(0, Math.floor((xmin / 1000) * gw));
  const x1 = Math.min(gw - 1, Math.ceil((xmax / 1000) * gw));
  const y0 = Math.max(0, Math.floor((ymin / 1000) * gh));
  const y1 = Math.min(gh - 1, Math.ceil((ymax / 1000) * gh));

  const samples: Array<{ r: number; g: number; b: number; l: number }> = [];
  const stepX = Math.max(1, Math.floor((x1 - x0) / 14));
  const stepY = Math.max(1, Math.floor((y1 - y0) / 14));

  for (let y = y0; y <= y1; y += stepY) {
    for (let x = x0; x <= x1; x += stepX) {
      const idx = y * gw + x;
      const p = idx * 4;
      samples.push({ r: rgba[p], g: rgba[p + 1], b: rgba[p + 2], l: lum[idx] });
    }
  }

  if (samples.length === 0) {
    const fillColor = hintDark ? '#14161F' : '#FFFFFF';
    return {
      r: hintDark ? 20 : 255,
      g: hintDark ? 22 : 255,
      b: hintDark ? 31 : 255,
      lum: hintDark ? 22 : 255,
      isDark: hintDark,
      fillColor,
      textColor: ensureContrastingTextColor(fillColor, hintDark),
    };
  }

  samples.sort((a, b) => a.l - b.l);
  const p50 = samples[Math.floor(samples.length * 0.5)].l;
  const p55 = samples[Math.floor(samples.length * 0.55)].l;
  const p75 = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.75))].l;

  const isDark = p75 < 135 && (hintDark ? p55 < 115 : p50 < 85);
  const chosen =
    samples[
      isDark
        ? Math.floor(samples.length * 0.1)
        : Math.min(samples.length - 1, Math.floor(samples.length * 0.92))
    ];
  const fillColor = `rgb(${chosen.r}, ${chosen.g}, ${chosen.b})`;

  return {
    r: chosen.r,
    g: chosen.g,
    b: chosen.b,
    lum: chosen.l,
    isDark,
    fillColor,
    textColor: ensureContrastingTextColor(fillColor, isDark),
  };
}

export function matchesPaperBackground(
  rgba: Uint8ClampedArray,
  lumVal: number,
  p4: number,
  paper: SampledPaperColor
): boolean {
  if (paper.isDark) {
    if (lumVal > Math.min(72, paper.lum + 40)) return false;
    return (
      Math.max(
        Math.abs(rgba[p4] - paper.r),
        Math.abs(rgba[p4 + 1] - paper.g),
        Math.abs(rgba[p4 + 2] - paper.b)
      ) <= 55
    );
  }
  if (lumVal < Math.max(185, paper.lum - 32)) return false;
  return (
    Math.max(
      Math.abs(rgba[p4] - paper.r),
      Math.abs(rgba[p4 + 1] - paper.g),
      Math.abs(rgba[p4 + 2] - paper.b)
    ) <= 58
  );
}

/**
 * Fills the enclosed interior of a verified speech bubble (`eraseDist >= 1.8`) with a
 * vertically-smoothed per-scanline paper color sampled ONLY from non-wall, non-glyph clean
 * background pixels. Keeps cropped image edges clean while protecting outer black borders.
 */
export function fillClosedBubbleInterior(
  srcRgba: Uint8ClampedArray,
  lum: Uint8Array,
  outRgba: Uint8ClampedArray,
  enclosedRoi: Uint8Array,
  wallMaskRoi: Uint8Array,
  rect: BoundingRect,
  gw: number,
  gh: number,
  paper: SampledPaperColor
): Float32Array {
  const rw = rect.x1 - rect.x0 + 1;
  const rh = rect.y1 - rect.y0 + 1;

  const eraseDist = computeRoiWallDistance(enclosedRoi, rw, rh, {
    top: rect.y0 > 0,
    bottom: rect.y1 < gh - 1,
    left: rect.x0 > 0,
    right: rect.x1 < gw - 1,
  });
  const layoutDist = computeRoiWallDistance(enclosedRoi, rw, rh, {
    top: true,
    bottom: true,
    left: true,
    right: true,
  });

  const rawR = new Uint8Array(rh);
  const rawG = new Uint8Array(rh);
  const rawB = new Uint8Array(rh);
  const rowHasColor = new Uint8Array(rh);
  const rowSamples = new Int32Array(rw);

  for (let ly = 0; ly < rh; ly += 1) {
    const rowOff = ly * rw;
    const gyOff = (rect.y0 + ly) * gw + rect.x0;
    let count = 0;
    for (let lx = 0; lx < rw; lx += 1) {
      const lIdx = rowOff + lx;
      if (!enclosedRoi[lIdx] || wallMaskRoi[lIdx] || eraseDist[lIdx] < 1.8) continue;
      const gIdx = gyOff + lx;
      if (!matchesPaperBackground(srcRgba, lum[gIdx], gIdx * 4, paper)) continue;
      rowSamples[count++] = (lum[gIdx] << 21) | lx;
    }
    if (count > 0) {
      rowSamples.subarray(0, count).sort();
      const pick = paper.isDark
        ? Math.floor(count * 0.1)
        : Math.min(count - 1, Math.floor(count * 0.9));
      const lx = rowSamples[pick] & 0x1fffff;
      const p4 = (gyOff + lx) * 4;
      rawR[ly] = srcRgba[p4];
      rawG[ly] = srcRgba[p4 + 1];
      rawB[ly] = srcRgba[p4 + 2];
      rowHasColor[ly] = 1;
    } else {
      rawR[ly] = paper.r;
      rawG[ly] = paper.g;
      rawB[ly] = paper.b;
    }
  }

  let lastValid = -1;
  for (let ly = 0; ly < rh; ly += 1) {
    if (rowHasColor[ly]) {
      lastValid = ly;
    } else if (lastValid >= 0) {
      rawR[ly] = rawR[lastValid];
      rawG[ly] = rawG[lastValid];
      rawB[ly] = rawB[lastValid];
      rowHasColor[ly] = 1;
    }
  }
  lastValid = -1;
  for (let ly = rh - 1; ly >= 0; ly -= 1) {
    if (rowHasColor[ly]) {
      lastValid = ly;
    } else if (lastValid >= 0) {
      rawR[ly] = rawR[lastValid];
      rawG[ly] = rawG[lastValid];
      rawB[ly] = rawB[lastValid];
    }
  }

  for (let ly = 0; ly < rh; ly += 1) {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let cnt = 0;
    for (let dy = -2; dy <= 2; dy += 1) {
      const ny = ly + dy;
      if (ny < 0 || ny >= rh) continue;
      sr += rawR[ny];
      sg += rawG[ny];
      sb += rawB[ny];
      cnt += 1;
    }
    const fillR = Math.round(sr / cnt);
    const fillG = Math.round(sg / cnt);
    const fillB = Math.round(sb / cnt);
    const rowOff = ly * rw;
    const gyOff = (rect.y0 + ly) * gw + rect.x0;
    for (let lx = 0; lx < rw; lx += 1) {
      const lIdx = rowOff + lx;
      if (enclosedRoi[lIdx] && eraseDist[lIdx] >= 1.8) {
        const p4 = (gyOff + lx) * 4;
        outRgba[p4] = fillR;
        outRgba[p4 + 1] = fillG;
        outRgba[p4 + 2] = fillB;
        outRgba[p4 + 3] = 255;
      }
    }
  }

  return layoutDist;
}
