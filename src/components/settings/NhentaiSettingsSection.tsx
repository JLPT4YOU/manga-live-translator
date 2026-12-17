import { useState } from 'react';
import { EyeOff, Plus, X } from 'lucide-react';
import type { TranslatorSettings } from '../../types/manga.types.ts';

interface NhentaiSettingsSectionProps {
  settings: TranslatorSettings;
  hasServerNhentaiKey: boolean;
  onUpdateSettings: (patch: Partial<TranslatorSettings>) => void;
}

export function NhentaiSettingsSection({
  settings,
  hasServerNhentaiKey,
  onUpdateSettings,
}: NhentaiSettingsSectionProps) {
  const [tagDraft, setTagDraft] = useState('');

  const addBlacklistTag = () => {
    const cleaned = tagDraft.trim().toLowerCase();
    if (!cleaned) return;
    const parts = cleaned
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const merged = Array.from(new Set([...settings.blacklistedTags, ...parts]));
    onUpdateSettings({ blacklistedTags: merged });
    setTagDraft('');
  };

  const removeBlacklistTag = (tag: string) => {
    onUpdateSettings({
      blacklistedTags: settings.blacklistedTags.filter((t) => t !== tag),
    });
  };

  return (
    <details className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-800/40">
      <summary className="flex cursor-pointer items-center justify-between text-xs font-semibold text-zinc-800 select-none dark:text-zinc-200">
        <span>Nguồn nhentai API v2 & Tag ẩn (Nội bộ)</span>
        <span className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
          {hasServerNhentaiKey || settings.nhentaiApiKey ? 'Đã có Key' : 'Tuỳ chọn'}
        </span>
      </summary>

      <div className="mt-3 space-y-3 border-t border-zinc-200 pt-3 dark:border-zinc-700">
        <div>
          <label
            htmlFor="nh-api-key-input"
            className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            nhentai API Key
          </label>
          <input
            id="nh-api-key-input"
            type="password"
            value={settings.nhentaiApiKey}
            onChange={(e) => onUpdateSettings({ nhentaiApiKey: e.target.value })}
            placeholder={
              hasServerNhentaiKey
                ? 'Máy chủ đã cấu hình NHENTAI_API_KEY (nhập để ghi đè)'
                : 'Dán API Key nếu endpoint yêu cầu xác thực'
            }
            className="h-9 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
          />
        </div>

        <div>
          <label
            htmlFor="nh-api-base-input"
            className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            API Base URL / Mirror (Tuỳ chọn vượt chặn mạng)
          </label>
          <input
            id="nh-api-base-input"
            type="url"
            value={settings.nhentaiApiBase}
            onChange={(e) => onUpdateSettings({ nhentaiApiBase: e.target.value })}
            placeholder="https://nhentai.net/api/v2"
            className="h-9 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
          />
        </div>

        <div>
          <label
            htmlFor="nh-blacklist-input"
            className="mb-1 flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            <EyeOff className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
            <span>Tag ẩn nội bộ (Blacklist)</span>
          </label>
          <div className="flex gap-1.5">
            <input
              id="nh-blacklist-input"
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addBlacklistTag();
                }
              }}
              placeholder="Nhập tên tag cần ẩn (vd: gore, netorare)..."
              className="h-9 flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-blue-600 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder-zinc-500"
            />
            <button
              type="button"
              onClick={addBlacklistTag}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm</span>
            </button>
          </div>

          {settings.blacklistedTags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {settings.blacklistedTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  <span>{tag}</span>
                  <button
                    type="button"
                    onClick={() => removeBlacklistTag(tag)}
                    aria-label={`Bỏ ẩn tag ${tag}`}
                    className="cursor-pointer text-zinc-400 hover:text-red-500"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </details>
  );
}
