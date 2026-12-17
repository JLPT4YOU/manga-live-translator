import type { SpeechBubble } from '../types/manga.types.ts';
import { eraseEnclosedBubbleTextHoles } from './bubbleEnclosedHoleEraser.ts';
import {
  computeSafeLobeBox,
  partitionEnclosedLobes,
  type BoundingRect,
  type Box2D,
} from './bubbleLobePartition.ts';
import {
  cleanOpenTextCluster,
  inpaintErasedRunsToOverlay,
  matchesPaperBackground,
  samplePaperColorInBox,
  type SampledPaperColor,
} from './bubblePixelOps.ts';

export interface BubbleCleanAnalysis {
  overlayWidth: number;
  overlayHeight: number;
  overlayRgba: Uint8ClampedArray;
  refinedBoxes: Record<string, Box2D>;
  cleanedBubbleIds: Set<string>;
  sampledColors: Record<string, { fillColor: string; textColor: string }>;
}

const MAX_WORKING_DIM = 960;

export function analyzeAndCleanBubblePixels(
  srcRgba: Uint8ClampedArray,
  gw: number,
  gh: number,
  bubbles: SpeechBubble[],
  overlayOnly = true
): BubbleCleanAnalysis {
  const totalPixels = gw * gh;
  const lum = new Uint8Array(totalPixels);
  for (let i = 0; i < totalPixels; i += 1) {
    const p = i * 4;
    lum[i] = (srcRgba[p] * 77 + srcRgba[p + 1] * 150 + srcRgba[p + 2] * 29) >> 8;
  }

  const eraseMask = new Uint8Array(totalPixels);
  const cleanBgMask = new Uint8Array(totalPixels);
  const fallbackRgb = new Uint8Array(totalPixels * 3);
  const refinedBoxes: Record<string, Box2D> = {};
  const cleanedBubbleIds = new Set<string>();
  const sampledColors: Record<string, { fillColor: string; textColor: string }> = {};

  const visible = bubbles.filter((b) => !b.hidden);
  const papers: SampledPaperColor[] = visible.map((b) => {
    const paper = samplePaperColorInBox(srcRgba, lum, gw, gh, b.box_2d, b.isDarkBackground);
    sampledColors[b.id] = { fillColor: paper.fillColor, textColor: paper.textColor };
    return paper;
  });

  const handled = new Uint8Array(visible.length);
  const bfsVisited = new Int32Array(totalPixels);
  const bfsQueue = new Int32Array(totalPixels);
  let visitStamp = 1;
  const dirtyBounds: BoundingRect = { x0: gw - 1, y0: gh - 1, x1: 0, y1: 0 };

  const expandDirty = (x0: number, y0: number, x1: number, y1: number) => {
    dirtyBounds.x0 = Math.min(dirtyBounds.x0, Math.max(0, x0));
    dirtyBounds.y0 = Math.min(dirtyBounds.y0, Math.max(0, y0));
    dirtyBounds.x1 = Math.max(dirtyBounds.x1, Math.min(gw - 1, x1));
    dirtyBounds.y1 = Math.max(dirtyBounds.y1, Math.min(gh - 1, y1));
  };

  const maxBubbleArea = Math.floor(totalPixels * 0.28);

  for (let bIdx = 0; bIdx < visible.length; bIdx += 1) {
    if (handled[bIdx]) continue;
    const seedBubble = visible[bIdx];
    const paper = papers[bIdx];
    const isBgPixel = (idx: number) => matchesPaperBackground(srcRgba, lum[idx], idx * 4, paper);

    const [ymin, xmin, ymax, xmax] = seedBubble.box_2d;
    const sx0 = Math.max(0, Math.floor((xmin / 1000) * gw));
    const sx1 = Math.min(gw - 1, Math.ceil((xmax / 1000) * gw));
    const sy0 = Math.max(0, Math.floor((ymin / 1000) * gh));
    const sy1 = Math.min(gh - 1, Math.ceil((ymax / 1000) * gh));

    const runOpenFallback = () => {
      handled[bIdx] = 1;
      const wy0 = Math.max(0, sy0 - 150);
      const wy1 = Math.min(gh - 1, sy1 + 150);
      const wx0 = Math.max(0, sx0 - 45);
      const wx1 = Math.min(gw - 1, sx1 + 45);
      for (let y = wy0; y <= wy1; y += 1) {
        for (let x = wx0; x <= wx1; x += 1) {
          if (isBgPixel(y * gw + x)) cleanBgMask[y * gw + x] = 1;
        }
      }
      refinedBoxes[seedBubble.id] = cleanOpenTextCluster(
        srcRgba,
        lum,
        gw,
        gh,
        seedBubble.box_2d,
        paper,
        eraseMask,
        fallbackRgb
      );
      cleanedBubbleIds.add(seedBubble.id);
      expandDirty(wx0, wy0, wx1, wy1);
    };

    if (seedBubble.regionType === 'sfx') {
      runOpenFallback();
      continue;
    }

    const isErodedBg = (x: number, y: number, idx: number) =>
      isBgPixel(idx) &&
      (x === 0 || isBgPixel(idx - 1)) &&
      (x + 1 === gw || isBgPixel(idx + 1)) &&
      (y === 0 || isBgPixel(idx - gw)) &&
      (y + 1 === gh || isBgPixel(idx + gw));

    visitStamp += 1;
    let head = 0;
    let tail = 0;
    for (let y = sy0; y <= sy1; y += 2) {
      for (let x = sx0; x <= sx1; x += 2) {
        const idx = y * gw + x;
        if (bfsVisited[idx] !== visitStamp && isErodedBg(x, y, idx)) {
          bfsVisited[idx] = visitStamp;
          bfsQueue[tail++] = idx;
        }
      }
    }

    let leaked = tail === 0;
    let rx0 = gw - 1;
    let ry0 = gh - 1;
    let rx1 = 0;
    let ry1 = 0;

    while (!leaked && head < tail) {
      if (tail > maxBubbleArea) {
        leaked = true;
        break;
      }
      const cur = bfsQueue[head++];
      const cx = cur % gw;
      const cy = (cur - cx) / gw;
      if (cx < rx0) rx0 = cx;
      if (cx > rx1) rx1 = cx;
      if (cy < ry0) ry0 = cy;
      if (cy > ry1) ry1 = cy;

      if (cx > 0 && bfsVisited[cur - 1] !== visitStamp && isErodedBg(cx - 1, cy, cur - 1)) {
        bfsVisited[cur - 1] = visitStamp;
        bfsQueue[tail++] = cur - 1;
      }
      if (cx + 1 < gw && bfsVisited[cur + 1] !== visitStamp && isErodedBg(cx + 1, cy, cur + 1)) {
        bfsVisited[cur + 1] = visitStamp;
        bfsQueue[tail++] = cur + 1;
      }
      if (cy > 0 && bfsVisited[cur - gw] !== visitStamp && isErodedBg(cx, cy - 1, cur - gw)) {
        bfsVisited[cur - gw] = visitStamp;
        bfsQueue[tail++] = cur - gw;
      }
      if (cy + 1 < gh && bfsVisited[cur + gw] !== visitStamp && isErodedBg(cx, cy + 1, cur + gw)) {
        bfsVisited[cur + gw] = visitStamp;
        bfsQueue[tail++] = cur + gw;
      }
    }

    rx0 = Math.max(0, rx0 - 1);
    ry0 = Math.max(0, ry0 - 1);
    rx1 = Math.min(gw - 1, rx1 + 1);
    ry1 = Math.min(gh - 1, ry1 + 1);
    const rw = Math.max(1, rx1 - rx0 + 1);
    const rh = Math.max(1, ry1 - ry0 + 1);
    let enclosedOk = !leaked && tail >= 48;
    const roiBg = enclosedOk ? new Uint8Array(rw * rh) : new Uint8Array(0);

    if (enclosedOk) {
      for (let i = 0; i < tail; i += 1) {
        const gIdx = bfsQueue[i];
        const gx = gIdx % gw;
        const gy = (gIdx - gx) / gw;
        for (let dy = -1; dy <= 1; dy += 1) {
          const ny = gy + dy;
          if (ny < ry0 || ny > ry1) continue;
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = gx + dx;
            if (nx >= rx0 && nx <= rx1 && isBgPixel(ny * gw + nx)) {
              roiBg[(ny - ry0) * rw + (nx - rx0)] = 1;
            }
          }
        }
      }

      let wallPerim = 0;
      let totalPerim = 0;
      let bgArea = 0;
      const checkDir = (nx: number, ny: number) => {
        if (nx < 0 || nx >= gw || ny < 0 || ny >= gh) {
          totalPerim += 1;
        } else if (nx < rx0 || nx > rx1 || ny < ry0 || ny > ry1 || !roiBg[(ny - ry0) * rw + (nx - rx0)]) {
          totalPerim += 1;
          if (!isBgPixel(ny * gw + nx)) wallPerim += 1;
        }
      };

      for (let ly = 0; ly < rh; ly += 1) {
        for (let lx = 0; lx < rw; lx += 1) {
          if (!roiBg[ly * rw + lx]) continue;
          bgArea += 1;
          const gx = rx0 + lx;
          const gy = ry0 + ly;
          checkDir(gx - 1, gy);
          checkDir(gx + 1, gy);
          checkDir(gx, gy - 1);
          checkDir(gx, gy + 1);
        }
      }

      const isLargePanel =
        rw * rh > totalPixels * 0.16 &&
        bgArea / (rw * rh) > 0.88 &&
        seedBubble.regionType !== 'narration';
      if (isLargePanel || (totalPerim > 0 ? wallPerim / totalPerim : 0) < 0.6) enclosedOk = false;
    }

    if (!enclosedOk) {
      runOpenFallback();
      continue;
    }

    const groupIndices: number[] = [bIdx];
    handled[bIdx] = 1;
    for (let j = bIdx + 1; j < visible.length; j += 1) {
      if (handled[j] || papers[j].isDark !== paper.isDark || visible[j].regionType === 'sfx') continue;
      const [jy0, jx0, jy1, jx1] = visible[j].box_2d;
      const bx0 = Math.max(rx0, Math.floor((jx0 / 1000) * gw));
      const bx1 = Math.min(rx1, Math.ceil((jx1 / 1000) * gw));
      const by0 = Math.max(ry0, Math.floor((jy0 / 1000) * gh));
      const by1 = Math.min(ry1, Math.ceil((jy1 / 1000) * gh));
      if (bx1 < bx0 || by1 < by0) continue;

      let hits = 0;
      let checks = 0;
      const stX = Math.max(1, Math.floor((bx1 - bx0) / 6));
      const stY = Math.max(1, Math.floor((by1 - by0) / 6));
      for (let y = by0; y <= by1; y += stY) {
        for (let x = bx0; x <= bx1; x += stX) {
          checks += 1;
          if (roiBg[(y - ry0) * rw + (x - rx0)]) hits += 1;
        }
      }
      if (checks > 0 && hits / checks >= 0.22) {
        handled[j] = 1;
        groupIndices.push(j);
      }
    }

    const rect: BoundingRect = { x0: rx0, y0: ry0, x1: rx1, y1: ry1 };
    const { enclosedRoi, dist } = eraseEnclosedBubbleTextHoles(
      roiBg,
      rect,
      gw,
      gh,
      groupIndices.map((idx) => visible[idx].box_2d),
      paper,
      cleanBgMask,
      eraseMask,
      fallbackRgb
    );
    expandDirty(rx0, ry0, rx1, ry1);

    const seeds = groupIndices.map((idx) => ({ id: visible[idx].id, box_2d: visible[idx].box_2d }));
    const owner = partitionEnclosedLobes(enclosedRoi, dist, rect, gw, gh, seeds);
    for (let k = 0; k < groupIndices.length; k += 1) {
      const b = visible[groupIndices[k]];
      refinedBoxes[b.id] = computeSafeLobeBox(owner, k, dist, rect, gw, gh, b.box_2d, b.regionType === 'narration');
      cleanedBubbleIds.add(b.id);
    }
  }

  const outRgba = new Uint8ClampedArray(totalPixels * 4);
  if (dirtyBounds.x1 >= dirtyBounds.x0 && dirtyBounds.y1 >= dirtyBounds.y0) {
    inpaintErasedRunsToOverlay(srcRgba, outRgba, eraseMask, cleanBgMask, fallbackRgb, gw, dirtyBounds, overlayOnly);
  } else if (!overlayOnly) {
    outRgba.set(srcRgba);
  }

  return { overlayWidth: gw, overlayHeight: gh, overlayRgba: outRgba, refinedBoxes, cleanedBubbleIds, sampledColors };
}

export function renderCleanedBubblesToCanvas(
  img: HTMLImageElement,
  bubbles: SpeechBubble[],
  targetCanvas: HTMLCanvasElement,
  overlayOnly = true,
  maxDim = MAX_WORKING_DIM
): BubbleCleanAnalysis | null {
  if (!img.naturalWidth || !img.naturalHeight) return null;
  try {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const gw = Math.max(1, Math.round(img.naturalWidth * scale));
    const gh = Math.max(1, Math.round(img.naturalHeight * scale));
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = gw;
    srcCanvas.height = gh;
    const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
    if (!srcCtx) return null;

    srcCtx.drawImage(img, 0, 0, gw, gh);
    const srcData = srcCtx.getImageData(0, 0, gw, gh).data;
    const analysis = analyzeAndCleanBubblePixels(srcData, gw, gh, bubbles, overlayOnly);
    targetCanvas.width = gw;
    targetCanvas.height = gh;
    const outCtx = targetCanvas.getContext('2d');
    if (!outCtx) return null;
    outCtx.putImageData(new ImageData(new Uint8ClampedArray(analysis.overlayRgba), gw, gh), 0, 0);
    return analysis;
  } catch {
    return null;
  }
}
