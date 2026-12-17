import type { SpeechBubble } from '../types/manga.types.ts';
import type { BoundingRect, Box2D } from './bubbleLobePartition.ts';
import { matchesPaperBackground, type SampledPaperColor } from './bubblePixelOps.ts';

export function buildSearchWindow(
  seedIdx: number,
  visible: SpeechBubble[],
  handled: Uint8Array,
  isDark: boolean,
  gw: number,
  gh: number
): BoundingRect {
  const toPx = (b: Box2D) => ({
    x0: Math.max(0, Math.floor((b[1] / 1000) * gw)),
    x1: Math.min(gw - 1, Math.ceil((b[3] / 1000) * gw)),
    y0: Math.max(0, Math.floor((b[0] / 1000) * gh)),
    y1: Math.min(gh - 1, Math.ceil((b[2] / 1000) * gh)),
  });

  const sb = toPx(visible[seedIdx].box_2d);
  const padX = Math.max(Math.round((sb.x1 - sb.x0 + 1) * 0.9), Math.round(gw * 0.12));
  const padY = Math.max(Math.round((sb.y1 - sb.y0 + 1) * 1.4), Math.round(gh * 0.2));
  let wx0 = Math.max(0, sb.x0 - padX);
  let wx1 = Math.min(gw - 1, sb.x1 + padX);
  let wy0 = Math.max(0, sb.y0 - padY);
  let wy1 = Math.min(gh - 1, sb.y1 + padY);

  const maxW = Math.round(gw * 0.72);
  const maxH = Math.round(gh * 0.88);
  const reachX = Math.round(gw * 0.12);
  const reachY = Math.round(gh * 0.18);
  const merged = new Uint8Array(visible.length);
  merged[seedIdx] = 1;

  let changed = true;
  while (changed) {
    changed = false;
    for (let j = 0; j < visible.length; j += 1) {
      if (merged[j] || handled[j] || visible[j].regionType === 'sfx') continue;
      if (visible[j].isDarkBackground !== isDark) continue;
      const jb = toPx(visible[j].box_2d);
      if (jb.x0 > wx1 + reachX || jb.x1 < wx0 - reachX) continue;
      if (jb.y0 > wy1 + reachY || jb.y1 < wy0 - reachY) continue;
      const nx0 = Math.min(wx0, Math.max(0, jb.x0 - Math.round(gw * 0.08)));
      const nx1 = Math.max(wx1, Math.min(gw - 1, jb.x1 + Math.round(gw * 0.08)));
      const ny0 = Math.min(wy0, Math.max(0, jb.y0 - Math.round(gh * 0.12)));
      const ny1 = Math.max(wy1, Math.min(gh - 1, jb.y1 + Math.round(gh * 0.12)));
      if (nx1 - nx0 + 1 <= maxW && ny1 - ny0 + 1 <= maxH) {
        wx0 = nx0;
        wx1 = nx1;
        wy0 = ny0;
        wy1 = ny1;
        merged[j] = 1;
        changed = true;
      }
    }
  }
  return { x0: wx0, y0: wy0, x1: wx1, y1: wy1 };
}

/**
 * Labels 8-connected non-paper components inside `win`: discrete glyph-sized islands
 * stay 0 (traversable during bubble flood), while structural outlines/artwork become 1 (`wallMask`).
 */
export function classifyWallVsGlyphMask(
  srcRgba: Uint8ClampedArray,
  lum: Uint8Array,
  gw: number,
  gh: number,
  win: BoundingRect,
  paper: SampledPaperColor,
  windowBoxes: Array<{ x0: number; y0: number; x1: number; y1: number }>
): Uint8Array {
  const ww = win.x1 - win.x0 + 1;
  const wh = win.y1 - win.y0 + 1;
  const wallMask = new Uint8Array(ww * wh);
  const visited = new Uint8Array(ww * wh);
  const isPaperWin = new Uint8Array(ww * wh);
  for (let ly = 0; ly < wh; ly += 1) {
    const gyOff = (win.y0 + ly) * gw + win.x0;
    const row = ly * ww;
    for (let lx = 0; lx < ww; lx += 1) {
      const gIdx = gyOff + lx;
      if (matchesPaperBackground(srcRgba, lum[gIdx], gIdx * 4, paper)) isPaperWin[row + lx] = 1;
    }
  }
  const queue = new Int32Array(ww * wh);
  const maxGlyphW = Math.round(gw * 0.14);
  const maxGlyphH = Math.round(gh * 0.14);
  const maxGlyphArea = Math.max(40, Math.round(gw * gh * 0.012));

  for (let ly = 0; ly < wh; ly += 1) {
    for (let lx = 0; lx < ww; lx += 1) {
      const start = ly * ww + lx;
      if (visited[start] || isPaperWin[start]) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;
      let ix0 = win.x0 + lx;
      let ix1 = ix0;
      let iy0 = win.y0 + ly;
      let iy1 = iy0;
      let touchesCutoff = false;

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % ww;
        const cy = (cur - cx) / ww;
        const gx = win.x0 + cx;
        const gy = win.y0 + cy;
        if (gx < ix0) ix0 = gx;
        if (gx > ix1) ix1 = gx;
        if (gy < iy0) iy0 = gy;
        if (gy > iy1) iy1 = gy;
        if (
          (cx === 0 && win.x0 > 0) ||
          (cx === ww - 1 && win.x1 < gw - 1) ||
          (cy === 0 && win.y0 > 0) ||
          (cy === wh - 1 && win.y1 < gh - 1)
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
            if (!visited[nLocal] && !isPaperWin[nLocal]) {
              visited[nLocal] = 1;
              queue[tail++] = nLocal;
            }
          }
        }
      }

      const enclosesBox = windowBoxes.some(
        (b) => ix0 <= b.x0 - 2 && ix1 >= b.x1 + 2 && iy0 <= b.y0 - 2 && iy1 >= b.y1 + 2
      );
      const isGlyph =
        !touchesCutoff &&
        !enclosesBox &&
        tail <= maxGlyphArea &&
        ix1 - ix0 + 1 <= maxGlyphW &&
        iy1 - iy0 + 1 <= maxGlyphH;

      if (!isGlyph) {
        for (let i = 0; i < tail; i += 1) wallMask[queue[i]] = 1;
      }
    }
  }
  return wallMask;
}

