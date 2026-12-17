import { useEffect, useRef } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  EyeOff,
  Minus,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import type { SpeechBubble } from '../../types/manga.types.ts';
import { attachDialogLightDismissFallback } from '../../utils/lightDismissFallback.ts';

interface BubbleEditorModalProps {
  isOpen: boolean;
  bubble: SpeechBubble | null;
  pageIndex: number | null;
  onClose: () => void;
  onUpdateBubble: (pageIndex: number, bubbleId: string, patch: Partial<SpeechBubble>) => void;
}

export function BubbleEditorModal({
  isOpen,
  bubble,
  pageIndex,
  onClose,
  onUpdateBubble,
}: BubbleEditorModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    return attachDialogLightDismissFallback(dialogRef.current);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleChange = (patch: Partial<SpeechBubble>) => {
    if (pageIndex === null || !bubble) return;
    onUpdateBubble(pageIndex, bubble.id, patch);
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="bubble-editor-title"
      onClose={onClose}
      className="m-auto w-[92vw] max-w-md rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl sm:p-6 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
    >
      {bubble && pageIndex !== null && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <h2 id="bubble-editor-title" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Sửa lời thoại (Trang {pageIndex + 1})
            </h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Đóng hộp thoại chỉnh sửa"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800/70">
            <span className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Văn bản gốc</span>
            <p className="mt-1 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
              {bubble.originalText || '(Không có chữ gốc)'}
            </p>
          </div>

          <div>
            <label
              htmlFor="bubble-translated-textarea"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Nội dung Tiếng Việt hiển thị
            </label>
            <textarea
              id="bubble-translated-textarea"
              autoFocus
              rows={3}
              value={bubble.translatedText}
              onChange={(e) => handleChange({ translatedText: e.target.value })}
              className="w-full rounded-lg border border-zinc-300 bg-white p-2.5 text-sm text-zinc-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800/70">
              <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Cỡ chữ ({Math.round((bubble.fontScale || 1) * 100)}%)
              </span>
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleChange({
                      fontScale: Math.max(0.65, Number(((bubble.fontScale || 1) - 0.1).toFixed(2))),
                    })
                  }
                  aria-label="Giảm cỡ chữ"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChange({ fontScale: 1 })}
                  className="h-8 flex-1 cursor-pointer rounded-md border border-zinc-200 bg-white text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  Mặc định
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleChange({
                      fontScale: Math.min(1.8, Number(((bubble.fontScale || 1) + 0.1).toFixed(2))),
                    })
                  }
                  aria-label="Tăng cỡ chữ"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800/70">
              <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">Căn chỉnh vị trí</span>
              <div className="mt-2 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => handleChange({ offsetX: (bubble.offsetX || 0) - 0.6 })}
                  aria-label="Sang trái"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChange({ offsetY: (bubble.offsetY || 0) - 0.6 })}
                  aria-label="Lên trên"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChange({ offsetY: (bubble.offsetY || 0) + 0.6 })}
                  aria-label="Xuống dưới"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChange({ offsetX: (bubble.offsetX || 0) + 0.6 })}
                  aria-label="Sang phải"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChange({ offsetX: 0, offsetY: 0 })}
                  title="Đặt lại vị trí gốc"
                  aria-label="Đặt lại vị trí gốc"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                handleChange({ hidden: true });
                dialogRef.current?.close();
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50"
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ẩn khung này</span>
            </button>

            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="inline-flex h-10 cursor-pointer items-center rounded-lg bg-blue-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Xong
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
