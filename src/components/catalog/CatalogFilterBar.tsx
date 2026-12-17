import { useState } from 'react';
import { EyeOff, Filter, Flame, MinusCircle, Search, Tag, UserPen, X } from 'lucide-react';
import type { GallerySortMode } from '../../types/nhentai.types.ts';
import type { CatalogQueryParams } from '../../utils/chapterRouter.ts';
import { TagArtistFilterPanel } from './TagArtistFilterPanel.tsx';

interface CatalogFilterBarProps {
  params: CatalogQueryParams;
  hiddenByBlacklistCount: number;
  suggestedArtists: string[];
  onChangeParams: (patch: Partial<CatalogQueryParams>) => void;
  onResetFilters: () => void;
}

const SORT_OPTIONS: Array<{ id: GallerySortMode; label: string }> = [
  { id: 'date', label: 'Mới nhất' },
  { id: 'popular-today', label: 'Hot hôm nay' },
  { id: 'popular-week', label: 'Hot tuần' },
  { id: 'popular', label: 'Phổ biến' },
];

const LANG_OPTIONS: Array<{ id: 'all' | 'japanese' | 'english' | 'chinese'; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'japanese', label: 'Japanese Raw' },
  { id: 'english', label: 'English' },
  { id: 'chinese', label: 'Chinese' },
];

export function CatalogFilterBar({
  params,
  hiddenByBlacklistCount,
  suggestedArtists,
  onChangeParams,
  onResetFilters,
}: CatalogFilterBarProps) {
  const [panelOpen, setPanelOpen] = useState(false);

  const currentSort = params.sort || 'date';
  const currentLang = params.lang || 'all';
  const activeTags = params.tags || [];
  const excludedTags = params.excludeTags || [];
  const tagArtistCount =
    (params.artist ? 1 : 0) +
    (params.tagId ? 1 : 0) +
    activeTags.length +
    excludedTags.length;

  const hasActiveFilter = Boolean(
    params.q || tagArtistCount > 0 || currentLang !== 'all' || currentSort !== 'date'
  );

  const removeIncludedTag = (target: string) => {
    const next = activeTags.filter((t) => t !== target);
    onChangeParams({ tags: next.length > 0 ? next : undefined, page: 1 });
  };

  const removeExcludedTag = (target: string) => {
    const next = excludedTags.filter((t) => t !== target);
    onChangeParams({ excludeTags: next.length > 0 ? next : undefined, page: 1 });
  };

  return (
    <div className="mb-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Sắp xếp danh sách truyện"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900"
        >
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={currentSort === opt.id}
              onClick={() => onChangeParams({ sort: opt.id, page: 1 })}
              className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                currentSort === opt.id
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
              }`}
            >
              {opt.id !== 'date' && <Flame className="h-3 w-3" aria-hidden="true" />}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Lọc theo ngôn ngữ"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900"
          >
            {LANG_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={currentLang === opt.id}
                onClick={() => onChangeParams({ lang: opt.id, page: 1 })}
                className={`h-8 cursor-pointer rounded-lg px-2.5 text-xs font-medium transition-colors ${
                  currentLang === opt.id
                    ? 'bg-blue-600 text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-expanded={panelOpen}
            onClick={() => setPanelOpen((v) => !v)}
            className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
              panelOpen || tagArtistCount > 0
                ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tag &amp; Tác giả</span>
            {tagArtistCount > 0 && (
              <span className="rounded-full bg-blue-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                {tagArtistCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {panelOpen && (
        <TagArtistFilterPanel
          params={params}
          suggestedArtists={suggestedArtists}
          onChangeParams={onChangeParams}
        />
      )}

      {(params.q || tagArtistCount > 0 || hiddenByBlacklistCount > 0) && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {params.q && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-medium text-blue-800 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300">
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tìm: &ldquo;{params.q}&rdquo;</span>
              <button
                type="button"
                onClick={() => onChangeParams({ q: undefined, page: 1 })}
                aria-label="Xoá từ khoá tìm kiếm"
                className="cursor-pointer rounded p-0.5 hover:bg-blue-200/60 dark:hover:bg-blue-900/60"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          )}

          {params.artist && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-medium text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300">
              <UserPen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tác giả: {params.artist}</span>
              <button
                type="button"
                onClick={() => onChangeParams({ artist: undefined, page: 1 })}
                aria-label={`Bỏ lọc tác giả ${params.artist}`}
                className="cursor-pointer rounded p-0.5 hover:bg-indigo-200/60 dark:hover:bg-indigo-900/60"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          )}

          {params.tagId && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Nhãn: {params.tagName || `#${params.tagId}`}</span>
              <button
                type="button"
                onClick={() => onChangeParams({ tagId: undefined, tagName: undefined, page: 1 })}
                aria-label="Bỏ lọc nhãn"
                className="cursor-pointer rounded p-0.5 hover:bg-emerald-200/60 dark:hover:bg-emerald-900/60"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          )}

          {activeTags.map((tag) => (
            <span
              key={`in-${tag}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tag: {tag}</span>
              <button
                type="button"
                onClick={() => removeIncludedTag(tag)}
                aria-label={`Bỏ lọc tag ${tag}`}
                className="cursor-pointer rounded p-0.5 hover:bg-emerald-200/60 dark:hover:bg-emerald-900/60"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}

          {excludedTags.map((tag) => (
            <span
              key={`ex-${tag}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trừ: {tag}</span>
              <button
                type="button"
                onClick={() => removeExcludedTag(tag)}
                aria-label={`Bỏ loại trừ tag ${tag}`}
                className="cursor-pointer rounded p-0.5 hover:bg-rose-200/60 dark:hover:bg-rose-900/60"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}

          {hiddenByBlacklistCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              <EyeOff className="h-3 w-3" aria-hidden="true" />
              <span>Đã ẩn {hiddenByBlacklistCount} bộ theo Blacklist</span>
            </span>
          )}

          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="cursor-pointer text-xs font-medium text-zinc-500 underline hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      )}
    </div>
  );
}
