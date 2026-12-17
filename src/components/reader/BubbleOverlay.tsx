import { useLayoutEffect, useRef, useState } from 'react';
import type { MangaFontStyle, SpeechBubble } from '../../types/manga.types.ts';
import { computeBubbleLayout, getFontFamilyCss } from '../../utils/bubbleGeometry.ts';
import type { Box2D } from '../../utils/bubbleLobePartition.ts';

interface BubbleOverlayProps {
  bubble: SpeechBubble;
  renderedWidth: number;
  renderedHeight: number;
  fontStyle: MangaFontStyle;
  fontScale?: number;
  refinedBox?: Box2D;
  isCanvasCleaned?: boolean;
  onSelectBubble: (bubble: SpeechBubble) => void;
}

export function BubbleOverlay({
  bubble,
  renderedWidth,
  renderedHeight,
  fontStyle,
  fontScale = 1,
  refinedBox,
  isCanvasCleaned = false,
  onSelectBubble,
}: BubbleOverlayProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const layout = computeBubbleLayout(
    bubble,
    renderedWidth,
    renderedHeight,
    fontScale,
    refinedBox
  );
  const [fittedFontPx, setFittedFontPx] = useState(layout.fontSizePx);

  // Measure actual rendered text box against bounded bubble height/width and shrink cleanly if needed
  useLayoutEffect(() => {
    const el = buttonRef.current;
    if (!el || bubble.hidden) return;

    let currentSize = layout.fontSizePx;
    el.style.fontSize = `${currentSize}px`;

    const minReadable = Math.max(6.5, Number((8.2 * fontScale).toFixed(1)));
    let guard = 0;
    while (
      guard < 22 &&
      currentSize > minReadable &&
      (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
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
    layout.widthPercent,
    layout.heightPercent,
    renderedWidth,
    renderedHeight,
    fontStyle,
    fontScale,
  ]);

  if (bubble.hidden) return null;

  const bg = bubble.fillColor || (bubble.isDarkBackground ? '#14161F' : '#FFFFFF');
  const fg = bubble.textColor || (bubble.isDarkBackground ? '#F8FAFC' : '#0F172A');

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onSelectBubble(bubble);
      }}
      title={`Gốc: ${bubble.originalText}\n(Bấm để chỉnh sửa khung thoại này)`}
      style={{
        top: `${layout.topPercent}%`,
        left: `${layout.leftPercent}%`,
        width: `${layout.widthPercent}%`,
        height: `${layout.heightPercent}%`,
        backgroundColor: isCanvasCleaned ? 'transparent' : bg,
        color: fg,
        borderRadius: isCanvasCleaned ? '10px' : layout.borderRadius,
        boxShadow: isCanvasCleaned ? 'none' : `0 0 5px 3px ${bg}`,
        textShadow: isCanvasCleaned
          ? `0 0 2px ${bg}, 0 0 3px ${bg}`
          : undefined,
        fontFamily: getFontFamilyCss(fontStyle),
        fontSize: `${fittedFontPx}px`,
      }}
      className="group absolute z-10 flex cursor-pointer items-center justify-center px-1 py-0.5 text-center leading-[1.16] font-semibold tracking-[-0.015em] break-words transition-shadow hover:z-20 hover:ring-2 hover:ring-blue-500 focus:z-20 focus:ring-2 focus:ring-blue-500/20 focus:outline-none"
    >
      <span className="max-h-full w-full">{bubble.translatedText}</span>
    </button>
  );
}
