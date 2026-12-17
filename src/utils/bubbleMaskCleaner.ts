import type { SpeechBubble } from '../types/manga.types.ts';
import {
  computeSafeLobeBox,
  partitionEnclosedLobes,
  type Box2D,
} from './bubbleLobePartition.ts';
import { cleanOpenBubbleGlyphs } from './bubbleOpenCleaner.ts';
import {
  fillClosedBubbleInterior,
  samplePaperColorInBox,
  type SampledPaperColor,
} from './bubblePixelOps.ts';
import { findEnclosedBubbleRoi } from './bubbleRoiFlood.ts';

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

  const outRgba = new Uint8ClampedArray(totalPixels * 4);
  if (!overlayOnly) outRgba.set(srcRgba);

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

  for (let bIdx = 0; bIdx < visible.length; bIdx += 1) {
    if (handled[bIdx]) continue;
    const seedBubble = visible[bIdx];
    const paper = papers[bIdx];
    handled[bIdx] = 1;

    if (seedBubble.regionType === 'sfx') {
      refinedBoxes[seedBubble.id] = cleanOpenBubbleGlyphs(
        srcRgba,
        lum,
        outRgba,
        gw,
        gh,
        seedBubble.box_2d,
        paper
      );
      continue;
    }

    const roi = findEnclosedBubbleRoi(
      srcRgba,
      lum,
      gw,
      gh,
      bIdx,
      visible,
      handled,
      paper
    );

    if (!roi) {
      refinedBoxes[seedBubble.id] = cleanOpenBubbleGlyphs(
        srcRgba,
        lum,
        outRgba,
        gw,
        gh,
        seedBubble.box_2d,
        paper
      );
      continue;
    }

    const { rect, enclosedRoi, wallMaskRoi, groupIndices } = roi;
    for (const idx of groupIndices) handled[idx] = 1;

    const layoutDist = fillClosedBubbleInterior(
      srcRgba,
      lum,
      outRgba,
      enclosedRoi,
      wallMaskRoi,
      rect,
      gw,
      gh,
      paper
    );

    const seeds = groupIndices.map((idx) => ({ id: visible[idx].id, box_2d: visible[idx].box_2d }));
    const owner = partitionEnclosedLobes(enclosedRoi, layoutDist, rect, gw, gh, seeds);

    for (let k = 0; k < groupIndices.length; k += 1) {
      const b = visible[groupIndices[k]];
      cleanedBubbleIds.add(b.id);
      refinedBoxes[b.id] = computeSafeLobeBox(
        owner,
        k,
        layoutDist,
        rect,
        gw,
        gh,
        b.box_2d,
        b.regionType === 'narration'
      );
    }
  }

  return {
    overlayWidth: gw,
    overlayHeight: gh,
    overlayRgba: outRgba,
    refinedBoxes,
    cleanedBubbleIds,
    sampledColors,
  };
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
