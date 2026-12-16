import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Layers,
  Link2,
  Loader2,
  Play,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { CachedChapterRecord } from '../../utils/chapterCacheDb.ts';
import { HistoryList } from './HistoryList.tsx';

interface HeroLauncherProps {
  urlInput: string;
  onUrlInputChange: (val: string) => void;
  onSubmitUrl: (e: React.FormEvent) => void;
  onLoadDemo: () => void;
  onOpenSettings: () => void;
  isExtracting: boolean;
  extractError: string | null;
  hasActiveApiKey: boolean;
  webpOnly: boolean;
  onWebpOnlyChange: (val: boolean) => void;
  history: CachedChapterRecord[];
  onOpenHistoryItem: (record: CachedChapterRecord) => void;
  onDeleteHistoryItem: (sourceUrl: string) => void;
}

export function HeroLauncher({
  urlInput,
  onUrlInputChange,
  onSubmitUrl,
  onLoadDemo,
  onOpenSettings,
  isExtracting,
  extractError,
  hasActiveApiKey,
  webpOnly,
  onWebpOnlyChange,
  history,
  onOpenHistoryItem,
  onDeleteHistoryItem,
}: HeroLauncherProps) {
  return (
    <section className="relative mx-auto max-w-5xl px-4 pt-12 pb-20 sm:px-6 sm:pt-16">
      <div className="mx-auto max-w-3xl text-center">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Không cần tải truyện • Quét khung thoại & chèn chữ Tiếng Việt trực tiếp</span>
        </div>

        <h1 className="text-4xl leading-[1.06] font-extrabold tracking-[-0.03em] text-white sm:text-5xl lg:text-6xl">
          Dán link chương truyện,{' '}
          <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-sky-400 bg-clip-text text-transparent">
            đọc bản dịch Việt tức thì
          </span>
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
          Tự động rà ảnh từ trang truyện gốc, nhận diện từng bong bóng hội thoại (Nhật, Anh, Hàn,
          Trung), phủ nền tiệp màu khung thoại và chèn lời dịch Tiếng Việt khớp ngữ cảnh nhân vật.
        </p>
      </div>

      <div className="mx-auto mt-9 max-w-3xl rounded-3xl border border-white/12 bg-[#12141E]/90 p-4 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-6">
        <form onSubmit={onSubmitUrl} className="space-y-3">
          <label htmlFor="chapter-url-input" className="block text-xs font-semibold text-slate-300">
            Đường dẫn chương Manga / Manhwa / Manhua (hoặc danh sách link ảnh trang truyện)
          </label>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute top-3.5 left-4 h-5 w-5 text-slate-400" />
              <textarea
                id="chapter-url-input"
                rows={2}
                value={urlInput}
                onChange={(e) => onUrlInputChange(e.target.value)}
                placeholder="Ví dụ: https://mangadex.org/chapter/... hoặc link chương truyện / link ảnh .jpg .png .webp"
                className="w-full resize-none rounded-2xl border border-white/10 bg-[#0A0B10]/90 py-3 pr-4 pl-11 text-sm text-white placeholder-slate-500 transition focus:border-amber-400/70 focus:ring-2 focus:ring-amber-400/20 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isExtracting}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:scale-[1.02] hover:from-amber-300 hover:to-orange-400 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60 sm:self-stretch"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang rà trang...</span>
                </>
              ) : (
                <>
                  <span>Rà & Dịch Ngay</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-xs text-slate-300 select-none">
            <input
              type="checkbox"
              checked={webpOnly}
              onChange={(e) => onWebpOnlyChange(e.target.checked)}
              className="h-4 w-4 rounded accent-amber-500"
            />
            <span>
              Chỉ rà ảnh <code className="rounded bg-white/10 px-1 py-0.5 text-amber-300">.webp</code>{' '}
              của truyện (tự lọc bỏ ảnh quảng cáo/banner để tiết kiệm token)
            </span>
          </label>
        </form>

        {extractError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{extractError}</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Chạy thử Chương Manga Mẫu (Không cần Key)</span>
            </button>

            {!hasActiveApiKey && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
              >
                <span>+ Nhập Gemini API Key để dịch link bất kỳ</span>
              </button>
            )}
          </div>

          <span className="text-[11px] text-slate-400">
            Hỗ trợ MangaDex, trang đọc HTML/Madara & link ảnh trực tiếp
          </span>
        </div>
      </div>

      <HistoryList
        history={history}
        onOpenItem={onOpenHistoryItem}
        onDeleteItem={onDeleteHistoryItem}
      />

      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: Link2,
            title: '1. Tự rà ảnh vượt chặn Referer',
            desc: 'Backend tự động bóc tách danh sách ảnh chương truyện và tải qua Proxy chống lỗi vỡ ảnh hotlink.',
          },
          {
            icon: Wand2,
            title: '2. Gemini Vision hiểu ngữ cảnh',
            desc: 'Nhận diện toạ độ từng khung thoại và dịch đại từ nhân vật tự nhiên (cậu-tớ, anh-em, ta-ngươi) theo trang.',
          },
          {
            icon: Layers,
            title: '3. Tự khớp màu nền & sửa 1 chạm',
            desc: 'Đo màu nền thực tế của bong bóng thoại để che chữ gốc mượt mà; bấm vào bất kỳ khung thoại nào để chỉnh lại.',
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-2xl border border-white/8 bg-white/[0.03] p-5 transition hover:border-white/15 hover:bg-white/[0.05]"
          >
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <item.icon className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-bold text-white">{item.title}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
