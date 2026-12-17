import { useEffect, useRef } from 'react';
import { Check, ExternalLink, Monitor, Moon, ShieldCheck, Sun, X } from 'lucide-react';
import type { GeminiModelOption, TranslatorSettings } from '../../types/manga.types.ts';
import type { ColorSchemePreference, ResolvedColorScheme } from '../../hooks/useColorScheme.ts';
import { GEMINI_VISION_MODELS } from '../../constants/geminiModels.ts';
import { attachDialogLightDismissFallback } from '../../utils/lightDismissFallback.ts';
import { NhentaiSettingsSection } from './NhentaiSettingsSection.tsx';

interface SettingsDialogProps {
  isOpen: boolean;
  settings: TranslatorSettings;
  hasServerApiKey: boolean;
  hasServerNhentaiKey: boolean;
  onUpdateSettings: (patch: Partial<TranslatorSettings>) => void;
  colorScheme: ColorSchemePreference;
  systemTheme: ResolvedColorScheme;
  onColorSchemeChange: (pref: ColorSchemePreference) => void;
  onClose: () => void;
}

export function SettingsDialog({
  isOpen,
  settings,
  hasServerApiKey,
  hasServerNhentaiKey,
  onUpdateSettings,
  colorScheme,
  systemTheme,
  onColorSchemeChange,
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
      className="m-auto w-[92vw] max-w-lg rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl sm:p-6 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
          <h2 id="settings-dialog-title" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Cài đặt dịch thuật
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Đóng cài đặt"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
            <label htmlFor="gemini-api-key" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Gemini API Key
            </label>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              <span>Lấy mã miễn phí tại Google AI Studio</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
                ? 'Máy chủ đã cấu hình sẵn Key (nhập nếu muốn dùng Key riêng)'
                : 'AIzaSy...'
            }
            className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500"
          />
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Mã khóa chỉ lưu trên trình duyệt của bạn.</span>
          </p>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="gemini-model-select"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Mô hình nhận diện & dịch
            </label>
            <select
              id="gemini-model-select"
              value={settings.model}
              onChange={(e) => onUpdateSettings({ model: e.target.value as GeminiModelOption })}
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-blue-500"
            >
              {(
                [
                  'Gemini 3 Free (Khuyên dùng)',
                  'Gemini 4 Free',
                  'Gemini 2.5 Free (Ổn định)',
                ] as const
              ).map((groupName) => (
                <optgroup key={groupName} label={groupName}>
                  {GEMINI_VISION_MODELS.filter((m) => m.group === groupName).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="source-lang-select"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Ngôn ngữ truyện gốc
            </label>
            <select
              id="source-lang-select"
              value={settings.sourceLanguage}
              onChange={(e) => onUpdateSettings({ sourceLanguage: e.target.value })}
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-900 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:border-blue-500"
            >
              <option value="auto">Tự nhận diện (Nhật / Anh / Hàn / Trung)</option>
              <option value="Tiếng Nhật (Manga Raw)">Tiếng Nhật (Manga)</option>
              <option value="Tiếng Anh (English)">Tiếng Anh (Comic / Manga)</option>
              <option value="Tiếng Hàn (Manhwa)">Tiếng Hàn (Manhwa)</option>
              <option value="Tiếng Trung (Manhua)">Tiếng Trung (Manhua)</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="context-hint-input"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Ghi chú xưng hô / bối cảnh (Tuỳ chọn)
          </label>
          <input
            id="context-hint-input"
            type="text"
            value={settings.contextHint}
            onChange={(e) => onUpdateSettings({ contextHint: e.target.value })}
            placeholder="Ví dụ: Học đường xưng cậu - tớ, cổ trang xưng ta - ngươi..."
            className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500"
          />
        </div>

        <label className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-800/70">
          <input
            type="checkbox"
            checked={settings.includeSfx}
            onChange={(e) => onUpdateSettings({ includeSfx: e.target.checked })}
            className="h-4 w-4 rounded border-zinc-300 accent-blue-600 dark:border-zinc-600"
          />
          <span className="text-xs text-zinc-700 dark:text-zinc-300">
            Dịch cả chữ hiệu ứng âm thanh (SFX) ngoài khung thoại
          </span>
        </label>

        <NhentaiSettingsSection
          settings={settings}
          hasServerNhentaiKey={hasServerNhentaiKey}
          onUpdateSettings={onUpdateSettings}
        />

        <div>
          <span className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Giao diện hiển thị
          </span>
          <div
            role="group"
            aria-label="Chọn giao diện sáng hoặc tối"
            className="grid grid-cols-3 gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-700 dark:bg-zinc-800"
          >
            {(
              [
                {
                  id: 'system',
                  label: `Hệ thống (${systemTheme === 'dark' ? 'Tối' : 'Sáng'})`,
                  Icon: Monitor,
                },
                { id: 'light', label: 'Sáng', Icon: Sun },
                { id: 'dark', label: 'Tối', Icon: Moon },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={colorScheme === id}
                onClick={() => onColorSchemeChange(id)}
                className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors ${
                  colorScheme === id
                    ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-900 dark:text-zinc-100'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Lưu & Đóng</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