/**
 * Severs narrow leaked necks (`4-11px`) into adjacent necks/faces while preserving
 * legitimate multi-lobe speech bubbles that contain active `box_2d` seeds.
 */
export function applyNeckSeveringOpening(
  enclosedWin: Uint8Array,
  rawDist: Float32Array,
  ww: number,
  wh: number,
  win: BoundingRect,
  seedPeakD: number,
  activeBoxes: Array<{ x0: number; y0: number; x1: number; y1: number }>,
  queue: Int32Array
): void {
  if (seedPeakD < 5.5) return;
  const rOpen = Math.min(5.5, Math.max(2.2, seedPeakD * 0.24));
  const coreVis = new Uint8Array(ww * wh);
  const stepDist = new Int16Array(ww * wh).fill(-1);

  for (let i = 0; i < ww * wh; i += 1) {
    if (rawDist[i] < rOpen || coreVis[i]) continue;
    let ch = 0;
    let ct = 0;
    queue[ct++] = i;
    coreVis[i] = 1;
    let overlapsActive = false;
    while (ch < ct) {
      const cur = queue[ch++];
      const lx = cur % ww;
      const ly = (cur - lx) / ww;
      if (!overlapsActive) {
        const gx = win.x0 + lx;
        const gy = win.y0 + ly;
        for (let b = 0; b < activeBoxes.length; b += 1) {
          const ab = activeBoxes[b];
          if (gx >= ab.x0 && gx <= ab.x1 && gy >= ab.y0 && gy <= ab.y1) {
            overlapsActive = true;
            break;
          }
        }
      }
      if (lx > 0 && !coreVis[cur - 1] && rawDist[cur - 1] >= rOpen) {
        coreVis[cur - 1] = 1;
        queue[ct++] = cur - 1;
      }
      if (lx + 1 < ww && !coreVis[cur + 1] && rawDist[cur + 1] >= rOpen) {
        coreVis[cur + 1] = 1;
        queue[ct++] = cur + 1;
      }
      if (ly > 0 && !coreVis[cur - ww] && rawDist[cur - ww] >= rOpen) {
        coreVis[cur - ww] = 1;
        queue[ct++] = cur - ww;
      }
      if (ly + 1 < wh && !coreVis[cur + ww] && rawDist[cur + ww] >= rOpen) {
        coreVis[cur + ww] = 1;
        queue[ct++] = cur + ww;
      }
    }
    if (overlapsActive) {
      for (let k = 0; k < ct; k += 1) stepDist[queue[k]] = 0;
    }
  }

  let rTail = 0;
  for (let i = 0; i < ww * wh; i += 1) if (stepDist[i] === 0) queue[rTail++] = i;
  const maxSteps = Math.ceil(rOpen + 1.2);
  let rHead = 0;
  while (rHead < rTail) {
    const cur = queue[rHead++];
    const d = stepDist[cur];
    if (d >= maxSteps) continue;
    const lx = cur % ww;
    const ly = (cur - lx) / ww;
    if (lx > 0 && enclosedWin[cur - 1] && stepDist[cur - 1] === -1) {
      stepDist[cur - 1] = d + 1;
      queue[rTail++] = cur - 1;
    }
    if (lx + 1 < ww && enclosedWin[cur + 1] && stepDist[cur + 1] === -1) {
      stepDist[cur + 1] = d + 1;
      queue[rTail++] = cur + 1;
    }
    if (ly > 0 && enclosedWin[cur - ww] && stepDist[cur - ww] === -1) {
      stepDist[cur - ww] = d + 1;
      queue[rTail++] = cur - ww;
    }
    if (ly + 1 < wh && enclosedWin[cur + ww] && stepDist[cur + ww] === -1) {
      stepDist[cur + ww] = d + 1;
      queue[rTail++] = cur + ww;
    }
  }
  for (let i = 0; i < ww * wh; i += 1) if (stepDist[i] === -1) enclosedWin[i] = 0;
}
