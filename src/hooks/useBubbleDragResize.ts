import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export type DragBox = [number, number, number, number]; // [ymin, xmin, ymax, xmax] 0..1000
export type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se';

const MIN_W = 36;
const MIN_H = 28;

function applyDelta(mode: DragMode, box: DragBox, dx: number, dy: number): DragBox {
  let [y0, x0, y1, x1] = box;
  if (mode === 'move') {
    const w = x1 - x0;
    const h = y1 - y0;
    x0 = Math.max(0, Math.min(1000 - w, x0 + dx));
    y0 = Math.max(0, Math.min(1000 - h, y0 + dy));
    return [Math.round(y0), Math.round(x0), Math.round(y0 + h), Math.round(x0 + w)];
  }
  if (mode === 'nw' || mode === 'sw') x0 = Math.min(x1 - MIN_W, Math.max(0, x0 + dx));
  if (mode === 'ne' || mode === 'se') x1 = Math.max(x0 + MIN_W, Math.min(1000, x1 + dx));
  if (mode === 'nw' || mode === 'ne') y0 = Math.min(y1 - MIN_H, Math.max(0, y0 + dy));
  if (mode === 'sw' || mode === 'se') y1 = Math.max(y0 + MIN_H, Math.min(1000, y1 + dy));
  return [Math.round(y0), Math.round(x0), Math.round(y1), Math.round(x1)];
}

interface Options {
  enabled: boolean;
  baseBox: DragBox;
  getContainer: () => HTMLElement | null;
  onCommit: (box: DragBox) => void;
}

/** Pointer-capture drag (move) and corner resize for a bubble overlay. */
export function useBubbleDragResize({ enabled, baseBox, getContainer, onCommit }: Options) {
  const [draftBox, setDraftBox] = useState<DragBox | null>(null);
  const draftRef = useRef<DragBox | null>(null);
  const startRef = useRef<{
    mode: DragMode;
    px: number;
    py: number;
    box: DragBox;
    w: number;
    h: number;
  } | null>(null);
  const movedRef = useRef(false);

  const bind = (mode: DragMode) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (!enabled || e.button !== 0) return;
      const container = getContainer();
      if (!container) return;
      e.stopPropagation();
      const rect = container.getBoundingClientRect();
      startRef.current = {
        mode,
        px: e.clientX,
        py: e.clientY,
        box: baseBox,
        w: Math.max(1, rect.width),
        h: Math.max(1, rect.height),
      };
      movedRef.current = false;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      const s = startRef.current;
      if (!s || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
      e.stopPropagation();
      const dxPx = e.clientX - s.px;
      const dyPx = e.clientY - s.py;
      if (!movedRef.current && Math.hypot(dxPx, dyPx) < 4) return;
      movedRef.current = true;
      const next = applyDelta(s.mode, s.box, (dxPx / s.w) * 1000, (dyPx / s.h) * 1000);
      draftRef.current = next;
      setDraftBox(next);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLElement>) => {
      if (!startRef.current) return;
      e.stopPropagation();
      startRef.current = null;
      const finalBox = draftRef.current;
      draftRef.current = null;
      setDraftBox(null);
      if (finalBox) onCommit(finalBox);
    },
    onPointerCancel: () => {
      startRef.current = null;
      draftRef.current = null;
      setDraftBox(null);
    },
  });

  return { draftBox, bind, wasDragged: () => movedRef.current, clearDragged: () => (movedRef.current = false) };
}

export function nudgeBox(box: DragBox, key: string, shift: boolean): DragBox | null {
  const step = 3;
  const dx = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0;
  const dy = key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0;
  if (!dx && !dy) return null;
  return applyDelta(shift ? 'se' : 'move', box, dx, dy);
}
