import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { SpeechBubble } from '../types/manga.types.ts';
import type { Box2D } from '../utils/bubbleLobePartition.ts';
import { renderCleanedBubblesToCanvas } from '../utils/bubbleMaskCleaner.ts';

interface CleanOverlayState {
  signature: string;
  refinedBoxes: Record<string, Box2D>;
  cleanedIds: Set<string>;
}

const EMPTY_CLEAN_STATE: CleanOverlayState = {
  signature: '',
  refinedBoxes: {},
  cleanedIds: new Set<string>(),
};

/**
 * Manages the pixel-level Canvas clean overlay for a single manga page.
 * Re-runs segmentation & ink erasing only when image load or bubble geometry/visibility changes,
 * keeping text edits and position nudges instant.
 */
export function useBubbleCanvasCleaner(
  imgRef: RefObject<HTMLImageElement | null>,
  imgLoaded: boolean,
  displayUrl: string,
  pageIndex: number,
  bubbles: SpeechBubble[],
  onApplyColors: (pageIndex: number, enriched: SpeechBubble[]) => void
) {
  const cleanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cleanState, setCleanState] = useState<CleanOverlayState>(EMPTY_CLEAN_STATE);

  const geometrySignature = useMemo(() => {
    if (!imgLoaded || bubbles.length === 0) return '';
    return `${displayUrl}::${bubbles
      .map(
        (b) =>
          `${b.id}:${b.box_2d.join(',')}:${b.hidden ? 1 : 0}:${b.isDarkBackground ? 1 : 0}:${b.regionType}`
      )
      .join('|')}`;
  }, [imgLoaded, displayUrl, bubbles]);

  useEffect(() => {
    const canvas = cleanCanvasRef.current;
    const img = imgRef.current;
    if (!geometrySignature || !img || !canvas || bubbles.length === 0) {
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      if (cleanState.signature !== '') {
        setCleanState(EMPTY_CLEAN_STATE);
      }
      return;
    }

    const analysis = renderCleanedBubblesToCanvas(img, bubbles, canvas, true);
    if (!analysis) {
      setCleanState({
        signature: geometrySignature,
        refinedBoxes: {},
        cleanedIds: new Set<string>(),
      });
      return;
    }

    setCleanState({
      signature: geometrySignature,
      refinedBoxes: analysis.refinedBoxes,
      cleanedIds: analysis.cleanedBubbleIds,
    });

    const needsColorSync = bubbles.some((b) => !b.hidden && (!b.fillColor || !b.textColor));
    if (needsColorSync) {
      const enriched = bubbles.map((b) => {
        const sampled = analysis.sampledColors[b.id];
        if (!sampled || (b.fillColor && b.textColor)) return b;
        return { ...b, fillColor: sampled.fillColor, textColor: sampled.textColor };
      });
      onApplyColors(pageIndex, enriched);
    }
  }, [geometrySignature, bubbles, imgRef, onApplyColors, pageIndex, cleanState.signature]);

  const isReady = cleanState.signature === geometrySignature && geometrySignature !== '';

  return {
    cleanCanvasRef,
    refinedBoxes: isReady ? cleanState.refinedBoxes : EMPTY_CLEAN_STATE.refinedBoxes,
    cleanedBubbleIds: isReady ? cleanState.cleanedIds : EMPTY_CLEAN_STATE.cleanedIds,
  };
}
