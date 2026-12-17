import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  GripHorizontal,
  Plus,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { SpeechBubble } from '../../types/manga.types.ts';
import { BubbleEditorFields } from './BubbleEditorFields.tsx';

interface Props {
  bubble: SpeechBubble;
  pageIndex: number;
  pageBubbles: SpeechBubble[];
  autoFill: string;
  autoText: string;
  onSelect: (bubbleId: string) => void;
  onPatch: (patch: Partial<SpeechBubble>) => void;
  onAdd: () => void;
  onDelete: () => void;
  onClose: () => void;
}

const iconBtn =
  'inline-flex h-8 min-w-8 cursor-pointer items-center justify-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700';

/**
 * Non-modal floating editor: the manga page stays fully visible and interactive behind it.
 * Drag the grip handle (or focus it and use arrow keys) to move the panel out of the way.
 */
export function BubbleEditorPanel({
  bubble,
  pageIndex,
  pageBubbles,
  autoFill,
  autoText,
  onSelect,
  onPatch,
  onAdd,
  onDelete,
  onClose,
}: Props) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const initialRef = useRef<{ id: string; data: SpeechBubble } | null>(null);
  if (initialRef.current?.id !== bubble.id) initialRef.current = { id: bubble.id, data: bubble };

  const idx = pageBubbles.findIndex((b) => b.id === bubble.id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const moveTo = (left: number, top: number) => {
    const el = panelRef.current;
    if (!el) return;
    setPos({
      left: Math.max(0, Math.min(left, window.innerWidth - el.offsetWidth)),
      top: Math.max(0, Math.min(top, window.innerHeight - 48)),
    });
  };

  const restore = () => {
    const init = initialRef.current?.data;
    if (!init) return;
    onPatch({
      translatedText: init.translatedText,
      fontScale: init.fontScale,
      customBox: init.customBox,
      offsetX: init.offsetX,
      offsetY: init.offsetY,
      forceSolid: init.forceSolid,
      fillColorOverride: init.fillColorOverride,
      textColorOverride: init.textColorOverride,
      hidden: init.hidden,
    });
  };

  return (
    <div
      ref={panelRef}
      data-bubble-editor
      role="region"
      aria-label={`Chỉnh sửa khung thoại, trang ${pageIndex + 1}`}
      onKeyDown={(e) => e.stopPropagation()}
      style={
        pos
          ? { left: pos.left, top: pos.top, right: 'auto', bottom: 'auto', width: 'min(360px, calc(100vw - 16px))' }
          : undefined
      }
      className={`fixed z-50 flex max-h-[72vh] flex-col rounded-xl border border-zinc-300 bg-white/97 text-zinc-900 shadow-2xl backdrop-blur dark:border-zinc-700 dark:bg-zinc-900/97 dark:text-zinc-100 ${
        pos ? '' : 'inset-x-2 bottom-2 sm:inset-x-auto sm:right-3 sm:bottom-3 sm:w-[360px]'
      }`}
    >
      <div className="flex items-center gap-1 border-b border-zinc-200 p-1.5 dark:border-zinc-800">
        <button
          type="button"
          aria-label="Kéo để di chuyển bảng chỉnh sửa. Dùng phím mũi tên để dời."
          title="Kéo để di chuyển bảng"
          onPointerDown={(e) => {
            if (e.button !== 0 || !panelRef.current) return;
            const r = panelRef.current.getBoundingClientRect();
            dragRef.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (dragRef.current && e.currentTarget.hasPointerCapture(e.pointerId)) {
              moveTo(e.clientX - dragRef.current.dx, e.clientY - dragRef.current.dy);
            }
          }}
          onPointerUp={() => (dragRef.current = null)}
          onKeyDown={(e) => {
            const r = panelRef.current?.getBoundingClientRect();
            const step = 15;
            const d: Record<string, [number, number]> = {
              ArrowLeft: [-step, 0],
              ArrowRight: [step, 0],
              ArrowUp: [0, -step],
              ArrowDown: [0, step],
            };
            if (r && d[e.key]) {
              e.preventDefault();
              moveTo(r.left + d[e.key][0], r.top + d[e.key][1]);
            }
          }}
          style={{ touchAction: 'none' }}
          className="inline-flex h-8 flex-1 cursor-grab items-center justify-center gap-2 rounded-md text-xs font-semibold text-zinc-600 select-none active:cursor-grabbing dark:text-zinc-300"
        >
          <GripHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>
            Sửa thoại · Trang {pageIndex + 1} · {idx + 1}/{pageBubbles.length}
          </span>
        </button>
        <button type="button" className={iconBtn} aria-label={collapsed ? 'Mở rộng' : 'Thu gọn'} onClick={() => setCollapsed((v) => !v)}>
          {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        <button type="button" className={iconBtn} aria-label="Đóng bảng chỉnh sửa (Esc)" onClick={onClose}>
          <X className="h-4 w-4" />
        </button>
      </div>

      {!collapsed && (
        <>
          <div className="overflow-y-auto p-3">
            <BubbleEditorFields bubble={bubble} autoFill={autoFill} autoText={autoText} onPatch={onPatch} />
          </div>

          <div className="flex flex-wrap items-center gap-1 border-t border-zinc-200 p-2 dark:border-zinc-800">
            <button type="button" className={iconBtn} disabled={idx <= 0} aria-label="Khung trước" onClick={() => onSelect(pageBubbles[idx - 1].id)}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" className={iconBtn} disabled={idx >= pageBubbles.length - 1} aria-label="Khung sau" onClick={() => onSelect(pageBubbles[idx + 1].id)}>
              <ChevronRight className="h-4 w-4" />
            </button>
            <button type="button" className={iconBtn} title="Thêm khung chữ mới giữa trang" onClick={onAdd}>
              <Plus className="h-4 w-4" />
              <span>Thêm</span>
            </button>
            <button type="button" className={iconBtn} title="Khôi phục như lúc mở" onClick={restore}>
              <Undo2 className="h-4 w-4" />
            </button>
            <button type="button" className={iconBtn} title={bubble.hidden ? 'Hiện lại khung' : 'Ẩn khung'} onClick={() => onPatch({ hidden: !bubble.hidden })}>
              {bubble.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
            <button
              type="button"
              title="Xoá khung này"
              onClick={onDelete}
              className="inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-red-50 px-2 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ml-auto inline-flex h-8 cursor-pointer items-center rounded-md bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Xong
            </button>
          </div>
        </>
      )}
    </div>
  );
}
