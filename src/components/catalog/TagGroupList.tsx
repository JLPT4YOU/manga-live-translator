import { useState } from 'react';
import { Ban, EyeOff } from 'lucide-react';
import type { GalleryTag, GalleryTagType } from '../../types/nhentai.types.ts';

interface TagGroupListProps {
  tags: GalleryTag[];
  blacklistedTags: string[];
  onSelectTag: (tag: GalleryTag) => void;
  onToggleBlacklistTag: (tagName: string) => void;
}

const GROUP_ORDER: Array<{ type: GalleryTagType; label: string }> = [
  { type: 'parody', label: 'Nguyên tác' },
  { type: 'character', label: 'Nhân vật' },
  { type: 'artist', label: 'Tác giả' },
  { type: 'group', label: 'Nhóm' },
  { type: 'tag', label: 'Thể loại' },
  { type: 'language', label: 'Ngôn ngữ' },
  { type: 'category', label: 'Danh mục' },
];

export function TagGroupList({
  tags,
  blacklistedTags,
  onSelectTag,
  onToggleBlacklistTag,
}: TagGroupListProps) {
  const [blockMode, setBlockMode] = useState(false);
  const blockedSet = new Set(blacklistedTags.map((t) => t.toLowerCase()));

  const grouped = GROUP_ORDER.map((group) => ({
    ...group,
    items: tags.filter((t) => t.type === group.type),
  })).filter((g) => g.items.length > 0);

  if (grouped.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider dark:text-zinc-400">
          Thẻ phân loại
        </span>
        <button
          type="button"
          onClick={() => setBlockMode((v) => !v)}
          aria-pressed={blockMode}
          className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
            blockMode
              ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300'
              : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
          }`}
        >
          <Ban className="h-3 w-3" aria-hidden="true" />
          <span>{blockMode ? 'Đang chọn tag để ẩn' : 'Ẩn tag'}</span>
        </button>
      </div>

      <div className="space-y-2">
        {grouped.map((group) => (
          <div key={group.type} className="flex flex-wrap items-baseline gap-1.5">
            <span className="w-20 shrink-0 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {group.label}:
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {group.items.map((tag) => {
                const isBlocked = blockedSet.has(tag.name.toLowerCase());
                return (
                  <button
                    key={`${tag.type}-${tag.id}`}
                    type="button"
                    onClick={() => (blockMode ? onToggleBlacklistTag(tag.name) : onSelectTag(tag))}
                    title={
                      blockMode
                        ? isBlocked
                          ? `Bỏ ẩn tag "${tag.name}"`
                          : `Thêm "${tag.name}" vào danh sách ẩn`
                        : `Xem truyện theo tag "${tag.name}"`
                    }
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-xs transition-colors ${
                      isBlocked
                        ? 'border-red-300 bg-red-50 text-red-700 line-through dark:border-red-800/70 dark:bg-red-950/40 dark:text-red-300'
                        : blockMode
                          ? 'border-amber-300 bg-amber-50/70 text-zinc-800 hover:border-red-400 hover:bg-red-50 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-zinc-200'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:border-blue-500 dark:hover:bg-blue-950/50 dark:hover:text-blue-300'
                    }`}
                  >
                    {isBlocked && <EyeOff className="h-3 w-3 shrink-0" aria-hidden="true" />}
                    <span className="font-medium">{tag.name}</span>
                    {typeof tag.count === 'number' && tag.count > 0 && (
                      <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                        {tag.count >= 1000
                          ? `${(tag.count / 1000).toFixed(1)}k`
                          : tag.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
