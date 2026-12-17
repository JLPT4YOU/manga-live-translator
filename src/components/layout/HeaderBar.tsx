import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Link2,
  Loader2,
  Maximize2,
  Moon,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import type { ResolvedColorScheme } from '../../hooks/useColorScheme.ts';

interface HeaderBarProps {
  urlInput: string;
  onUrlInputChange: (val: string) => void;
  onSubmitUrl: (e: React.FormEvent) => void;
  isExtracting: boolean;
  hasChapter: boolean;
  hasActiveApiKey: boolean;
  resolvedTheme: ResolvedColorScheme;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onResetHome: () => void;
  onEnterFocusMode: () => void;
  progressPercent?: number;
  children?: React.ReactNode;
}

export function HeaderBar({
  urlInput,
  onUrlInputChange,
  onSubmitUrl,
  isExtracting,
  hasChapter,
  hasActiveApiKey,
  resolvedTheme,
  onToggleTheme,
  onOpenSettings,
  onResetHome,
  onEnterFocusMode,
  progressPercent,
  children,
}: HeaderBarProps) {
  const [urlBarOpen, setUrlBarOpen] = useState(false);

  useEffect(() => {
    if (!urlBarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUrlBarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [urlBarOpen]);

  const handleUrlSubmit = (e: React.FormEvent) => {
    onSubmitUrl(e);
    setUrlBarOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/95">
      <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-1.5 px-2 sm:gap-2 sm:px-4">
        <button
          type="button"
          onClick={onResetHome}
          title="Về trang chủ MangaFlow"
          aria-label="Về trang chủ MangaFlow"
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-lg text-left transition-colors hover:text-blue-600 dark:hover:text-blue-400"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </span>
          {!hasChapter && (
            <span className="text-sm font-bold tracking-tight text-zinc-900 sm:text-base dark:text-zinc-100">
              MangaFlow
            </span>
          )}
        </button>

        {hasChapter && children}

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {hasChapter && (
            <>
              <button
                type="button"
                onClick={() => setUrlBarOpen((v) => !v)}
                aria-expanded={urlBarOpen}
                aria-label="Mở link chương khác"
                title="Dán link chương khác"
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                  urlBarOpen
                    ? 'border-blue-500 bg-blue-50 text-blue-600 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-400'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                }`}
              >
                {urlBarOpen ? (
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onEnterFocusMode}
                aria-label="Chế độ toàn màn hình"
                title="Toàn màn hình (Phím F)"
                className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 sm:inline-flex dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <Maximize2 className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400" aria-hidden="true" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              resolvedTheme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
            }
            title={
              resolvedTheme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'
            }
            className={`${
              hasChapter ? 'hidden sm:inline-flex' : 'inline-flex'
            } h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700`}
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Cài đặt dịch thuật"
            title="Cài đặt dịch thuật"
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 sm:px-2.5 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                hasActiveApiKey ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400"
              aria-hidden="true"
            />
            <span className={hasChapter ? 'hidden xl:inline' : 'hidden sm:inline'}>Cài đặt</span>
          </button>
        </div>
      </div>

      {hasChapter && urlBarOpen && (
        <form
          onSubmit={handleUrlSubmit}
          className="border-t border-zinc-100 bg-zinc-50/95 px-2 py-2 sm:px-4 dark:border-zinc-800 dark:bg-zinc-900/95"
        >
          <div className="mx-auto flex max-w-2xl items-center gap-1.5">
            <div className="relative flex-1">
              <Link2
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="url"
                value={urlInput}
                onChange={(e) => onUrlInputChange(e.target.value)}
                placeholder="Dán link chương truyện tiếp theo..."
                aria-label="Đường dẫn chương truyện"
                autoFocus
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white pr-3 pl-8 text-sm text-zinc-900 placeholder-zinc-400 focus:border-blue-600 focus:outline-none sm:text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={isExtracting}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {isExtracting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Mở</span>
            </button>
          </div>
        </form>
      )}

      {hasChapter && typeof progressPercent === 'number' && (
        <div className="h-0.5 w-full bg-zinc-100 dark:bg-zinc-800">
          <div
            style={{ width: `${progressPercent}%` }}
            className="h-full bg-blue-600 transition-all duration-300"
          />
        </div>
      )}
    </header>
  );
}
