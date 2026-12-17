import type { BoundingRect, Box2D } from './bubbleLobePartition.ts';

export interface SampledPaperColor {
  r: number;
  g: number;
  b: number;
  lum: number;
  isDark: boolean;
  fillColor: string;
  textColor: string;
}

export function samplePaperColorInBox(
  rgba: Uint8ClampedArray,
  lum: Uint8Array,
  gw: number,
  gh: number,
  box: Box2D,
  hintDark: boolean
): SampledPaperColor {
  const [ymin, xmin, ymax, xmax] = box;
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
    return {
      r: hintDark ? 20 : 255,
      g: hintDark ? 22 : 255,
      b: hintDark ? 31 : 255,
      lum: hintDark ? 22 : 255,
      isDark: hintDark,
      fillColor: hintDark ? '#14161F' : '#FFFFFF',
      textColor: hintDark ? '#F8FAFC' : '#0F172A',
    };
  }

  samples.sort((a, b) => a.l - b.l);
  const p25 = samples[Math.floor(samples.length * 0.25)].l;
  const p50 = samples[Math.floor(samples.length * 0.5)].l;
  const p82 = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.82))].l;

  const isDark = hintDark ? p25 < 105 : p50 < 80 && p82 < 125;
  const chosen =
    samples[
      isDark
        ? Math.floor(samples.length * 0.16)
        : Math.min(samples.length - 1, Math.floor(samples.length * 0.85))
    ];

  return {
    r: chosen.r,
    g: chosen.g,
    b: chosen.b,
    lum: chosen.l,
    isDark,
    fillColor: `rgb(${chosen.r}, ${chosen.g}, ${chosen.b})`,
    textColor: chosen.l >= 138 ? '#0F172A' : '#F8FAFC',
  };
}

export function matchesPaperBackground(
  rgba: Uint8ClampedArray,
  lumVal: number,
  p4: number,
  paper: SampledPaperColor
): boolean {
  if (paper.isDark) {
    if (lumVal > Math.min(96, paper.lum + 50)) return false;
  } else if (lumVal < Math.max(162, paper.lum - 60)) {
    return false;
  }
  return (
    Math.max(
      Math.abs(rgba[p4] - paper.r),
      Math.abs(rgba[p4 + 1] - paper.g),
      Math.abs(rgba[p4 + 2] - paper.b)
    ) <= 72
  );
}

/**
 * Fallback cleaner for open/borderless text or SFX without a closed bubble outline.
 * Chains discrete character-sized ink islands while ignoring continuous panel/artwork lines.
 */
