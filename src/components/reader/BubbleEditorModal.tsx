import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, EyeOff, Minus, Plus, RotateCcw, X } from 'lucide-react';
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
      className="m-auto w-[92vw] max-w-md rounded-3xl border border-white/15 bg-[#131622] p-6 text-slate-100 shadow-2xl"
    >
      {bubble && pageIndex !== null && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h1 id="bubble-editor-title" className="text-base font-extrabold text-white">
              Chỉnh sửa khung thoại (Trang {pageIndex + 1})
            </h1>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Đóng hộp thoại chỉnh sửa"
              className="cursor-pointer rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="rounded-2xl border border-white/8 bg-black/30 p-3">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Văn bản gốc nhận diện được
            </span>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">
              {bubble.originalText || '(Không có chữ gốc)'}
            </p>
          </div>

          <div>
            <label
              htmlFor="bubble-translated-textarea"
              className="mb-1.5 block text-xs font-semibold text-amber-300"
            >
              Lời dịch Tiếng Việt hiển thị trong khung thoại
            </label>
            <textarea
              id="bubble-translated-textarea"
              autoFocus
              rows={3}
              value={bubble.translatedText}
              onChange={(e) => handleChange({ translatedText: e.target.value })}
              className="w-full rounded-2xl border border-white/12 bg-[#0A0B10] p-3 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-3">
              <span className="block text-[11px] font-semibold text-slate-400">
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
                  className="cursor-pointer rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChange({ fontScale: 1 })}
                  className="flex-1 cursor-pointer rounded-lg bg-white/5 py-1 text-xs font-semibold text-slate-300 hover:bg-white/15"
                >
                  Chuẩn
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleChange({
                      fontScale: Math.min(1.8, Number(((bubble.fontScale || 1) + 0.1).toFixed(2))),
                    })
                  }
                  aria-label="Tăng cỡ chữ"
                  className="cursor-pointer rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-3">
              <span className="block text-[11px] font-semibold text-slate-400">
                Dịch chuyển vị trí nhẹ
              </span>
              <div className="mt-2 flex items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={() => handleChange({ offsetX: (bubble.offsetX || 0) - 0.6 })}
                  aria-label="Sang trái"
                  className="cursor-pointer rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChange({ offsetY: (bubble.offsetY || 0) - 0.6 })}
                  aria-label="Lên trên"
                  className="cursor-pointer rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChange({ offsetY: (bubble.offsetY || 0) + 0.6 })}
                  aria-label="Xuống dưới"
                  className="cursor-pointer rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChange({ offsetX: (bubble.offsetX || 0) + 0.6 })}
                  aria-label="Sang phải"
                  className="cursor-pointer rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChange({ offsetX: 0, offsetY: 0 })}
                  title="Đặt lại vị trí gốc"
                  aria-label="Đặt lại vị trí gốc"
                  className="cursor-pointer rounded-lg bg-white/5 p-1.5 text-slate-400 hover:bg-white/15 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                handleChange({ hidden: true });
                dialogRef.current?.close();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span>Ẩn khung này</span>
            </button>

            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="cursor-pointer rounded-xl bg-amber-500 px-5 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400"
            >
              Hoàn tất
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
