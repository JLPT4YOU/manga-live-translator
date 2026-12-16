import { useEffect, useRef } from 'react';
import { BookOpen, RotateCcw } from 'lucide-react';
import { attachDialogLightDismissFallback } from '../../utils/lightDismissFallback.ts';

interface ResumePromptDialogProps {
  isOpen: boolean;
  chapterTitle: string;
  resumePageNumber: number; // 1-based
  totalPages: number;
  onResume: () => void;
  onStartOver: () => void;
}

export function ResumePromptDialog({
  isOpen,
  chapterTitle,
  resumePageNumber,
  totalPages,
  onResume,
  onStartOver,
}: ResumePromptDialogProps) {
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

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="resume-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onResume();
      }}
      className="m-auto w-[92vw] max-w-md rounded-3xl border border-white/15 bg-[#131622] p-6 text-slate-100 shadow-2xl"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 id="resume-dialog-title" className="text-base font-extrabold text-white">
              Bạn muốn đọc tiếp từ đâu?
            </h1>
            <p className="truncate text-xs text-slate-400">{chapterTitle}</p>
          </div>
        </div>

        <p className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-slate-300">
          Lần trước bạn đang đọc dở tới{' '}
          <strong className="text-amber-300">
            Trang {resumePageNumber} / {totalPages}
          </strong>
          . Bạn muốn nhảy thẳng tới vị trí đó hay đọc lại từ đầu?
        </p>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onStartOver}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Đọc từ đầu (Trang 1)</span>
          </button>

          <button
            type="button"
            autoFocus
            onClick={onResume}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Đọc tiếp Trang {resumePageNumber}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
