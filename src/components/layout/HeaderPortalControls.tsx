import React from 'react';
import { Compass, History, Library, Link2, Search } from 'lucide-react';
import type { PortalTab } from '../../utils/chapterRouter.ts';

interface HeaderPortalControlsProps {
  activePortalTab: PortalTab;
  onSelectPortalTab: (tab: PortalTab) => void;
  bookmarkCount: number;
  historyCount: number;
  localSearch: string;
  onLocalSearchChange: (val: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
}

export function HeaderPortalNav({
  activePortalTab,
  onSelectPortalTab,
  bookmarkCount,
  historyCount,
}: Pick<
  HeaderPortalControlsProps,
  'activePortalTab' | 'onSelectPortalTab' | 'bookmarkCount' | 'historyCount'
>) {
  const portalTabs: Array<{ id: PortalTab; label: string; Icon: typeof Compass; badge?: number }> = [
    { id: 'catalog', label: 'Khám phá', Icon: Compass },
    { id: 'library', label: 'Tủ truyện', Icon: Library, badge: bookmarkCount || undefined },
    { id: 'history', label: 'Lịch sử', Icon: History, badge: historyCount || undefined },
    { id: 'paste', label: 'Dán link', Icon: Link2 },
  ];

  return (
    <nav
      aria-label="Điều hướng chính"
      className="order-3 grid w-full grid-cols-4 gap-1 sm:order-2 sm:flex sm:w-auto sm:items-center sm:gap-1"
    >
      {portalTabs.map(({ id, label, Icon, badge }) => {
        const active = activePortalTab === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onSelectPortalTab(id)}
            className={`inline-flex h-8 min-w-0 cursor-pointer items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-medium transition-colors sm:justify-start sm:gap-1.5 sm:px-2.5 sm:text-xs ${
              active
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
            {badge ? (
              <span
                className={`hidden rounded-full px-1.5 py-0.2 text-[10px] font-semibold sm:inline-flex ${
                  active
                    ? 'bg-white/20 text-white dark:bg-zinc-900/20 dark:text-zinc-900'
                    : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                {badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}

export function HeaderDesktopSearch({
  localSearch,
  onLocalSearchChange,
  onSearchSubmit,
}: Pick<HeaderPortalControlsProps, 'localSearch' | 'onLocalSearchChange' | 'onSearchSubmit'>) {
  return (
    <form onSubmit={onSearchSubmit} className="order-3 hidden max-w-xs flex-1 md:flex lg:max-w-sm">
      <div className="relative w-full">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={localSearch}
          onChange={(e) => onLocalSearchChange(e.target.value)}
          placeholder="Tìm truyện, tác giả hoặc #ID..."
          aria-label="Tìm truyện, tác giả hoặc mã số truyện"
          className="h-8 w-full rounded-lg border border-zinc-200 bg-zinc-50 pr-3 pl-8 text-xs text-zinc-900 placeholder-zinc-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500 dark:focus:bg-zinc-900"
        />
      </div>
    </form>
  );
}

export function HeaderMobileSearch({
  localSearch,
  onLocalSearchChange,
  onSearchSubmit,
}: Pick<HeaderPortalControlsProps, 'localSearch' | 'onLocalSearchChange' | 'onSearchSubmit'>) {
  return (
    <form
      onSubmit={onSearchSubmit}
      className="border-t border-zinc-100 px-2 py-1.5 md:hidden dark:border-zinc-800"
    >
      <div className="relative flex items-center gap-1.5">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={localSearch}
          onChange={(e) => onLocalSearchChange(e.target.value)}
          placeholder="Tìm truyện, tác giả hoặc #123456..."
          aria-label="Tìm truyện trên di động"
          className="h-9 flex-1 rounded-lg border border-zinc-200 bg-zinc-50 pr-3 pl-8 text-sm text-zinc-900 placeholder-zinc-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500 dark:focus:bg-zinc-900"
        />
        <button
          type="submit"
          className="h-9 cursor-pointer rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white"
        >
          Tìm
        </button>
      </div>
    </form>
  );
}
