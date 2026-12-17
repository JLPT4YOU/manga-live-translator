import { useCallback, useEffect, useState } from 'react';
import type { ChapterMeta, MangaPageItem } from '../types/manga.types.ts';

export function useFocusAndKeys(
  chapterMeta: ChapterMeta | null,
  pages: MangaPageItem[],
  onPeekChange: (peeking: boolean) => void
) {
  const [isFocusMode, setIsFocusMode] = useState(false);

  const enterFocusMode = useCallback(() => {
    setIsFocusMode(true);
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        void document.documentElement.requestFullscreen();
      }
    } catch {
      // iOS Safari Zen Mode fallback
    }
  }, []);

  const exitFocusMode = useCallback(() => {
    setIsFocusMode(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        void document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) setIsFocusMode(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') onPeekChange(true);
      const target = e.target as HTMLElement | null;
      const inInput =
        (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) ||
        Boolean(target?.isContentEditable);
      if (!inInput && !document.querySelector('dialog[open]') && (e.key === 'f' || e.key === 'F')) {
        if (chapterMeta && pages.length > 0) {
          e.preventDefault();
          if (isFocusMode) exitFocusMode();
          else enterFocusMode();
        }
      }
      if (e.key === 'Escape' && isFocusMode && !document.fullscreenElement) exitFocusMode();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') onPeekChange(false);
    };
    const onBlur = () => onPeekChange(false);

    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [chapterMeta, pages.length, isFocusMode, enterFocusMode, exitFocusMode, onPeekChange]);

  return { isFocusMode, enterFocusMode, exitFocusMode };
}
