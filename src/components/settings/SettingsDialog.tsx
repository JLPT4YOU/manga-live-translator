import { useEffect, useRef } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, ShieldCheck, X } from 'lucide-react';
import type { GeminiModelOption, TranslatorSettings } from '../../types/manga.types.ts';
import { GEMINI_VISION_MODELS } from '../../constants/geminiModels.ts';
import { attachDialogLightDismissFallback } from '../../utils/lightDismissFallback.ts';

interface SettingsDialogProps {
  isOpen: boolean;
  settings: TranslatorSettings;
  hasServerApiKey: boolean;
  onUpdateSettings: (patch: Partial<TranslatorSettings>) => void;
  onClose: () => void;
}

export function SettingsDialog({
  isOpen,
  settings,
  hasServerApiKey,
  onUpdateSettings,
  onClose,
}: SettingsDialogProps) {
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
      aria-labelledby="settings-dialog-title"
      onClose={onClose}
      className="m-auto w-[92vw] max-w-lg rounded-3xl border border-white/15 bg-[#131622] p-6 text-slate-100 shadow-2xl"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <KeyRound className="h-4 w-4" />
            </div>
            <h1 id="settings-dialog-title" className="text-lg font-extrabold text-white">
              Cấu hình Gemini Vision AI
            </h1>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Đóng cài đặt"
            className="cursor-pointer rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="gemini-api-key" className="text-xs font-semibold text-slate-200">
              Gemini API Key
            </label>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:underline"
            >
              <span>Lấy API Key miễn phí tại Google AI Studio</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <input
            id="gemini-api-key"
            type="password"
            autoFocus
            value={settings.apiKey}
            onChange={(e) => onUpdateSettings({ apiKey: e.target.value })}
            placeholder={
              hasServerApiKey
                ? 'Đã có GEMINI_API_KEY trên Server (có thể nhập đè nếu muốn)'
                : 'AIzaSy...'
            }
            className="w-full rounded-2xl border border-white/12 bg-[#0A0B10] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
          />
          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Key chỉ lưu cục bộ trên trình duyệt của bạn và gửi trực tiếp tới Gemini API khi dịch.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="gemini-model-select" className="mb-1.5 block text-xs font-semibold text-slate-200">
              Mô hình AI nhận diện & dịch
            </label>
            <select
              id="gemini-model-select"
              value={settings.model}
              onChange={(e) => onUpdateSettings({ model: e.target.value as GeminiModelOption })}
              className="w-full rounded-2xl border border-white/12 bg-[#0A0B10] px-3.5 py-2.5 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
            >
              {(['Gemini 3 Free (Khuyên dùng)', 'Gemini 4 Free', 'Gemini 2.5 Free (Ổn định)'] as const).map(
                (groupName) => (
                  <optgroup key={groupName} label={groupName} className="bg-slate-950 text-amber-300">
                    {GEMINI_VISION_MODELS.filter((m) => m.group === groupName).map((m) => (
                      <option key={m.id} value={m.id} className="bg-slate-900 text-white">
                        {m.label}
                      </option>
                    ))}
                  </optgroup>
                )
              )}
            </select>
          </div>

          <div>
            <label htmlFor="source-lang-select" className="mb-1.5 block text-xs font-semibold text-slate-200">
              Ngôn ngữ truyện gốc
            </label>
            <select
              id="source-lang-select"
              value={settings.sourceLanguage}
              onChange={(e) => onUpdateSettings({ sourceLanguage: e.target.value })}
              className="w-full rounded-2xl border border-white/12 bg-[#0A0B10] px-3.5 py-2.5 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="auto">Đa ngôn ngữ (Tự nhận diện Nhật/Anh/Hàn/Trung)</option>
              <option value="Tiếng Nhật (Manga Raw)">Tiếng Nhật (Manga Raw)</option>
              <option value="Tiếng Anh (English)">Tiếng Anh (Manga / Comic)</option>
              <option value="Tiếng Hàn (Manhwa)">Tiếng Hàn (Manhwa)</option>
              <option value="Tiếng Trung (Manhua)">Tiếng Trung (Manhua)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="context-hint-input" className="mb-1.5 block text-xs font-semibold text-slate-200">
            Gợi ý văn phong / xưng hô nhân vật (Tuỳ chọn)
          </label>
          <input
            id="context-hint-input"
            type="text"
            value={settings.contextHint}
            onChange={(e) => onUpdateSettings({ contextHint: e.target.value })}
            placeholder="VD: Truyện học đường xưng cậu - tớ, hoặc tu tiên xưng ta - ngươi..."
            className="w-full rounded-2xl border border-white/12 bg-[#0A0B10] px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-white/8 bg-white/[0.03] p-3">
          <input
            type="checkbox"
            checked={settings.includeSfx}
            onChange={(e) => onUpdateSettings({ includeSfx: e.target.checked })}
            className="h-4 w-4 rounded accent-amber-500"
          />
          <span className="text-xs text-slate-300">
            Dịch cả chữ hiệu ứng âm thanh (SFX) ngoài khung thoại
          </span>
        </label>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Lưu & Đóng</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
