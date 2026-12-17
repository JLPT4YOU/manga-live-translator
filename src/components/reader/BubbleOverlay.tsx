import { useLayoutEffect, useRef, useState } from 'react';
import type { MangaFontStyle, SpeechBubble } from '../../types/manga.types.ts';
import { computeBubbleLayout, getFontFamilyCss } from '../../utils/bubbleGeometry.ts';
import type { Box2D } from '../../utils/bubbleLobePartition.ts';
import { ensureContrastingTextColor } from '../../utils/bubblePixelOps.ts';
import { nudgeBox, useBubbleDragResize, type DragBox, type DragMode } from '../../hooks/useBubbleDragResize.ts';
import { useBubbleEdit } from './BubbleEditContext.tsx';

interface BubbleOverlayProps {
  bubble: SpeechBubble;
  pageIndex: number;
  renderedWidth: number;
  renderedHeight: number;
  fontStyle: MangaFontStyle;
  fontScale?: number;
  refinedBox?: Box2D;
  isCanvasCleaned?: boolean;
  sampledColor?: { fillColor: string; textColor: string };
  onSelectBubble: (bubble: SpeechBubble) => void;
}

const HANDLES: Array<{ mode: DragMode; cls: string }> = [
  { mode: 'nw', cls: '-top-1.5 -left-1.5 cursor-nwse-resize' },
  { mode: 'ne', cls: '-top-1.5 -right-1.5 cursor-nesw-resize' },
  { mode: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
  { mode: 'se', cls: '-right-1.5 -bottom-1.5 cursor-nwse-resize' },
];

export function BubbleOverlay({
  bubble,
  pageIndex,
  renderedWidth,
  renderedHeight,
  fontStyle,
  fontScale = 1,
  refinedBox,
  isCanvasCleaned = false,
  sampledColor,
  onSelectBubble,
}: BubbleOverlayProps) {
  const edit = useBubbleEdit();
  const isSelected = edit.selected?.pageIndex === pageIndex && edit.selected.bubbleId === bubble.id;
  const boxRef = useRef<HTMLDivElement | null>(null);
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const layout = computeBubbleLayout(bubble, renderedWidth, renderedHeight, fontScale, refinedBox);

  const baseBox: DragBox = [
    layout.topPercent * 10,
    layout.leftPercent * 10,
    (layout.topPercent + layout.heightPercent) * 10,
    (layout.leftPercent + layout.widthPercent) * 10,
  ];
  const commitBox = (box: DragBox) =>
    edit.patch(pageIndex, bubble.id, { customBox: box, offsetX: 0, offsetY: 0 });

  const drag = useBubbleDragResize({
    enabled: isSelected,
    baseBox,
    getContainer: () => boxRef.current?.parentElement ?? null,
    onCommit: commitBox,
  });

  const view = drag.draftBox
    ? {
        top: drag.draftBox[0] / 10,
        left: drag.draftBox[1] / 10,
        width: (drag.draftBox[3] - drag.draftBox[1]) / 10,
        height: (drag.draftBox[2] - drag.draftBox[0]) / 10,
      }
    : {
        top: layout.topPercent,
        left: layout.leftPercent,
        width: layout.widthPercent,
        height: layout.heightPercent,
      };

  const [fittedFontPx, setFittedFontPx] = useState(layout.fontSizePx);

  useLayoutEffect(() => {
    const el = boxRef.current;
    const span = spanRef.current;
    if (!el || !span || bubble.hidden) return;

    const maxW = Math.max(12, el.clientWidth - 6);
    const maxH = Math.max(12, el.clientHeight - 4);
    let currentSize = layout.fontSizePx;
    el.style.fontSize = `${currentSize}px`;

    const minReadable = Math.max(7.5, Number((8.5 * fontScale).toFixed(1)));
    let guard = 0;
    while (
      guard < 60 &&
      currentSize > minReadable &&
      (span.offsetHeight > maxH || span.scrollWidth > maxW)
    ) {
      currentSize = Math.max(minReadable, Number((currentSize - 0.5).toFixed(1)));
      el.style.fontSize = `${currentSize}px`;
      guard += 1;
    }
    setFittedFontPx(currentSize);
  }, [
    bubble.translatedText,
    bubble.hidden,
    layout.fontSizePx,
    view.width,
    view.height,
    renderedWidth,
    renderedHeight,
    fontStyle,
    fontScale,
  ]);

  if (bubble.hidden) return null;

  const autoBg =
    sampledColor?.fillColor || bubble.fillColor || (bubble.isDarkBackground ? '#14161F' : '#FFFFFF');
  const bg = bubble.fillColorOverride || autoBg;
  const fg = bubble.textColorOverride || ensureContrastingTextColor(bg, bubble.isDarkBackground);
  const transparent = isCanvasCleaned && !bubble.forceSolid && !bubble.fillColorOverride;

  const select = () => {
    if (drag.wasDragged()) {
      drag.clearDragged();
      return;
    }
    onSelectBubble(bubble);
  };

  return (
    <div
      ref={boxRef}
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      onClick={(e) => {
        e.stopPropagation();
        select();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onSelectBubble(bubble);
          return;
        }
        if (!isSelected) return;
        if (e.key === 'Escape') {
          e.stopPropagation();
          return;
        }
        const next = nudgeBox(baseBox, e.key, e.shiftKey);
        if (next) {
          e.preventDefault();
          e.stopPropagation();
          commitBox(next);
        }
      }}
      {...drag.bind('move')}
      title={`Gốc: ${bubble.originalText}\n(Bấm để chỉnh sửa; khi đang chọn có thể kéo để di chuyển)`}
      style={{
        top: `${view.top}%`,
        left: `${view.left}%`,
        width: `${view.width}%`,
        height: `${view.height}%`,
        backgroundColor: transparent ? 'transparent' : bg,
        color: fg,
        borderRadius: transparent ? '10px' : bubble.regionType === 'narration' ? '4px' : '12px',
        boxShadow: transparent ? 'none' : `0 0 3px 2px ${bg}`,
        fontFamily: getFontFamilyCss(fontStyle),
        fontSize: `${fittedFontPx}px`,
        touchAction: isSelected ? 'none' : undefined,
        cursor: isSelected ? 'move' : 'pointer',
      }}
      className={`absolute z-10 flex items-center justify-center px-0.5 py-0.5 text-center leading-[1.15] font-semibold tracking-[-0.015em] break-words [overflow-wrap:anywhere] whitespace-pre-line select-none ${
        isSelected
          ? 'z-30 outline-2 outline-offset-1 outline-blue-500 outline-dashed'
          : 'hover:z-20 hover:ring-2 hover:ring-blue-500 focus:z-20 focus:ring-2 focus:ring-blue-500/30'
      } focus:outline-none`}
    >
      <span ref={spanRef} className="w-full [overflow-wrap:anywhere]">
        {bubble.translatedText}
      </span>
      {isSelected &&
        HANDLES.map((h) => (
          <span
            key={h.mode}
            aria-hidden="true"
            {...drag.bind(h.mode)}
            style={{ touchAction: 'none' }}
            className={`absolute h-3.5 w-3.5 rounded-sm border-2 border-white bg-blue-600 shadow ${h.cls}`}
          />
        ))}
    </div>
  );
}
