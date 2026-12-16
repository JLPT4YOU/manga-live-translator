import React from 'react';
import { BookOpen, Eye, KeyRound, Languages, Link2, Loader2, Maximize2, Sparkles } from 'lucide-react';
import type { ReaderViewMode } from '../../types/manga.types.ts';

interface HeaderBarProps {
  urlInput: string;
  onUrlInputChange: (val: string) => void;
  onSubmitUrl: (e: React.FormEvent) => void;
  isExtracting: boolean;
  hasChapter: boolean;
  viewMode: ReaderViewMode;
  onViewModeChange: (mode: ReaderViewMode) => void;
  onPeekStart: () => void;
  onPeekEnd: () => void;
  hasActiveApiKey: boolean;
  onOpenSettings: () => void;
  onResetHome: () => void;
  onEnterFocusMode: () => void;
}

export function HeaderBar({
  urlInput,
  onUrlInputChange,
  onSubmitUrl,
  isExtracting,
  hasChapter,
  viewMode,
  onViewModeChange,
  onPeekStart,
  onPeekEnd,
  hasActiveApiKey,
  onOpenSettings,
  onResetHome,
  onEnterFocusMode,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A0B10]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6 sm:py-3">
        <button
          type="button"
          onClick={onResetHome}
          className="group flex items-center gap-2.5 text-left focus:outline-none"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 shadow-lg shadow-amber-500/25 transition-transform group-hover:scale-105">
            <Languages className="h-5 w-5 stroke-[2.4]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold tracking-tight text-white">
                MangaFlow
              </span>
              <span className="rounded-md border border-amber-400/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                AI Live
              </span>
            </div>
            <p className="hidden text-[11px] text-slate-400 sm:block">
              Dịch & chèn thoại trực tiếp trên web
            </p>
          </div>
        </button>

        {hasChapter && (
          <form
            onSubmit={onSubmitUrl}
            className="order-3 flex w-full flex-1 items-center gap-2 md:order-2 md:max-w-md lg:max-w-lg"
          >
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={urlInput}
                onChange={(e) => onUrlInputChange(e.target.value)}
                placeholder="Dán link chương tiếp theo hoặc link ảnh..."
                aria-label="Đường dẫn chương truyện"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-2 pr-3 pl-9 text-xs text-white placeholder-slate-400 transition focus:border-amber-400/60 focus:bg-white/10 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isExtracting}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              {isExtracting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>Tải link</span>
            </button>
          </form>
        )}

        <div className="order-2 flex items-center gap-2 md:order-3">
          {hasChapter && (
            <>
              <div className="hidden items-center rounded-xl border border-white/10 bg-white/5 p-0.5 sm:flex">
                {(
                  [
                    ['translated', 'Bản dịch'],
                    ['original', 'Bản gốc'],
                    ['split', 'Song song'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onViewModeChange(mode)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      viewMode === mode
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onEnterFocusMode}
                title="Đọc toàn màn hình, ẩn thanh công cụ (Phím F)"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25 sm:px-3 sm:py-2"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Toàn màn hình</span>
              </button>

              <button
                type="button"
                onPointerDown={onPeekStart}
                onPointerUp={onPeekEnd}
                onPointerLeave={onPeekEnd}
                title="Nhấn giữ chuột (hoặc giữ phím Alt) để xem chữ gốc bên dưới"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition select-none hover:border-white/25 hover:bg-white/10 active:scale-95 sm:px-3 sm:py-2"
              >
                <Eye className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden lg:inline">Giữ xem gốc</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-amber-400/50 hover:bg-white/10"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                hasActiveApiKey ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'animate-pulse bg-amber-400'
              }`}
            />
            <KeyRound className="h-3.5 w-3.5 text-amber-300" />
            <span>Cấu hình AI</span>
          </button>

          {!hasChapter && (
            <span className="hidden items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-400 sm:inline-flex">
              <BookOpen className="h-3.5 w-3.5 text-sky-400" />
              Đa ngôn ngữ → Việt
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
