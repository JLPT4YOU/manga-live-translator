import { BookMarked, Clock, Trash2 } from 'lucide-react';
import type { CachedChapterRecord } from '../../utils/chapterCacheDb.ts';

interface HistoryListProps {
  history: CachedChapterRecord[];
  onOpenItem: (record: CachedChapterRecord) => void;
  onDeleteItem: (sourceUrl: string) => void;
}

export function HistoryList({ history, onOpenItem, onDeleteItem }: HistoryListProps) {
  if (history.length === 0) return null;

  return (
    <div className="mx-auto mt-8 max-w-3xl">
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <BookMarked className="h-4 w-4 text-amber-400" />
          <span>Truyện đã lưu Cache (Đọc lại 0 token)</span>
        </div>
        <span className="text-[11px] text-slate-400">{history.length} chương</span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {history.map((item) => {
          const dateLabel = new Date(item.updatedAt).toLocaleDateString('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          });
          return (
            <div
              key={item.sourceUrl}
              className="group flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#12141E]/85 p-3 transition hover:border-amber-400/40 hover:bg-white/[0.06]"
            >
              <button
                type="button"
                onClick={() => onOpenItem(item)}
                className="min-w-0 flex-1 cursor-pointer text-left focus:outline-none"
              >
                <div className="truncate text-xs font-bold text-white group-hover:text-amber-300">
                  {item.meta.title}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                  {(item.lastPageIndex || 0) > 0 && (
                    <>
                      <span className="font-semibold text-amber-300">
                        Đang đọc: Tr.{(item.lastPageIndex || 0) + 1}/{item.totalPages}
                      </span>
                      <span>•</span>
                    </>
                  )}
                  <span className="text-emerald-300">
                    Đã dịch {item.doneCount}/{item.totalPages}
                  </span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {dateLabel}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onDeleteItem(item.sourceUrl)}
                title="Xoá khỏi bộ nhớ Cache"
                aria-label="Xoá khỏi bộ nhớ Cache"
                className="cursor-pointer rounded-xl p-2 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
