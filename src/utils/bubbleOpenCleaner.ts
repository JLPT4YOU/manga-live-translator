import type { Box2D } from './bubbleLobePartition.ts';
import { matchesPaperBackground, type SampledPaperColor } from './bubblePixelOps.ts';

/**
 * Fallback cleaner for open/broken/starburst bubbles or SFX where closed-wall enclosure fails.
 * Erases discrete character-sized ink islands chained tightly from `box` while preserving
 * panel/bubble borders and never moving `box` onto adjacent characters/faces.
 */
export function cleanOpenBubbleGlyphs(
  srcRgba: Uint8ClampedArray,
  lum: Uint8Array,
  outRgba: Uint8ClampedArray,
  gw: number,
  gh: number,
  box: Box2D,
  paper: SampledPaperColor
): Box2D {
  const bx0 = Math.max(0, Math.floor((box[1] / 1000) * gw));
  const bx1 = Math.min(gw - 1, Math.ceil((box[3] / 1000) * gw));
  const by0 = Math.max(0, Math.floor((box[0] / 1000) * gh));
  const by1 = Math.min(gh - 1, Math.ceil((box[2] / 1000) * gh));

  const bw = Math.max(1, bx1 - bx0 + 1);
  const bh = Math.max(1, by1 - by0 + 1);
  const padX = Math.max(8, Math.round(bw * 0.24));
  const padY = Math.max(14, Math.round(bh * 0.68));

  const wx0 = Math.max(0, bx0 - padX);
  const wx1 = Math.min(gw - 1, bx1 + padX);
  const wy0 = Math.max(0, by0 - padY);
  const wy1 = Math.min(gh - 1, by1 + padY);
  const ww = wx1 - wx0 + 1;
  const wh = wy1 - wy0 + 1;

  const visited = new Uint8Array(ww * wh);
  const queue = new Int32Array(ww * wh);
  const maxCharW = Math.max(bw * 0.95, gw * 0.13);
  const maxCharH = Math.max(bh * 0.95, gh * 0.13);
  const maxCharArea = Math.max(48, Math.round(gw * gh * 0.01));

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
      const start = ly * ww + lx;
      if (visited[start]) continue;
      const gIdx = (wy0 + ly) * gw + (wx0 + lx);
      if (matchesPaperBackground(srcRgba, lum[gIdx], gIdx * 4, paper)) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;
      let ix0 = wx0 + lx;
      let ix1 = ix0;
      let iy0 = wy0 + ly;
      let iy1 = iy0;
      let touchesCutoff = false;
      const pixels: number[] = [];

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % ww;
        const cy = (cur - cx) / ww;
        const gx = wx0 + cx;
        const gy = wy0 + cy;
        pixels.push(cur);

        if (gx < ix0) ix0 = gx;
        if (gx > ix1) ix1 = gx;
        if (gy < iy0) iy0 = gy;
        if (gy > iy1) iy1 = gy;
        if (
          (cx === 0 && wx0 > 0) ||
          (cx === ww - 1 && wx1 < gw - 1) ||
          (cy === 0 && wy0 > 0) ||
          (cy === wh - 1 && wy1 < gh - 1)
        ) {
          touchesCutoff = true;
        }

        for (let dy = -1; dy <= 1; dy += 1) {
          const ny = cy + dy;
          if (ny < 0 || ny >= wh) continue;
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            if (nx < 0 || nx >= ww) continue;
            const nLocal = ny * ww + nx;
            if (visited[nLocal]) continue;
            const nGlobal = (wy0 + ny) * gw + (wx0 + nx);
            if (!matchesPaperBackground(srcRgba, lum[nGlobal], nGlobal * 4, paper)) {
              visited[nLocal] = 1;
              queue[tail++] = nLocal;
            }
          }
        }
      }

      const enclosesSeed = ix0 <= bx0 - 2 && ix1 >= bx1 + 2 && iy0 <= by0 - 2 && iy1 >= by1 + 2;
      if (
        !touchesCutoff &&
        !enclosesSeed &&
        pixels.length <= maxCharArea &&
        ix1 - ix0 + 1 <= maxCharW &&
        iy1 - iy0 + 1 <= maxCharH
      ) {
        const selected = ix1 >= bx0 - 3 && ix0 <= bx1 + 3 && iy1 >= by0 - 3 && iy0 <= by1 + 3;
        islands.push({ x0: ix0, y0: iy0, x1: ix1, y1: iy1, pixels, selected });
      }
    }
  }

  const gapX = Math.max(6, Math.round(gw * 0.022));
  const gapY = Math.max(8, Math.round(gh * 0.036));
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

  const selectedLocalMask = new Uint8Array(ww * wh);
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
    for (const lIdx of isl.pixels) selectedLocalMask[lIdx] = 1;
  }

  for (const isl of islands) {
    if (!isl.selected) continue;
    for (const lIdx of isl.pixels) {
      const lx = lIdx % ww;
      const ly = (lIdx - lx) / ww;
      for (let dy = -2; dy <= 2; dy += 1) {
        const ny = ly + dy;
        if (ny < 0 || ny >= wh) continue;
        for (let dx = -2; dx <= 2; dx += 1) {
          const nx = lx + dx;
          if (nx < 0 || nx >= ww) continue;
          const nLocal = ny * ww + nx;
          const gIdx = (wy0 + ny) * gw + (wx0 + nx);
          const p4 = gIdx * 4;
          if (
            selectedLocalMask[nLocal] ||
            matchesPaperBackground(srcRgba, lum[gIdx], p4, paper)
          ) {
            outRgba[p4] = paper.r;
            outRgba[p4 + 1] = paper.g;
            outRgba[p4 + 2] = paper.b;
            outRgba[p4 + 3] = 255;
          }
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
