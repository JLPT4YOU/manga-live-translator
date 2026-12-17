import { createContext, useContext } from 'react';
import type { SpeechBubble } from '../../types/manga.types.ts';

export interface BubbleSelection {
  pageIndex: number;
  bubbleId: string;
}

export interface BubbleEditApi {
  selected: BubbleSelection | null;
  select: (pageIndex: number, bubbleId: string) => void;
  patch: (pageIndex: number, bubbleId: string, patch: Partial<SpeechBubble>) => void;
}

const noop = () => undefined;

export const BubbleEditContext = createContext<BubbleEditApi>({
  selected: null,
  select: noop,
  patch: noop,
});

export function useBubbleEdit(): BubbleEditApi {
  return useContext(BubbleEditContext);
}
