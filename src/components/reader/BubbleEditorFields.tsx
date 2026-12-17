import { Minus, Plus, RotateCcw } from 'lucide-react';
import type { SpeechBubble } from '../../types/manga.types.ts';
import { cssColorToHex } from '../../utils/colorUtils.ts';

interface Props {
  bubble: SpeechBubble;
  autoFill: string;
  autoText: string;
  onPatch: (patch: Partial<SpeechBubble>) => void;
}

const btn =
  'inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-md border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700';
const label = 'mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400';

export function BubbleEditorFields({ bubble, autoFill, autoText, onPatch }: Props) {
  const scale = bubble.fontScale || 1;

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="bubble-text" className={label}>
          Nội dung hiển thị (Enter = xuống dòng)
        </label>
        <textarea
          id="bubble-text"
          autoFocus
          rows={3}
          value={bubble.translatedText}
          onChange={(e) => onPatch({ translatedText: e.target.value })}
          className="w-full rounded-lg border border-zinc-300 bg-white p-2 text-sm text-zinc-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
        />
        <details className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
          <summary className="cursor-pointer select-none">Xem văn bản gốc</summary>
          <p className="mt-1 rounded-md bg-zinc-50 p-2 text-xs text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
            {bubble.originalText || '(Không có chữ gốc)'}
          </p>
        </details>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <span className={label}>Cỡ chữ ({Math.round(scale * 100)}%)</span>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Giảm cỡ chữ" className={btn} onClick={() => onPatch({ fontScale: Math.max(0.5, Number((scale - 0.1).toFixed(2))) })}>
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button type="button" className={`${btn} flex-1`} onClick={() => onPatch({ fontScale: 1 })}>
              100%
            </button>
            <button type="button" aria-label="Tăng cỡ chữ" className={btn} onClick={() => onPatch({ fontScale: Math.min(2.2, Number((scale + 0.1).toFixed(2))) })}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div>
          <span className={label}>Màu chữ / nền</span>
          <div className="flex items-center gap-1">
            <input
              type="color"
              aria-label="Màu chữ"
              value={cssColorToHex(bubble.textColorOverride || autoText, '#0f172a')}
              onChange={(e) => onPatch({ textColorOverride: e.target.value })}
              className="h-8 w-9 cursor-pointer rounded-md border border-zinc-200 bg-white p-0.5 dark:border-zinc-700"
            />
            <input
              type="color"
              aria-label="Màu nền"
              value={cssColorToHex(bubble.fillColorOverride || autoFill, '#ffffff')}
              onChange={(e) => onPatch({ fillColorOverride: e.target.value, forceSolid: true })}
              className="h-8 w-9 cursor-pointer rounded-md border border-zinc-200 bg-white p-0.5 dark:border-zinc-700"
            />
            <button
              type="button"
              title="Về màu tự động"
              aria-label="Về màu tự động"
              className={btn}
              onClick={() => onPatch({ textColorOverride: undefined, fillColorOverride: undefined })}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-zinc-200 p-2 text-xs text-zinc-700 dark:border-zinc-700 dark:text-zinc-300">
        <input
          type="checkbox"
          checked={Boolean(bubble.forceSolid)}
          onChange={(e) => onPatch({ forceSolid: e.target.checked })}
          className="mt-0.5 h-4 w-4 cursor-pointer"
        />
        <span>
          <strong className="font-semibold">Phủ nền đặc</strong> – che hết chữ gốc còn sót (kéo khung ra rộng hơn chữ gốc).
        </span>
      </label>

      <p className="text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
        Mẹo: kéo khung xanh trên trang để di chuyển, kéo 4 góc để đổi kích thước; phím mũi tên = nhích khung,
        Shift + mũi tên = đổi kích thước.
      </p>

      {(bubble.customBox || bubble.offsetX || bubble.offsetY) && (
        <button
          type="button"
          className={`${btn} w-full`}
          onClick={() => onPatch({ customBox: undefined, offsetX: 0, offsetY: 0 })}
        >
          Về vị trí / kích thước tự động
        </button>
      )}
    </div>
  );
}
