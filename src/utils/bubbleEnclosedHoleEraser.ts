import { computeRoiWallDistance, type BoundingRect, type Box2D } from './bubbleLobePartition.ts';
import type { SampledPaperColor } from './bubblePixelOps.ts';

export interface EnclosedHoleResult {
  enclosedRoi: Uint8Array;
  dist: Float32Array;
}

/**
 * Extracts character-sized interior ink holes inside `roiBg` + cramped border-touching
 * strokes inside `seedBoxes`, dilating 3px inside the bubble to wipe JPEG mosquito noise.
 */
export function eraseEnclosedBubbleTextHoles(
  roiBg: Uint8Array,
  rect: BoundingRect,
  gw: number,
  gh: number,
  seedBoxes: Box2D[],
  paper: SampledPaperColor,
  cleanBgMask: Uint8Array,
  eraseMask: Uint8Array,
  fallbackRgb: Uint8Array
): EnclosedHoleResult {
  const rw = rect.x1 - rect.x0 + 1;
  const rh = rect.y1 - rect.y0 + 1;
  const pw = rw + 2;
  const ph = rh + 2;
  const ext = new Uint8Array(pw * ph);
  const queue = new Int32Array(pw * ph);
  let eh = 0;
  let et = 0;
  ext[0] = 1;
  queue[et++] = 0;

  while (eh < et) {
    const cur = queue[eh++];
    const px = cur % pw;
    const py = (cur - px) / pw;

    if (px > 0 && !ext[cur - 1]) {
      const nx = px - 1;
      if (!(nx >= 1 && nx <= rw && py >= 1 && py <= rh && roiBg[(py - 1) * rw + (nx - 1)])) {
        ext[cur - 1] = 1;
        queue[et++] = cur - 1;
      }
    }
    if (px + 1 < pw && !ext[cur + 1]) {
      const nx = px + 1;
      if (!(nx >= 1 && nx <= rw && py >= 1 && py <= rh && roiBg[(py - 1) * rw + (nx - 1)])) {
        ext[cur + 1] = 1;
        queue[et++] = cur + 1;
      }
    }
    if (py > 0 && !ext[cur - pw]) {
      const ny = py - 1;
      if (!(px >= 1 && px <= rw && ny >= 1 && ny <= rh && roiBg[(ny - 1) * rw + (px - 1)])) {
        ext[cur - pw] = 1;
        queue[et++] = cur - pw;
      }
    }
    if (py + 1 < ph && !ext[cur + pw]) {
      const ny = py + 1;
      if (!(px >= 1 && px <= rw && ny >= 1 && ny <= rh && roiBg[(ny - 1) * rw + (px - 1)])) {
        ext[cur + pw] = 1;
        queue[et++] = cur + pw;
      }
    }
  }

  const enclosedRoi = new Uint8Array(rw * rh);
  const holeMask = new Uint8Array(rw * rh);
  for (let ly = 0; ly < rh; ly += 1) {
    for (let lx = 0; lx < rw; lx += 1) {
      const lIdx = ly * rw + lx;
      const gIdx = (rect.y0 + ly) * gw + (rect.x0 + lx);
      if (roiBg[lIdx]) {
        enclosedRoi[lIdx] = 1;
        cleanBgMask[gIdx] = 1;
      } else if (!ext[(ly + 1) * pw + (lx + 1)]) {
        enclosedRoi[lIdx] = 1;
        holeMask[lIdx] = 1;
      }
    }
  }

  const dist = computeRoiWallDistance(enclosedRoi, rw, rh);
  const holeVis = new Uint8Array(rw * rh);
  const maxHoleW = Math.round(gw * 0.24);
  const maxHoleH = Math.round(gh * 0.24);
  const maxHoleArea = Math.round(gw * gh * 0.02);
  const roiErase = new Uint8Array(rw * rh);

  for (let ly = 0; ly < rh; ly += 1) {
    for (let lx = 0; lx < rw; lx += 1) {
      const start = ly * rw + lx;
      if (!holeMask[start] || holeVis[start]) continue;
      let hh = 0;
      let ht = 0;
      queue[ht++] = start;
      holeVis[start] = 1;
      let hx0 = lx;
      let hx1 = lx;
      let hy0 = ly;
      let hy1 = ly;

      while (hh < ht) {
        const cur = queue[hh++];
        const cx = cur % rw;
        const cy = (cur - cx) / rw;
        if (cx < hx0) hx0 = cx;
        if (cx > hx1) hx1 = cx;
        if (cy < hy0) hy0 = cy;
        if (cy > hy1) hy1 = cy;
        for (let dy = -1; dy <= 1; dy += 1) {
          const ny = cy + dy;
          if (ny < 0 || ny >= rh) continue;
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = cx + dx;
            if (nx >= 0 && nx < rw) {
              const nIdx = ny * rw + nx;
              if (holeMask[nIdx] && !holeVis[nIdx]) {
                holeVis[nIdx] = 1;
                queue[ht++] = nIdx;
              }
            }
          }
        }
      }

      if (ht <= maxHoleArea && hx1 - hx0 + 1 <= maxHoleW && hy1 - hy0 + 1 <= maxHoleH) {
        for (let k = 0; k < ht; k += 1) roiErase[queue[k]] = 1;
      }
    }
  }

  const maxStroke = Math.max(6, Math.round(gw * 0.02));
  for (const [ymin, xmin, ymax, xmax] of seedBoxes) {
    const bx0 = Math.max(0, Math.floor((xmin / 1000) * gw) - rect.x0);
    const bx1 = Math.min(rw - 1, Math.ceil((xmax / 1000) * gw) - rect.x0);
    const by0 = Math.max(0, Math.floor((ymin / 1000) * gh) - rect.y0);
    const by1 = Math.min(rh - 1, Math.ceil((ymax / 1000) * gh) - rect.y0);

    for (let ly = by0; ly <= by1; ly += 1) {
      for (let lx = bx0; lx <= bx1; lx += 1) {
        const lIdx = ly * rw + lx;
        if (roiBg[lIdx] || roiErase[lIdx]) continue;
        let bgL = false;
        let bgR = false;
        let bgU = false;
        let bgD = false;
        for (let s = 1; s <= maxStroke; s += 1) {
          if (lx - s >= 0 && roiBg[lIdx - s]) bgL = true;
          if (lx + s < rw && roiBg[lIdx + s]) bgR = true;
          if (ly - s >= 0 && roiBg[lIdx - s * rw]) bgU = true;
          if (ly + s < rh && roiBg[lIdx + s * rw]) bgD = true;
        }
        if ((bgL && bgR) || (bgU && bgD)) {
          roiErase[lIdx] = 1;
          enclosedRoi[lIdx] = 1;
        }
      }
    }
  }

  for (let ly = 0; ly < rh; ly += 1) {
    for (let lx = 0; lx < rw; lx += 1) {
      if (!roiErase[ly * rw + lx]) continue;
      for (let dy = -3; dy <= 3; dy += 1) {
        const ny = ly + dy;
        if (ny < 0 || ny >= rh) continue;
        for (let dx = -3; dx <= 3; dx += 1) {
          const nx = lx + dx;
          if (nx < 0 || nx >= rw) continue;
          const nLocal = ny * rw + nx;
          if (!enclosedRoi[nLocal] || (dist[nLocal] < 1.4 && !roiErase[nLocal])) continue;
          const gIdx = (rect.y0 + ny) * gw + (rect.x0 + nx);
          eraseMask[gIdx] = 1;
          fallbackRgb[gIdx * 3] = paper.r;
          fallbackRgb[gIdx * 3 + 1] = paper.g;
          fallbackRgb[gIdx * 3 + 2] = paper.b;
        }
      }
    }
  }

  return { enclosedRoi, dist };
}
