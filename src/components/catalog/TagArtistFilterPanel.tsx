import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus, Tags, UserPen, X } from 'lucide-react';
import type { CatalogQueryParams } from '../../utils/chapterRouter.ts';

interface TagArtistFilterPanelProps {
  params: CatalogQueryParams;
  suggestedArtists: string[];
  onChangeParams: (patch: Partial<CatalogQueryParams>) => void;
}

const QUICK_TAG_GROUPS: Array<{ label: string; tags: string[] }> = [
  {
    label: 'Định dạng',
    tags: ['full color', 'uncensored', 'multi-work series', 'story arc', 'webtoon', 'tankoubon'],
  },
  {
    label: 'Phổ biến',
    tags: [
      'sole female',
      'sole male',
      'romance',
      'schoolgirl uniform',
      'stockings',
      'glasses',
      'milf',
      'fantasy',
      'kemonomimi',
      'twintails',
      'maid',
      'office lady',
      'sister',
      'tomboy',
    ],
  },
];

export function TagArtistFilterPanel({
  params,
  suggestedArtists,
  onChangeParams,
}: TagArtistFilterPanelProps) {
  const [artistDraft, setArtistDraft] = useState(params.artist || '');
  const [tagDraft, setTagDraft] = useState('');

  useEffect(() => {
    setArtistDraft(params.artist || '');
  }, [params.artist]);

  const activeTags = params.tags || [];
  const excludedTags = params.excludeTags || [];
  const activeArtistLower = (params.artist || '').trim().toLowerCase();

  const applyArtist = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = artistDraft.trim();
    onChangeParams({ artist: clean || undefined, page: 1 });
  };

  const selectSuggestedArtist = (name: string) => {
    const isSame = name.trim().toLowerCase() === activeArtistLower;
    onChangeParams({ artist: isSame ? undefined : name.trim(), page: 1 });
  };

  const addTagsFromDraft = (mode: 'include' | 'exclude') => {
    const rawParts = tagDraft
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (rawParts.length === 0) return;

    let nextInclude = [...activeTags];
    let nextExclude = [...excludedTags];

    for (const part of rawParts) {
      const forcedExclude = part.startsWith('-');
      const cleanTag = (forcedExclude ? part.slice(1) : part).trim();
      if (!cleanTag) continue;

      if (mode === 'exclude' || forcedExclude) {
        nextInclude = nextInclude.filter((t) => t !== cleanTag);
        if (!nextExclude.includes(cleanTag)) nextExclude.push(cleanTag);
      } else {
        nextExclude = nextExclude.filter((t) => t !== cleanTag);
        if (!nextInclude.includes(cleanTag)) nextInclude.push(cleanTag);
      }
    }

    onChangeParams({
      tags: nextInclude.length > 0 ? nextInclude : undefined,
      excludeTags: nextExclude.length > 0 ? nextExclude : undefined,
      page: 1,
    });
    setTagDraft('');
  };

  const toggleQuickTag = (tag: string) => {
    const lower = tag.toLowerCase();
    if (excludedTags.includes(lower)) {
      const nextEx = excludedTags.filter((t) => t !== lower);
      onChangeParams({ excludeTags: nextEx.length > 0 ? nextEx : undefined, page: 1 });
      return;
    }
    const exists = activeTags.includes(lower);
    const nextIn = exists ? activeTags.filter((t) => t !== lower) : [...activeTags, lower];
    onChangeParams({ tags: nextIn.length > 0 ? nextIn : undefined, page: 1 });
  };

  return (
    <section
      aria-label="Bộ lọc Tag và Tác giả"
      className="rounded-xl border border-zinc-200 bg-white p-3.5 shadow-2xs sm:p-4 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-5 lg:border-r lg:border-zinc-100 lg:pr-4 dark:lg:border-zinc-800">
          <label
            htmlFor="catalog-artist-input"
            className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200"
          >
            <UserPen className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span>Lọc theo Tác giả (Artist)</span>
          </label>

          <form onSubmit={applyArtist} className="flex gap-1.5">
            <div className="relative flex-1">
              <input
                id="catalog-artist-input"
                type="text"
                value={artistDraft}
                onChange={(e) => setArtistDraft(e.target.value)}
                placeholder="Nhập tên tác giả (vd: alp, ratatatat74)..."
                className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 pr-7 pl-3 text-xs text-zinc-900 placeholder-zinc-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500 dark:focus:bg-zinc-900"
              />
              {artistDraft && (
                <button
                  type="button"
                  onClick={() => {
                    setArtistDraft('');
                    if (params.artist) onChangeParams({ artist: undefined, page: 1 });
                  }}
                  aria-label="Xoá tên tác giả"
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="h-9 shrink-0 cursor-pointer rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              Lọc
            </button>
          </form>

          {suggestedArtists.length > 0 && (
            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Tác giả trong trang / tủ truyện:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {suggestedArtists.slice(0, 10).map((artist) => {
                  const active = artist.toLowerCase() === activeArtistLower;
                  return (
                    <button
                      key={artist}
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectSuggestedArtist(artist)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-indigo-400 hover:text-indigo-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:border-indigo-500 dark:hover:text-indigo-300'
                      }`}
                    >
                      {active && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                      <span>{artist}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2.5 lg:col-span-7">
          <label
            htmlFor="catalog-tag-input"
            className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200"
          >
            <Tags className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Lọc theo Tag (kết hợp nhiều tag hoặc loại trừ)</span>
          </label>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              addTagsFromDraft('include');
            }}
            className="flex flex-wrap gap-1.5 sm:flex-nowrap"
          >
            <input
              id="catalog-tag-input"
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              placeholder="Nhập tag (cách nhau dấu phẩy, vd: full color, romance)..."
              className="h-9 min-w-[180px] flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 placeholder-zinc-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500 dark:focus:bg-zinc-900"
            />
            <button
              type="submit"
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bao gồm</span>
            </button>
            <button
              type="button"
              onClick={() => addTagsFromDraft('exclude')}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50"
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Loại trừ</span>
            </button>
          </form>

          <div className="space-y-1.5">
            {QUICK_TAG_GROUPS.map((group) => (
              <div key={group.label} className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {group.label}:
                </span>
                {group.tags.map((tag) => {
                  const isIncluded = activeTags.includes(tag);
                  const isExcluded = excludedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={isIncluded || isExcluded}
                      onClick={() => toggleQuickTag(tag)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        isIncluded
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : isExcluded
                            ? 'border-rose-400 bg-rose-50 text-rose-700 line-through dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                            : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-emerald-400 hover:text-emerald-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:border-emerald-500 dark:hover:text-emerald-300'
                      }`}
                    >
                      {isIncluded && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
