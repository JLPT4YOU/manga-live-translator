import React from 'react';
import { AlertCircle, ArrowRight, BookOpen, History, KeyRound, Link2, Loader2 } from 'lucide-react';

interface HeroLauncherProps {
  urlInput: string;
  onUrlInputChange: (val: string) => void;
  onSubmitUrl: (e: React.FormEvent) => void;
  onLoadDemo: () => void;
  onOpenSettings: () => void;
  isExtracting: boolean;
  extractError: string | null;
  hasActiveApiKey: boolean;
  webpOnly: boolean;
  onWebpOnlyChange: (val: boolean) => void;
  historyCount: number;
  onOpenHistory: () => void;
}

export function HeroLauncher({
  urlInput,
  onUrlInputChange,
  onSubmitUrl,
  onLoadDemo,
  onOpenSettings,
  isExtracting,
  extractError,
  hasActiveApiKey,
  webpOnly,
  onWebpOnlyChange,
  historyCount,
  onOpenHistory,
}: HeroLauncherProps) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4">
          <h1 className="text-lg font-bold tracking-tight text-zinc-900 sm:text-xl dark:text-zinc-100">
            Mở chương truyện để đọc & dịch
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500 sm:text-sm dark:text-zinc-400">
            Dán đường dẫn chương truyện (MangaDex, trang web đọc truyện, hoặc danh sách link ảnh) để
            tải trang và chèn bản dịch Tiếng Việt trực tiếp.
          </p>
        </div>

        <form onSubmit={onSubmitUrl} className="space-y-3">
          <div className="relative">
            <Link2
              className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-zinc-400 dark:text-zinc-500"
              aria-hidden="true"
            />
            <textarea
              id="chapter-url-input"
              rows={2}
              value={urlInput}
              onChange={(e) => onUrlInputChange(e.target.value)}
              aria-label="Đường dẫn chương truyện hoặc danh sách link ảnh"
              placeholder="https://mangadex.org/chapter/... hoặc dán một/nhiều link ảnh .webp, .jpg, .png"
              className="w-full resize-y rounded-lg border border-zinc-300 bg-zinc-50/60 py-2.5 pr-3.5 pl-10 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500 dark:focus:bg-zinc-800"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs text-zinc-600 select-none dark:text-zinc-400">
              <input
                type="checkbox"
                checked={webpOnly}
                onChange={(e) => onWebpOnlyChange(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 accent-blue-600 dark:border-zinc-600"
              />
              <span>Chỉ lấy ảnh .webp (bỏ qua banner quảng cáo)</span>
            </label>

            <button
              type="submit"
              disabled={isExtracting || !urlInput.trim()}
              className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Đang tải trang...</span>
                </>
              ) : (
                <>
                  <span>Mở & Dịch chương</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </form>

        {extractError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{extractError}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3.5 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <BookOpen className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
              <span>Đọc thử chương mẫu</span>
            </button>

            {historyCount > 0 && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <History className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span>Lịch sử đọc dịch ({historyCount})</span>
              </button>
            )}
          </div>

          {!hasActiveApiKey && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/40"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thiết lập API Key để dịch link web</span>
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
