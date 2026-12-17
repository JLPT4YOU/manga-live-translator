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
      className="m-auto w-[92vw] max-w-md rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl sm:p-6 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
    >
      <div className="space-y-4">
        <div>
          <h2 id="resume-dialog-title" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Đọc tiếp vị trí cũ?
          </h2>
          <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">{chapterTitle}</p>
        </div>

        <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300">
          Bạn đang đọc dở ở{' '}
          <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
            Trang {resumePageNumber} / {totalPages}
          </strong>
          .
        </p>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onStartOver}
            className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đọc từ trang 1</span>
          </button>

          <button
            type="button"
            autoFocus
            onClick={onResume}
            className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đọc tiếp trang {resumePageNumber}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
