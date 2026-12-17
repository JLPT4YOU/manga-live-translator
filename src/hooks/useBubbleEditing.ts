import { useMemo, useState } from 'react';
import type { MangaPageItem, SpeechBubble } from '../types/manga.types.ts';
import { ensureContrastingTextColor } from '../utils/bubblePixelOps.ts';
import type { BubbleSelection } from '../components/reader/BubbleEditContext.tsx';

interface Params {
  pages: MangaPageItem[];
  updateBubble: (pageIndex: number, bubbleId: string, patch: Partial<SpeechBubble>) => void;
  addBubble: (pageIndex: number, bubble: SpeechBubble) => void;
  removeBubble: (pageIndex: number, bubbleId: string) => void;
}

/** State + actions for the floating bubble editor (select, add, delete, patch). */
export function useBubbleEditing({ pages, updateBubble, addBubble, removeBubble }: Params) {
  const [editingTarget, setEditingTarget] = useState<BubbleSelection | null>(null);

  const activeBubble: SpeechBubble | null = editingTarget
    ? pages[editingTarget.pageIndex]?.bubbles.find((b) => b.id === editingTarget.bubbleId) || null
    : null;

  const editApi = useMemo(
    () => ({
      selected: editingTarget,
      select: (pageIndex: number, bubbleId: string) => setEditingTarget({ pageIndex, bubbleId }),
      patch: updateBubble,
    }),
    [editingTarget, updateBubble]
  );

  const addManualBubble = () => {
    if (!editingTarget) return;
    const id = `manual-${Date.now()}`;
    const box: [number, number, number, number] = [420, 330, 540, 670];
    addBubble(editingTarget.pageIndex, {
      id,
      box_2d: box,
      customBox: box,
      originalText: '',
      translatedText: 'Nhập nội dung...',
      regionType: 'bubble',
      isDarkBackground: false,
      forceSolid: true,
      isManual: true,
    });
    setEditingTarget({ pageIndex: editingTarget.pageIndex, bubbleId: id });
  };

  const deleteActiveBubble = () => {
    if (!editingTarget || !activeBubble) return;
    const list = pages[editingTarget.pageIndex]?.bubbles ?? [];
    const i = list.findIndex((b) => b.id === editingTarget.bubbleId);
    const neighbor = list[i + 1] ?? list[i - 1];
    removeBubble(editingTarget.pageIndex, editingTarget.bubbleId);
    setEditingTarget(neighbor ? { pageIndex: editingTarget.pageIndex, bubbleId: neighbor.id } : null);
  };

  const autoFill = activeBubble?.fillColor || (activeBubble?.isDarkBackground ? '#14161F' : '#FFFFFF');
  const autoText = ensureContrastingTextColor(autoFill, activeBubble?.isDarkBackground);

  return {
    editingTarget,
    setEditingTarget,
    activeBubble,
    editApi,
    addManualBubble,
    deleteActiveBubble,
    autoFill,
    autoText,
  };
}
