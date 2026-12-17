import type { SpeechBubble } from '../types/manga.types.ts';
import { computeRoiWallDistance, type BoundingRect, type Box2D } from './bubbleLobePartition.ts';
import { matchesPaperBackground, type SampledPaperColor } from './bubblePixelOps.ts';
import {
  applyNeckSeveringOpening,
  buildSearchWindow,
  classifyWallVsGlyphMask,
} from './bubbleRoiWindow.ts';

export interface EnclosedBubbleRoi {
  rect: BoundingRect;
  enclosedRoi: Uint8Array;
  wallMaskRoi: Uint8Array;
  groupIndices: number[];
}

export function roiBackgroundHitRatio(
  box: Box2D,
  mask: Uint8Array,
  rect: BoundingRect,
  gw: number,
  gh: number
): number {
  const rw = rect.x1 - rect.x0 + 1;
  const bx0 = Math.max(rect.x0, Math.floor((box[1] / 1000) * gw));
  const bx1 = Math.min(rect.x1, Math.ceil((box[3] / 1000) * gw));
  const by0 = Math.max(rect.y0, Math.floor((box[0] / 1000) * gh));
  const by1 = Math.min(rect.y1, Math.ceil((box[2] / 1000) * gh));
  if (bx1 < bx0 || by1 < by0) return 0;

  let hits = 0;
  let checks = 0;
  const stX = Math.max(1, Math.floor((bx1 - bx0) / 6));
  const stY = Math.max(1, Math.floor((by1 - by0) / 6));
  for (let y = by0; y <= by1; y += stY) {
    for (let x = bx0; x <= bx1; x += stX) {
      checks += 1;
      if (mask[(y - rect.y0) * rw + (x - rect.x0)]) hits += 1;
    }
  }
  return checks > 0 ? hits / checks : 0;
}

