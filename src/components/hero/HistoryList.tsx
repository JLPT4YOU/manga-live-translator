import React, { useState } from 'react';
import { Check, ChevronRight, Clock, Pencil, Trash2, X } from 'lucide-react';
import type { CachedChapterRecord } from '../../utils/chapterCacheDb.ts';

interface HistoryListProps {
  history: CachedChapterRecord[];
  onOpenItem: (record: CachedChapterRecord) => void;
  onRenameItem: (sourceUrl: string, newTitle: string) => void;
  onDeleteItem: (sourceUrl: string) => void;
}

export function HistoryList({
  history,
  onOpenItem,
  onRenameItem,
  onDeleteItem,
}: HistoryListProps) {
  const [editingUrl, setEditingUrl] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  if (history.length === 0) return null;

  const startEdit = (item: CachedChapterRecord) => {
    setEditingUrl(item.sourceUrl);
    setDraftTitle(item.meta.title);
  };

  const cancelEdit = () => {
    setEditingUrl(null);
    setDraftTitle('');
  };

  const commitEdit = (e: React.FormEvent, sourceUrl: string) => {
    e.preventDefault();
    const trimmed = draftTitle.trim();
    if (trimmed) {
      onRenameItem(sourceUrl, trimmed);
    }
    setEditingUrl(null);
  };

  return (
    <section aria-labelledby="saved-chapters-heading" className="mt-6">
      <div className="mb-2.5 flex items-center justify-between px-0.5">
        <h2 id="saved-chapters-heading" className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
          Lịch sử đọc & bản dịch đã lưu
        </h2>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">{history.length} chương</span>
      </div>

      <div className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xs dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
        {history.map((item) => {
          const dateLabel = new Date(item.updatedAt).toLocaleDateString('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          });
          const resumePage = (item.lastPageIndex || 0) + 1;
          const hasProgress = (item.lastPageIndex || 0) > 0;
          const ratio =
            item.totalPages > 0 ? Math.min(100, Math.round((item.doneCount / item.totalPages) * 100)) : 0;

          return (
            <div
              key={item.sourceUrl}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors hover:bg-zinc-50 sm:px-4 sm:py-3 dark:hover:bg-zinc-800/60"
            >
              {editingUrl === item.sourceUrl ? (
                <form
                  onSubmit={(e) => commitEdit(e, item.sourceUrl)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onKeyDown={(e) => e.key === 'Escape' && cancelEdit()}
                    autoFocus
                    maxLength={120}
                    aria-label="Chỉnh sửa tiêu đề chương"
                    className="h-9 min-w-0 flex-1 rounded-lg border border-blue-500 bg-white px-2.5 text-sm font-medium text-zinc-900 focus:outline-none dark:bg-zinc-800 dark:text-zinc-100"
                  />
                  <button
                    type="submit"
                    title="Lưu tiêu đề"
                    aria-label="Lưu tiêu đề"
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-blue-600 text-white transition-colors hover:bg-blue-700"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={cancelEdit}
                    title="Huỷ"
                    aria-label="Huỷ sửa tiêu đề"
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenItem(item)}
                    className="group flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-zinc-900 group-hover:text-blue-600 dark:text-zinc-100 dark:group-hover:text-blue-400">
                        {item.meta.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                        {hasProgress && (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                            Trang {resumePage}/{item.totalPages}
                          </span>
                        )}
                        <span>
                          Đã dịch {item.doneCount}/{item.totalPages} ({ratio}%)
                        </span>
                        <span className="inline-flex items-center gap-1 text-zinc-400 dark:text-zinc-500">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {dateLabel}
                        </span>
                      </div>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600 dark:text-zinc-600 dark:group-hover:text-blue-400"
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    title="Sửa tiêu đề"
                    aria-label={`Sửa tiêu đề ${item.meta.title}`}
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.sourceUrl)}
                    title="Xoá chương đã lưu"
                    aria-label={`Xoá ${item.meta.title} khỏi lịch sử`}
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-zinc-500 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