export function cleanOpenTextCluster(
  rgba: Uint8ClampedArray,
  lum: Uint8Array,
  gw: number,
  gh: number,
  box: Box2D,
  paper: SampledPaperColor,
  globalEraseMask: Uint8Array,
  fallbackRgb: Uint8Array
): Box2D {
  const [ymin, xmin, ymax, xmax] = box;
  const bx0 = Math.max(0, Math.floor((xmin / 1000) * gw));
  const bx1 = Math.min(gw - 1, Math.ceil((xmax / 1000) * gw));
  const by0 = Math.max(0, Math.floor((ymin / 1000) * gh));
  const by1 = Math.min(gh - 1, Math.ceil((ymax / 1000) * gh));

  const wx0 = Math.max(0, bx0 - Math.max(12, Math.round(gw * 0.045)));
  const wx1 = Math.min(gw - 1, bx1 + Math.max(12, Math.round(gw * 0.045)));
  const wy0 = Math.max(0, by0 - Math.max(24, Math.round(gh * 0.16)));
  const wy1 = Math.min(gh - 1, by1 + Math.max(24, Math.round(gh * 0.16)));
  const ww = wx1 - wx0 + 1;
  const wh = wy1 - wy0 + 1;

  const visited = new Uint8Array(ww * wh);
  const queue = new Int32Array(ww * wh);
  const maxCharW = Math.max(14, Math.round(gw * 0.11));
  const maxCharH = Math.max(14, Math.round(gh * 0.1));
  const maxCharArea = Math.max(60, Math.round(gw * gh * 0.0055));
  const seedPad = Math.max(4, Math.round(gw * 0.012));

  const islands: Array<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    pixels: number[];
    selected: boolean;
  }> = [];

  for (let ly = 0; ly < wh; ly += 1) {
    for (let lx = 0; lx < ww; lx += 1) {
      const lIdx = ly * ww + lx;
      if (visited[lIdx]) continue;
      const gIdx = (wy0 + ly) * gw + (wx0 + lx);
      if (matchesPaperBackground(rgba, lum[gIdx], gIdx * 4, paper)) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = lIdx;
      visited[lIdx] = 1;
      let ix0 = wx0 + lx;
      let ix1 = ix0;
      let iy0 = wy0 + ly;
      let iy1 = iy0;
      let touchesWindowEdge = false;
      const pixels: number[] = [];

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % ww;
        const cy = (cur - cx) / ww;
        const cgx = wx0 + cx;
        const cgy = wy0 + cy;
        pixels.push(cgy * gw + cgx);
        if (cgx < ix0) ix0 = cgx;
        if (cgx > ix1) ix1 = cgx;
        if (cgy < iy0) iy0 = cgy;
        if (cgy > iy1) iy1 = cgy;
        if (
          (cx === 0 && wx0 > 0) ||
          (cx === ww - 1 && wx1 < gw - 1) ||
          (cy === 0 && wy0 > 0) ||
          (cy === wh - 1 && wy1 < gh - 1)
        ) {
          touchesWindowEdge = true;
        }
        for (let dy = -1; dy <= 1; dy += 1) {
          const ny = cy + dy;
          if (ny < 0 || ny >= wh) continue;
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = cx + dx;
            if (nx < 0 || nx >= ww || (dx === 0 && dy === 0)) continue;
            const nLocal = ny * ww + nx;
            if (visited[nLocal]) continue;
            const nGlobal = (wy0 + ny) * gw + (wx0 + nx);
            if (!matchesPaperBackground(rgba, lum[nGlobal], nGlobal * 4, paper)) {
              visited[nLocal] = 1;
              queue[tail++] = nLocal;
            }
          }
        }
      }

      if (
        !touchesWindowEdge &&
        pixels.length <= maxCharArea &&
        ix1 - ix0 + 1 <= maxCharW &&
        iy1 - iy0 + 1 <= maxCharH
      ) {
        const selected =
          ix1 >= bx0 - seedPad &&
          ix0 <= bx1 + seedPad &&
          iy1 >= by0 - seedPad &&
          iy0 <= by1 + seedPad;
        islands.push({ x0: ix0, y0: iy0, x1: ix1, y1: iy1, pixels, selected });
      }
    }
  }

  const gapX = Math.max(6, Math.round(gw * 0.028));
  const gapY = Math.max(8, Math.round(gh * 0.042));
  let changed = true;
  while (changed) {
    changed = false;
    for (const a of islands) {
      if (!a.selected) continue;
      for (const b of islands) {
        if (b.selected) continue;
        if (
          Math.max(0, a.x0 - b.x1, b.x0 - a.x1) <= gapX &&
          Math.max(0, a.y0 - b.y1, b.y0 - a.y1) <= gapY
        ) {
          b.selected = true;
          changed = true;
        }
      }
    }
  }

  let ux0 = bx0;
  let uy0 = by0;
  let ux1 = bx1;
  let uy1 = by1;
  for (const isl of islands) {
    if (!isl.selected) continue;
    ux0 = Math.min(ux0, isl.x0);
    uy0 = Math.min(uy0, isl.y0);
    ux1 = Math.max(ux1, isl.x1);
    uy1 = Math.max(uy1, isl.y1);
    for (const gIdx of isl.pixels) {
      const px = gIdx % gw;
      const py = (gIdx - px) / gw;
      for (let dy = -2; dy <= 2; dy += 1) {
        const ny = py + dy;
        if (ny < 0 || ny >= gh) continue;
        for (let dx = -2; dx <= 2; dx += 1) {
          const nx = px + dx;
          if (nx < 0 || nx >= gw) continue;
          const tIdx = ny * gw + nx;
          globalEraseMask[tIdx] = 1;
          fallbackRgb[tIdx * 3] = paper.r;
          fallbackRgb[tIdx * 3 + 1] = paper.g;
          fallbackRgb[tIdx * 3 + 2] = paper.b;
        }
      }
    }
  }

  return [
    Math.max(0, Math.round((uy0 / gh) * 1000)),
    Math.max(0, Math.round((ux0 / gw) * 1000)),
    Math.min(1000, Math.round((uy1 / gh) * 1000)),
    Math.min(1000, Math.round((ux1 / gw) * 1000)),
  ];
}

