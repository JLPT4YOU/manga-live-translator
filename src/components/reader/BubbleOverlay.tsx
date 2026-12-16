import type { MangaFontStyle, SpeechBubble } from '../../types/manga.types.ts';
import { computeBubbleLayout, getFontFamilyCss } from '../../utils/bubbleGeometry.ts';

interface BubbleOverlayProps {
  bubble: SpeechBubble;
  renderedWidth: number;
  renderedHeight: number;
  fontStyle: MangaFontStyle;
  onSelectBubble: (bubble: SpeechBubble) => void;
}

export function BubbleOverlay({
  bubble,
  renderedWidth,
  renderedHeight,
  fontStyle,
  onSelectBubble,
}: BubbleOverlayProps) {
  if (bubble.hidden) return null;

  const layout = computeBubbleLayout(bubble, renderedWidth, renderedHeight);
  const bg = bubble.fillColor || (bubble.isDarkBackground ? '#14161F' : '#FFFFFF');
  const fg = bubble.textColor || (bubble.isDarkBackground ? '#F8FAFC' : '#0F172A');

  return (
    <button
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
        backgroundColor: bg,
        color: fg,
        borderRadius: layout.borderRadius,
        boxShadow: `0 0 5px 3px ${bg}`,
        fontFamily: getFontFamilyCss(fontStyle),
        fontSize: `${layout.fontSizePx}px`,
      }}
      className="group absolute z-10 flex cursor-pointer items-center justify-center p-1 text-center leading-[1.22] font-semibold tracking-[-0.01em] break-words transition-shadow hover:z-20 hover:ring-2 hover:ring-amber-400 focus:z-20 focus:ring-2 focus:ring-amber-400 focus:outline-none"
    >
      <span className="max-h-full w-full overflow-hidden">{bubble.translatedText}</span>
    </button>
  );
}