export function findEnclosedBubbleRoi(
  srcRgba: Uint8ClampedArray,
  lum: Uint8Array,
  gw: number,
  gh: number,
  seedIdx: number,
  visible: SpeechBubble[],
  handled: Uint8Array,
  paper: SampledPaperColor
): EnclosedBubbleRoi | null {
  const seedBubble = visible[seedIdx];
  const win = buildSearchWindow(seedIdx, visible, handled, paper.isDark, gw, gh);
  const ww = win.x1 - win.x0 + 1;
  const wh = win.y1 - win.y0 + 1;

  const toLocalBox = (b: Box2D) => ({
    x0: Math.max(win.x0, Math.floor((b[1] / 1000) * gw)),
    x1: Math.min(win.x1, Math.ceil((b[3] / 1000) * gw)),
    y0: Math.max(win.y0, Math.floor((b[0] / 1000) * gh)),
    y1: Math.min(win.y1, Math.ceil((b[2] / 1000) * gh)),
  });
  const candidateBoxes: Array<{ idx: number; x0: number; y0: number; x1: number; y1: number }> = [];
  for (let j = 0; j < visible.length; j += 1) {
    if ((handled[j] && j !== seedIdx) || visible[j].regionType === 'sfx' || visible[j].isDarkBackground !== paper.isDark) continue;
    const lb = toLocalBox(visible[j].box_2d);
    if (lb.x1 >= lb.x0 && lb.y1 >= lb.y0) candidateBoxes.push({ idx: j, ...lb });
  }

  const wallMask = classifyWallVsGlyphMask(srcRgba, lum, gw, gh, win, paper, candidateBoxes);
  const travGrid = new Uint8Array(ww * wh);
  for (let ly = 0; ly < wh; ly += 1) {
    const row = ly * ww;
    for (let lx = 0; lx < ww; lx += 1) {
      const idx = row + lx;
      if (
        !wallMask[idx] &&
        (lx === 0 || !wallMask[idx - 1]) &&
        (lx + 1 === ww || !wallMask[idx + 1]) &&
        (ly === 0 || !wallMask[idx - ww]) &&
        (ly + 1 === wh || !wallMask[idx + ww])
      ) {
        travGrid[idx] = 1;
      }
    }
  }

  // Prioritize central core of seedBox so corners poking outside curved ovals don't seed exterior
  const sb = toLocalBox(seedBubble.box_2d);
  const inX = Math.floor((sb.x1 - sb.x0) * 0.2);
  const inY = Math.floor((sb.y1 - sb.y0) * 0.2);
  const seedPoints: number[] = [];
  for (let y = sb.y0 + inY; y <= sb.y1 - inY; y += 2) {
    for (let x = sb.x0 + inX; x <= sb.x1 - inX; x += 2) seedPoints.push((y - win.y0) * ww + (x - win.x0));
  }
  for (let y = sb.y0; y <= sb.y1; y += 2) {
    for (let x = sb.x0; x <= sb.x1; x += 2) seedPoints.push((y - win.y0) * ww + (x - win.x0));
  }

  const tried = new Uint8Array(ww * wh);
  const queue = new Int32Array((ww + 2) * (wh + 2));
  let attempts = 0;

  for (const startIdx of seedPoints) {
    if (tried[startIdx] || !travGrid[startIdx]) continue;
    if (++attempts > 4) break;

    const enclosedWin = new Uint8Array(ww * wh);
    let head = 0;
    let tail = 0;
    enclosedWin[startIdx] = 1;
    tried[startIdx] = 1;
    queue[tail++] = startIdx;

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % ww;
      const cy = (cur - cx) / ww;
      if (cx > 0 && !enclosedWin[cur - 1] && travGrid[cur - 1]) { enclosedWin[cur - 1] = 1; tried[cur - 1] = 1; queue[tail++] = cur - 1; }
      if (cx + 1 < ww && !enclosedWin[cur + 1] && travGrid[cur + 1]) { enclosedWin[cur + 1] = 1; tried[cur + 1] = 1; queue[tail++] = cur + 1; }
      if (cy > 0 && !enclosedWin[cur - ww] && travGrid[cur - ww]) { enclosedWin[cur - ww] = 1; tried[cur - ww] = 1; queue[tail++] = cur - ww; }
      if (cy + 1 < wh && !enclosedWin[cur + ww] && travGrid[cur + ww]) { enclosedWin[cur + ww] = 1; tried[cur + ww] = 1; queue[tail++] = cur + ww; }
    }
    if (tail < 36) continue;

    for (let i = 0; i < tail; i += 1) {
      const cur = queue[i];
      const cx = cur % ww;
      const cy = (cur - cx) / ww;
      if (cx > 0 && !wallMask[cur - 1]) enclosedWin[cur - 1] = 1;
      if (cx + 1 < ww && !wallMask[cur + 1]) enclosedWin[cur + 1] = 1;
      if (cy > 0 && !wallMask[cur - ww]) enclosedWin[cur - ww] = 1;
      if (cy + 1 < wh && !wallMask[cur + ww]) enclosedWin[cur + ww] = 1;
    }

    const pw = ww + 2;
    const ph = wh + 2;
    const ext = new Uint8Array(pw * ph);
    const isPad = (px: number, py: number) => px >= 1 && px <= ww && py >= 1 && py <= wh && enclosedWin[(py - 1) * ww + (px - 1)] === 1;
    let eh = 0;
    let et = 0;
    ext[0] = 1;
    queue[et++] = 0;
    while (eh < et) {
      const cur = queue[eh++];
      const px = cur % pw;
      const py = (cur - px) / pw;
      if (px > 0 && !ext[cur - 1] && !isPad(px - 1, py)) { ext[cur - 1] = 1; queue[et++] = cur - 1; }
      if (px + 1 < pw && !ext[cur + 1] && !isPad(px + 1, py)) { ext[cur + 1] = 1; queue[et++] = cur + 1; }
      if (py > 0 && !ext[cur - pw] && !isPad(px, py - 1)) { ext[cur - pw] = 1; queue[et++] = cur - pw; }
      if (py + 1 < ph && !ext[cur + pw] && !isPad(px, py + 1)) { ext[cur + pw] = 1; queue[et++] = cur + pw; }
    }
    for (let ly = 0; ly < wh; ly += 1) {
      for (let lx = 0; lx < ww; lx += 1) if (!ext[(ly + 1) * pw + (lx + 1)]) enclosedWin[ly * ww + lx] = 1;
    }

    const rawDist = computeRoiWallDistance(enclosedWin, ww, wh, {
      top: win.y0 > 0, bottom: win.y1 < gh - 1, left: win.x0 > 0, right: win.x1 < gw - 1,
    });
    let seedPeakD = 0;
    for (let y = sb.y0; y <= sb.y1; y += 1) {
      for (let x = sb.x0; x <= sb.x1; x += 1) {
        const d = rawDist[(y - win.y0) * ww + (x - win.x0)];
        if (d > seedPeakD) seedPeakD = d;
      }
    }

    const activeBoxes = candidateBoxes.filter(
      (cb) =>
        roiBackgroundHitRatio(visible[cb.idx].box_2d, enclosedWin, win, gw, gh) >=
        (cb.idx === seedIdx ? 0.22 : 0.45)
    );
    if (!activeBoxes.some((cb) => cb.idx === seedIdx)) continue;

    applyNeckSeveringOpening(enclosedWin, rawDist, ww, wh, win, seedPeakD, activeBoxes, queue);

    let rx0 = gw - 1;
    let ry0 = gh - 1;
    let rx1 = 0;
    let ry1 = 0;
    let area = 0;
    for (let ly = 0; ly < wh; ly += 1) {
      for (let lx = 0; lx < ww; lx += 1) {
        if (!enclosedWin[ly * ww + lx]) continue;
        area += 1;
        rx0 = Math.min(rx0, win.x0 + lx);
        rx1 = Math.max(rx1, win.x0 + lx);
        ry0 = Math.min(ry0, win.y0 + ly);
        ry1 = Math.max(ry1, win.y0 + ly);
      }
    }
    if (area < 48 || rx1 < rx0 || ry1 < ry0) continue;

    const rw = rx1 - rx0 + 1;
    const rh = ry1 - ry0 + 1;
    const rect: BoundingRect = { x0: rx0, y0: ry0, x1: rx1, y1: ry1 };
    const enclosedRoi = new Uint8Array(rw * rh);
    const wallMaskRoi = new Uint8Array(rw * rh);
    for (let ly = 0; ly < rh; ly += 1) {
      const srcOff = (ry0 - win.y0 + ly) * ww + (rx0 - win.x0);
      const dstOff = ly * rw;
      for (let lx = 0; lx < rw; lx += 1) {
        enclosedRoi[dstOff + lx] = enclosedWin[srcOff + lx];
        wallMaskRoi[dstOff + lx] = wallMask[srcOff + lx];
      }
    }

    const groupIndices = activeBoxes
      .filter(
        (cb) =>
          roiBackgroundHitRatio(visible[cb.idx].box_2d, enclosedRoi, rect, gw, gh) >=
          (cb.idx === seedIdx ? 0.22 : 0.45)
      )
      .map((cb) => cb.idx);
    if (!groupIndices.includes(seedIdx)) continue;

    const totalPixels = gw * gh;
    const K = groupIndices.length;
    if (K === 1) {
      if (area > totalPixels * 0.11 || rw > Math.max((sb.x1 - sb.x0 + 1) * 2.6, Math.round(gw * 0.34)) || rh > Math.max((sb.y1 - sb.y0 + 1) * 3.5, Math.round(gh * 0.52))) {
        continue;
      }
    } else if (area > totalPixels * Math.min(0.25, 0.1 * K) || rw > Math.round(gw * 0.64) || rh > Math.round(gh * 0.76)) {
      continue;
    }

    let nonImagePerim = 0;
    let wallContact = 0;
    let cutoffLeaks = 0;
    const checkEdge = (gx: number, gy: number) => {
      if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) return;
      if (gx >= rx0 && gx <= rx1 && gy >= ry0 && gy <= ry1 && enclosedRoi[(gy - ry0) * rw + (gx - rx0)]) return;
      nonImagePerim += 1;
      const inWin = gx >= win.x0 && gx <= win.x1 && gy >= win.y0 && gy <= win.y1;
      const isWall = inWin
        ? wallMask[(gy - win.y0) * ww + (gx - win.x0)] === 1
        : !matchesPaperBackground(srcRgba, lum[gy * gw + gx], (gy * gw + gx) * 4, paper);
      if (isWall) wallContact += 1;
      else if ((gx === win.x0 - 1 && win.x0 > 0) || (gx === win.x1 + 1 && win.x1 < gw - 1) || (gy === win.y0 - 1 && win.y0 > 0) || (gy === win.y1 + 1 && win.y1 < gh - 1)) {
        cutoffLeaks += 1;
      }
    };

    for (let ly = 0; ly < rh; ly += 1) {
      for (let lx = 0; lx < rw; lx += 1) {
        if (!enclosedRoi[ly * rw + lx]) continue;
        checkEdge(rx0 + lx - 1, ry0 + ly);
        checkEdge(rx0 + lx + 1, ry0 + ly);
        checkEdge(rx0 + lx, ry0 + ly - 1);
        checkEdge(rx0 + lx, ry0 + ly + 1);
      }
    }

    const bboxArea = rw * rh;
    const isLargePanel = bboxArea > totalPixels * 0.14 && area / bboxArea > 0.88 && seedBubble.regionType !== 'narration';
    if (nonImagePerim > 0 && cutoffLeaks / nonImagePerim < 0.04 && wallContact / nonImagePerim >= 0.8 && area / bboxArea >= 0.3 && !isLargePanel) {
      return { rect, enclosedRoi, wallMaskRoi, groupIndices };
    }
  }

  return null;
}