export function inpaintErasedRunsToOverlay(
  srcRgba: Uint8ClampedArray,
  outRgba: Uint8ClampedArray,
  eraseMask: Uint8Array,
  cleanBgMask: Uint8Array,
  fallbackRgb: Uint8Array,
  gw: number,
  bounds: BoundingRect,
  overlayOnly: boolean
): void {
  if (!overlayOnly) outRgba.set(srcRgba);

  for (let y = bounds.y0; y <= bounds.y1; y += 1) {
    const rowOff = y * gw;
    let x = bounds.x0;
    while (x <= bounds.x1) {
      if (!eraseMask[rowOff + x]) {
        x += 1;
        continue;
      }
      const runStart = x;
      while (x <= bounds.x1 && eraseMask[rowOff + x]) x += 1;
      const runEnd = x - 1;

      let leftIdx = -1;
      for (let s = 1; s <= 4 && runStart - s >= 0; s += 1) {
        const cand = rowOff + runStart - s;
        if (!eraseMask[cand] && cleanBgMask[cand]) {
          leftIdx = cand;
          break;
        }
      }
      let rightIdx = -1;
      for (let s = 1; s <= 4 && runEnd + s < gw; s += 1) {
        const cand = rowOff + runEnd + s;
        if (!eraseMask[cand] && cleanBgMask[cand]) {
          rightIdx = cand;
          break;
        }
      }

      const fb = (rowOff + runStart) * 3;
      const lR = leftIdx >= 0 ? srcRgba[leftIdx * 4] : rightIdx >= 0 ? srcRgba[rightIdx * 4] : fallbackRgb[fb];
      const lG = leftIdx >= 0 ? srcRgba[leftIdx * 4 + 1] : rightIdx >= 0 ? srcRgba[rightIdx * 4 + 1] : fallbackRgb[fb + 1];
      const lB = leftIdx >= 0 ? srcRgba[leftIdx * 4 + 2] : rightIdx >= 0 ? srcRgba[rightIdx * 4 + 2] : fallbackRgb[fb + 2];
      const rR = rightIdx >= 0 ? srcRgba[rightIdx * 4] : lR;
      const rG = rightIdx >= 0 ? srcRgba[rightIdx * 4 + 1] : lG;
      const rB = rightIdx >= 0 ? srcRgba[rightIdx * 4 + 2] : lB;

      const span = Math.max(1, runEnd - runStart + 1);
      for (let rx = runStart; rx <= runEnd; rx += 1) {
        const t = (rx - runStart + 0.5) / span;
        const p4 = (rowOff + rx) * 4;
        outRgba[p4] = Math.round(lR + (rR - lR) * t);
        outRgba[p4 + 1] = Math.round(lG + (rG - lG) * t);
        outRgba[p4 + 2] = Math.round(lB + (rB - lB) * t);
        outRgba[p4 + 3] = 255;
      }
    }
  }
}
