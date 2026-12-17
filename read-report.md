# Nhật Ký Phát Triển Dự Án — MangaFlow AI (`read-report.md`)

## Giai đoạn 1: Khởi tạo dự án & Kiến trúc hệ thống
- **Mục tiêu**: Thiết lập khung ứng dụng Web Fullstack (Vite 6 + React 19 + TypeScript + Tailwind CSS v4 + Express 5) gọn nhẹ, tách module nghiêm ngặt (< 300 dòng/file).
- **Các file đã tạo**:
  - `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`.
- **Tóm tắt**: Cấu hình TypeScript strict, tích hợp bộ phông chữ Tiếng Việt chuyên cho truyện tranh (`Be Vietnam Pro`, `Patrick Hand`, `Plus Jakarta Sans`).

## Giai đoạn 2: Xây dựng Backend Quét Ảnh Truyện, Proxy & Gemini Vision API
- **Mục tiêu**: Tự động bóc tách danh sách trang ảnh từ link chương truyện bất kỳ, vượt chặn hotlink (`Referer`) và nhận diện tọa độ bong bóng thoại + dịch ngữ cảnh qua Gemini Vision.
- **Các file đã tạo**:
  - `server/utils/urlSecurity.ts`: Kiểm tra URL hợp lệ và chống SSRF truy cập dải IP nội bộ.
  - `server/utils/htmlImageExtractor.ts`: Quét ảnh đa chiến lược (MangaDex At-Home API cho SPA, Cheerio DOM scraper hỗ trợ lazy-load attributes, bóc tách mảng ảnh trong inline `<script>`, và nhận diện link ảnh trực tiếp).
  - `server/utils/geminiVision.ts`: Tích hợp Gemini Multimodal (`gemini-2.5-flash` / `gemini-2.5-pro`) với `responseSchema` trả về toạ độ `[ymin, xmin, ymax, xmax]` sát chữ gốc trong từng bong bóng thoại và bản dịch Tiếng Việt tự nhiên theo đại từ nhân vật.
  - `server/routes/extractRoute.ts`, `server/routes/proxyRoute.ts`, `server/routes/translateRoute.ts`, `server/index.ts`.

## Giai đoạn 3: Thuật Toán Đo Màu Nền Khung Thoại & Xếp Chữ Tiếng Việt
- **Mục tiêu**: Phủ nền tiệp màu thực tế của từng bong bóng thoại (sáng/tối/vàng kem) và tự động căn cỡ chữ Tiếng Việt nằm gọn trong khung.
- **Các file đã tạo**:
  - `src/types/manga.types.ts`: Định nghĩa toàn bộ kiểu dữ liệu TypeScript nghiêm ngặt (0 `any`).
  - `src/utils/bubbleColorSampler.ts`: Lấy mẫu phân vị độ sáng pixel trên Canvas để chọn đúng màu nền giấy của bong bóng thoại (bỏ qua nét mực chữ gốc) và màu chữ tương phản.
  - `src/utils/bubbleGeometry.ts`: Tự mở rộng nhẹ cột thoại dọc kiểu Nhật và tính toán cỡ chữ tự động theo diện tích khung.
  - `src/utils/lightDismissFallback.ts`: Fallback đóng hộp thoại `<dialog closedby="any">` theo chuẩn Modern Web Guidance.
  - `src/utils/demoCanvasPainters.ts`, `src/constants/demoChapter.ts`: Chương truyện Manga mẫu 2 trang vẽ trực tiếp bằng Canvas để trải nghiệm ngay không cần cài đặt.

## Giai đoạn 4: Giao Diện Đọc Cuốn Chiếu & Chỉnh Sửa Thoại Trực Tiếp
- **Mục tiêu**: Dịch tự động cuốn chiếu khi cuộn trang (`IntersectionObserver`), xem đối chiếu bản gốc và cho phép bấm vào từng bong bóng thoại để sửa nhanh.
- **Các file đã tạo**:
  - `src/styles/index.css`: Thiết lập giao diện tối OLED, hiệu ứng tia quét AI và chuẩn scroll containment cho native `<dialog>`.
  - `src/hooks/useTranslatorSettings.ts`, `src/hooks/useChapterLoader.ts`, `src/hooks/useLazyTranslation.ts`: Quản lý cấu hình, tải chương truyện và hàng đợi dịch đồng thời tối đa 2 trang.
  - `src/components/layout/HeaderBar.tsx`, `src/components/hero/HeroLauncher.tsx`.
  - `src/components/reader/ReaderWorkspace.tsx`, `src/components/reader/MangaPageCard.tsx`, `src/components/reader/BubbleOverlay.tsx`, `src/components/reader/BubbleEditorModal.tsx`.
  - `src/components/settings/SettingsDialog.tsx`, `src/App.tsx`, `src/main.tsx`.

## Giai đoạn 5: Kiểm Thử Build & Vận Hành
- **Mục tiêu**: Xác nhận 0 lỗi TypeScript, build production thành công và đảm bảo toàn bộ 25 file mã nguồn đều dưới 270 dòng.
- **Kết quả**: `npm run build` (`tsc --noEmit && vite build`) thành công trong `828ms`; máy chủ chạy trực tiếp tại `http://localhost:3456`.

## Giai đoạn 6: Tối Ưu Rà Ảnh `.webp` Chống Quảng Cáo & Đọc Từng Trang Click Trái/Phải
- **Mục tiêu**: Giảm nhiễu quảng cáo, tiết kiệm tối đa token AI và hỗ trợ lật từng trang bằng cách click nửa trái/phải.
- **Các file đã cập nhật / tạo mới**:
  - `server/utils/htmlImageExtractor.ts`, `server/utils/mangadexExtractor.ts`, `server/routes/extractRoute.ts`: Tự động lọc sạch container quảng cáo (`aside`, `.ads`, `.banner`, `.sidebar`, `.comments`...), ưu tiên/chỉ giữ ảnh `.webp` thuộc đúng CDN của chương truyện.
  - `src/components/hero/HeroLauncher.tsx`: Thêm tuỳ chọn mặc định **"Chỉ rà ảnh .webp của truyện"**.
  - `src/components/reader/ReaderWorkspace.tsx`, `src/components/reader/PagedNavigator.tsx`, `src/components/reader/MangaPageCard.tsx`, `src/components/reader/BubbleOverlay.tsx`: Mặc định chế độ **Từng trang** — click nửa trái để lùi, nửa phải để qua trang (hỗ trợ phím `←` / `→`), tự dịch đúng trang đang xem và ngăn click nhầm khi bấm sửa khung thoại.

## Giai đoạn 7: Dịch Đệm Thông Minh Theo Cửa Sổ Trượt (Smart Sliding-Window Prefetch)
- **Mục tiêu**: Cân bằng giữa trải nghiệm đọc liền mạch (lật trang không phải chờ) và tiết kiệm tối đa token API.
- **Thay đổi**:
  - `src/hooks/useLazyTranslation.ts`: Triển khai `focusPageWithSmartPrefetch` với cửa sổ đệm `SMART_LOOKAHEAD_PAGES = 2` và `PREFETCH_DEBOUNCE_MS = 320ms`. Trang đang xem được ưu tiên lên đầu hàng đợi; tự động dọn bỏ khỏi hàng đợi các trang nằm ngoài cửa sổ khi người dùng nhảy cóc trang.
  - `src/components/reader/ReaderWorkspace.tsx`, `src/components/reader/MangaPageCard.tsx`, `src/App.tsx`: Kết nối điều phối dịch đệm thông minh khi chuyển trang Trái/Phải.

## Giai đoạn 8: Tự Động Dò Tuần Tự Link Đánh Số (`/1.webp` & `/1`)
- **Mục tiêu**: Hỗ trợ các trang truyện không có danh sách ảnh tập trung mà đánh số từng trang ở cuối URL (`.../1.webp`, `.../001.webp`, `.../1`, `?page=1`).
- **Thay đổi**:
  - `server/utils/sequentialProbe.ts`: Nhận diện mẫu URL đánh số (kèm giữ nguyên zero-padding như `001`), dò `HEAD` (kèm fallback `Range: bytes=0-64`) theo lô song song cho đến khi gặp `404` hoặc trùng lặp trang cuối.
  - `server/utils/htmlImageExtractor.ts`: Tích hợp tự dò tuần tự cho cả link ảnh trực tiếp và trang HTML đơn lẻ, kết hợp cùng cơ chế dịch đệm thông minh `+2 trang` để không tốn token thừa.
- **Kiểm thử**: `npm run build` pass, mock HTTP server test `1.webp..4.webp` pass (`4` trang, dừng chính xác trước `404`).

## Giai đoạn 9: Tích Hợp Đầy Đủ Model Gemini Vision (3 / 4 / 2.5), Auto-Fallback & Bộ Đếm Token
- **Mục tiêu**: Kiểm tra tài liệu Gemini & API thực tế để tích hợp đầy đủ các model hỗ trợ Vision mới nhất, tự động chuyển dự phòng khi gặp lỗi `429`/`503` và hiển thị tổng token tiêu thụ.
- **Thay đổi**:
  - `src/constants/geminiModels.ts`, `src/components/settings/SettingsDialog.tsx`: Bổ sung danh sách 9 model Vision phân nhóm (`gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-carbon`, `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-2.5-pro`).
  - `server/utils/geminiVision.ts`, `server/routes/translateRoute.ts`: Tự động fallback sang `gemini-3.5-flash-lite` → `gemini-2.5-flash` → `gemini-2.5-flash-lite` khi gặp `429`/`503`, đồng thời trả về `usedModel` và `tokensUsed` (`usageMetadata.totalTokenCount`).
  - `src/hooks/useLazyTranslation.ts`, `src/components/reader/ReaderWorkspace.tsx`: Hiển thị tổng số token đã dùng ngay trên thanh tiến độ chương.

## Giai đoạn 10: Tinh Lọc Danh Sách Model Gemini Vision Miễn Phí (Free Tier)
- **Mục tiêu**: Chỉ giữ lại các model thực tế hoạt động `HTTP 200` trên gói Free (loại bỏ `gemini-2.5-pro` 404 và `gemini-4-carbon`/`gemini-4-neon` 429).
- **Thay đổi**:
  - `src/constants/geminiModels.ts`, `src/components/settings/SettingsDialog.tsx`, `src/hooks/useTranslatorSettings.ts`: Đặt mặc định `gemini-3.5-flash-lite` và chỉ liệt kê 7 model Free ổn định (`gemini-3.5-flash-lite`, `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash`, `gemini-4-hydrogen`, `gemini-2.5-flash`, `gemini-2.5-flash-lite`).
  - `server/utils/geminiVision.ts`: Mở rộng chuỗi dự phòng sang `gemini-3.6-flash`.

## Giai đoạn 11: Tải Bản Truyện Đã Dịch, Lưu Cache & Lịch Sử Tiêu Đề Thông Minh
- **Mục tiêu**: Cho phép tải toàn bộ bản truyện đã dịch về đọc offline, lưu Cache tự động bằng IndexedDB để đọc lại không tốn token, và hiển thị Lịch sử với tiêu đề gọn sạch.
- **Các file đã tạo / cập nhật**:
  - `src/utils/smartTitle.ts`: Làm sạch tiêu đề web rác SEO và tạo tên file tải về an toàn.
  - `src/utils/chapterCacheDb.ts`: Lưu trữ lịch sử và bản dịch từng trang vào IndexedDB (`mangaflow_cache_v1`).
  - `src/utils/exportTranslatedManga.ts`: Vẽ burn-in bong bóng thoại & chữ Tiếng Việt lên Canvas rồi xuất file `.html` tự chứa đọc offline trên mọi thiết bị.
  - `src/components/hero/HistoryList.tsx`, `src/components/hero/HeroLauncher.tsx`, `src/hooks/useChapterLoader.ts`, `src/components/reader/ReaderToolbar.tsx`, `src/components/reader/ReaderWorkspace.tsx`, `src/App.tsx`: Hiển thị danh sách truyện đã lưu, tự động khôi phục từ Cache (0 token) và nút **Tải về (.html)**.
- **Kiểm thử**: `npm run build` pass (`847ms` / `tsc --noEmit` 0 lỗi), toàn bộ file đều `< 200` dòng.

## Giai đoạn 12: Tích Hợp Backend SQL Supabase, Nâng Giới Hạn 500 Trang & Cấu Hình Render
- **Mục tiêu**: Hỗ trợ chương truyện dài >200 trang, lưu trữ toàn bộ bản dịch tập trung trên PostgreSQL (Supabase) để dùng chung mọi thiết bị, và cấu hình sẵn deploy Render.
- **Thay đổi**:
  - `server/utils/sequentialProbe.ts`: Nâng giới hạn `MAX_SEQUENTIAL_IMAGES` lên `500` (batch `10`), `MAX_HTML_PAGES` lên `250` (batch `8`).
  - Supabase Migration (`create_mangaflow_translation_tables`): Tạo 2 bảng `public.mangaflow_chapters` và `public.mangaflow_page_translations` trên project `cmpqiisqkmwrstpittlv`.
  - `server/utils/supabaseStore.ts`, `server/routes/cacheRoute.ts`, `server/index.ts`, `src/utils/chapterCacheDb.ts`: Lưu & đọc Cache trực tiếp qua Supabase PostgREST (fallback IndexedDB).
  - `render.yaml`: Khai báo Render Web Service (`npm install && npm run build`, `npm run preview`).

## Giai đoạn 13: Xoay Vòng Nhiều Gemini API Key Dự Phòng (Multi-Key Fallback)
- **Mục tiêu**: Tự động chuyển sang danh sách API Key dự phòng (`GEMINI_API_KEYS`) khi key chính gặp `429`/`403`/`503` trước khi fallback sang model khác.
- **Thay đổi**:
  - `server/routes/translateRoute.ts`, `server/utils/geminiVision.ts`, `server/index.ts`: Hỗ trợ mảng `GEMINI_API_KEYS` phân tách bởi dấu phẩy; thử tuần tự từng key cho cùng model trước khi chuyển model dự phòng.
  - `.env` (chỉ lưu local, bị `.gitignore` bỏ qua): Bổ sung 3 API Key vào `GEMINI_API_KEYS`.

## Giai đoạn 14: Chế Độ Toàn Màn Hình (Focus Mode), Thu Gọn Mobile & Preload Ảnh Nút Next
- **Mục tiêu**: Đọc vừa khít màn hình không cần cuộn, ẩn toàn bộ thanh trên khi bật Toàn màn hình (`F`), thu gọn kích thước trên điện thoại và tải sẵn ảnh 3 trang kế tiếp để ấn Next hiện tức thì.
- **Thay đổi**:
  - `src/App.tsx`, `src/components/layout/HeaderBar.tsx`, `src/components/reader/ReaderToolbar.tsx`: Thêm nút **Toàn màn hình** (phím `F` / `Esc`), tự động ẩn thanh điều khiển trên đầu và gọi Fullscreen API (có fallback Zen Mode trên iOS).
  - `src/components/reader/MangaPageCard.tsx`, `src/components/reader/PagedNavigator.tsx`: Tự co ảnh `max-h-[97dvh]` vừa khít màn hình khi ở Focus Mode; thu gọn padding, font chữ và nút bấm trên Mobile.
  - `src/components/reader/ReaderWorkspace.tsx`: Tích hợp Image Preloader tải trước ảnh `safeIndex + 1..3` vào bộ nhớ trình duyệt kết hợp thanh nổi siêu nhỏ ở góc dưới khi đọc Toàn màn hình.

## Giai đoạn 15: Tăng Tốc Dò Trang (Binary Search) & Shared LRU Image Cache
- **Mục tiêu**: Giảm thời gian rà chương truyện 200+ trang từ hàng chục giây xuống ~1 giây và loại bỏ việc tải trùng ảnh giữa trình duyệt và Gemini Vision.
- **Thay đổi**:
  - `server/utils/sequentialProbe.ts`: Chuyển sang **Exponential + Binary Search** (`217` trang chỉ cần `18` HTTP requests trong `52ms` trên mock server).
  - `server/routes/proxyRoute.ts`: Thêm **In-Memory LRU Image Cache** (tối đa 32 ảnh, TTL 10 phút) và **In-Flight Deduplication** dùng chung giữa `/api/image-proxy` và `/api/translate-page`.

## Giai đoạn 16: Chống Rớt Trang Khi Dò Tuần Tự & Nút Quét Lại Trang (Giữ Bản Dịch Cũ)
- **Mục tiêu**: Khắc phục tình trạng rớt mạng tạm thời hoặc trộn đuôi ảnh khi dò chương 200+ trang, đồng thời cho phép quét lại số trang mà vẫn giữ nguyên các trang đã dịch trên Supabase.
- **Thay đổi**:
  - `server/utils/sequentialProbe.ts`: Thêm retry khi gặp lỗi mạng/timeout và fallback thử đuôi ảnh (`.webp`/`.jpg`/`.png`/`.jpeg`).
  - `src/hooks/useChapterLoader.ts`, `src/components/reader/ReaderToolbar.tsx`, `src/components/reader/ReaderWorkspace.tsx`, `src/App.tsx`: Thêm nút **Quét lại trang** (`forceRefresh = true`), tự động ghép lại toàn bộ bản dịch đã lưu trong Supabase theo URL ảnh.

## Giai đoạn 17: Lưu Vị Trí Trang Đang Đọc Dở & Tự Nhảy Trang Khi Mở Lại
- **Mục tiêu**: Ghi nhớ chính xác trang người dùng đang đọc dở trên cả Supabase và IndexedDB, hiển thị trên Lịch sử và tự động mở lại đúng trang đó.
- **Thay đổi**:
  - Supabase Migration (`add_last_page_index_to_mangaflow_chapters`): Thêm cột `last_page_index` vào bảng `mangaflow_chapters`.
  - `server/utils/supabaseStore.ts`, `server/routes/cacheRoute.ts`, `server/index.ts`: Thêm endpoint `PATCH /api/cache/progress`.
  - `src/utils/chapterCacheDb.ts`, `src/components/hero/HistoryList.tsx`, `src/components/reader/ReaderWorkspace.tsx`, `src/App.tsx`: Tự động lưu `lastPageIndex` (debounce `400ms`), hiển thị `Đang đọc: Tr.X/Y` ở Lịch sử và nhảy thẳng tới trang đang đọc dở khi mở lại.

## Giai đoạn 18: Hỏi Đọc Tiếp / Từ Đầu & Lưu Tiến Độ Ở Cả Chế Độ Cuộn Dọc
- **Mục tiêu**: Hỗ trợ lưu vị trí trang đang đọc ở cả chế độ Cuộn dọc (`scroll`) và luôn hỏi người dùng muốn đọc tiếp từ trang dở hay đọc lại từ đầu khi mở truyện.
- **Thay đổi**:
  - `src/components/reader/ResumePromptDialog.tsx`: Native `<dialog>` hỏi chọn **Đọc tiếp Trang X** hoặc **Đọc từ đầu (Trang 1)**.
  - `src/components/reader/MangaPageCard.tsx`, `src/components/reader/ReaderWorkspace.tsx`: Theo dõi trang ở giữa màn hình khi cuộn (`IntersectionObserver`) để lưu tiến độ và tự động cuộn mượt tới đúng trang khi chọn Đọc tiếp.

## Giai đoạn 19: Tối Ưu Xưng Hô & Đồng Bộ Bộ Nhớ Mạch Truyện Khi AI Dịch
- **Mục tiêu**: Khắc phục tình trạng AI dịch từng trang rời rạc bị trôi xưng hô giữa các trang/chương, đồng bộ đại từ nhân xưng và diễn biến cốt truyện xuyên suốt mạch truyện.
- **Thay đổi**:
  - `src/types/manga.types.ts`: Bổ sung `CharacterRelation`, `PageContextUpdate` và `StoryContextPayload` để lưu/truyền bộ nhớ ngữ cảnh giữa các trang.
  - `server/utils/geminiVision.ts`, `server/routes/translateRoute.ts`: Nâng cấp `GEMINI_RESPONSE_SCHEMA` trả về thêm `contextUpdate` (`sceneSummary` + `characterRelations`) và truyền `=== BỘ NHỚ MẠCH TRUYỆN & XƯNG HÔ ===` (tên chương, sổ tay xưng hô, tóm tắt diễn biến, hội thoại liền trước) vào prompt dịch.
  - `src/utils/storyContextTracker.ts`: Xây dựng bộ tổng hợp ngữ cảnh cuốn chiếu từ các trang trước (`buildStoryContextForPage`) và tự động lưu/khôi phục Sổ tay xưng hô theo bộ truyện (`mangaflow_series_glossary_v1`) qua `localStorage`.
  - `src/hooks/useLazyTranslation.ts`, `src/App.tsx`: Triển khai cơ chế **Sequential Context Chaining** — các trang liền kề chờ trang trước dịch xong để kế thừa đúng xưng hô & hội thoại mới nhất, trong khi nhảy cóc trang vẫn dịch tức thì.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass (0 lỗi), kiểm thử logic `storyContextTracker` qua `npx tsx` pass.

## Giai đoạn 20: Tuỳ Chọn Tải HTML Tới Trang Chỉ Định
- **Mục tiêu**: Cho phép người dùng nhập số trang giới hạn khi xuất file `.html` offline (chỉ tải từ trang 1 tới trang mong muốn, bỏ qua các trang cuối không cần đọc).
- **Thay đổi**:
  - `src/components/reader/ReaderToolbar.tsx`: Thêm ô nhập `Tới tr.X` gắn liền với nút **Tải về (.html)** (để trống = tải toàn bộ chương).
  - `src/components/reader/ReaderWorkspace.tsx`, `src/utils/exportTranslatedManga.ts`: Cắt danh sách trang `1..maxPage` và tự động gắn hậu tố `_tr1-X` vào tên file `.html` khi xuất một phần chương.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass (0 lỗi).

## Giai đoạn 21: Khắc Phục Lỗi Mất CSS & Tái Thiết Kế Giao Diện Sáng Tối Giản (Anti-AI Design)
- **Mục tiêu**: Sửa triệt để lỗi trống hoàn toàn `src/styles/index.css` do phiên trước bị ngắt giữa chừng, loại bỏ phong cách "AI SaaS" rườm rà (khẩu hiệu quảng cáo, 3 thẻ giới thiệu, icon Sparkles/Wand, hiệu ứng tia quét, nhiều tầng thanh công cụ chồng chéo trên di động) sang giao diện công cụ đọc truyện sáng sủa, gọn gàng, thực dụng trên mọi thiết bị.
- **Thay đổi**:
  - `index.html`, `src/styles/index.css`: Khôi phục `@import "tailwindcss";`, bảng màu sáng trung tính (`zinc-100` nền giấy, `white` bề mặt, `blue-600` điểm nhấn duy nhất), chống tự zoom trên iOS (`16px`), hỗ trợ `prefers-reduced-motion` và chuẩn `<dialog>` modal.
  - `src/components/layout/HeaderBar.tsx`, `src/components/hero/HeroLauncher.tsx`, `src/components/hero/HistoryList.tsx`: Gộp thanh Header 1 dòng gọn gàng (ẩn ô đổi link trên mobile sau nút bấm để không đội chiều cao), biến trang chủ thành khung dán link công cụ trực diện kèm danh sách Lịch sử dạng bảng phân dòng dễ chạm.
  - `src/hooks/useReaderNavigation.ts`, `src/components/reader/ReaderWorkspace.tsx`, `src/components/reader/ReaderToolbar.tsx`, `src/components/reader/ReaderExtraTools.tsx`, `src/components/reader/PagedNavigator.tsx`, `src/components/reader/MangaPageCard.tsx`: Tách hook điều hướng để mọi file `< 290` dòng; đưa các công cụ phụ (Phông chữ, Nhảy trang, Quét lại, Tải `.html` offline) vào ngăn thu gọn `<details>` giúp màn hình đọc trên điện thoại thoáng sạch.
  - `src/components/settings/SettingsDialog.tsx`, `src/components/reader/BubbleEditorModal.tsx`, `src/components/reader/ResumePromptDialog.tsx`, `src/utils/exportTranslatedManga.ts`: Đồng bộ kiểu dáng hộp thoại sáng phẳng, sửa các class hover bị lỗi và cập nhật giao diện sáng cho file `.html` xuất offline.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi, toàn bộ component dưới 290 dòng.

## Giai đoạn 22: Tạo Tiêu Đề Truyện Tự Động Từ Link Nguồn
- **Mục tiêu**: Tự động phân tích slug tên truyện và số chương trực tiếp từ đường dẫn (`sourceUrl`) thay vì dùng tiêu đề web thô hoặc tên chung chung.
- **Thay đổi**:
  - `src/utils/smartTitle.ts`: Bổ sung `extractTitleFromUrl` để tách tên truyện và số chương từ path/query của link truyện (bỏ qua tên file ảnh trang, UUID/hash và các segment điều hướng chung), giữ fallback về tiêu đề API (như MangaDex) hoặc demo khi link chỉ chứa ID.
  - `src/utils/chapterCacheDb.ts`: Chuẩn hóa lại `meta.title` bằng `formatSmartChapterTitle` khi đọc dữ liệu lịch sử/chương đã lưu từ Supabase và IndexedDB.
  - `server/utils/supabaseStore.ts`, `server/routes/cacheRoute.ts`, `server/index.ts`: Bổ sung `PATCH /api/cache/title` để cập nhật tiêu đề chương trên Supabase.
  - `src/utils/chapterCacheDb.ts`, `src/App.tsx`, `src/components/reader/ReaderToolbar.tsx`, `src/components/reader/ReaderWorkspace.tsx`, `src/components/hero/HeroLauncher.tsx`, `src/components/hero/HistoryList.tsx`: Thêm chỉnh sửa tiêu đề trực tiếp (inline edit) ở cả thanh đọc truyện và danh sách lịch sử, lưu đồng bộ vào IndexedDB & Supabase và giữ nguyên tiêu đề đã sửa.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi; kiểm tra đầu ra `formatSmartChapterTitle` với nhiều dạng URL truyện và MangaDex UUID đạt kết quả đúng.

## Giai đoạn 23: Điều Hướng URL Theo Dấu `/` & Hỗ Trợ Quay Lại / Tiến Tới Trình Duyệt
- **Mục tiêu**: Hiển thị đường dẫn động theo cấu trúc `/` (`/demo/trang-1`, `/read/<slug>/trang-1?url=...`, `/`) để người dùng có thể bấm nút Quay lại / Tiến tới của trình duyệt hoặc tải lại đúng chương và trang đang đọc.
- **Thay đổi**:
  - `src/utils/chapterRouter.ts`: Bổ sung `slugifyTitle`, `buildChapterPath`, `parseLocationRoute` và `pushAppRoute` để đồng bộ đường dẫn URL nhiều phân đoạn `/`.
  - `src/hooks/useChapterLoader.ts`, `src/hooks/useReaderNavigation.ts`, `src/components/reader/ReaderWorkspace.tsx`: Hỗ trợ `initialPageIndex`, `externalPageRequest` và `onPageRouteChange` để đồng bộ trạng thái lật trang hai chiều với History API.
  - `src/App.tsx`: Khởi tạo route khi mở link trực tiếp/F5, cập nhật URL khi mở chương hoặc lật trang, lắng nghe sự kiện `popstate` (Back/Forward) và đồng bộ `document.title`.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi.


## Giai đoạn 27: Giữ Đúng Vị Trí Trang Khi Chuyển Chế Độ Đọc & Tải Thông Minh Từ Điểm Lịch Sử
- **Mục tiêu**: Khắc phục lỗi chuyển từ chế độ `Từng trang` (click lật) sang `Cuộn dọc` bị nhảy về trang 1, đồng thời ngăn việc tự động dịch/tải lại từ trang 1 đến trang đang dừng khi mở lại từ lịch sử bị mất cache; chỉ dịch từ trang lịch sử trở đi và tự động tải các trang trước đó theo nhu cầu khi người dùng click lùi hoặc cuộn lên.
- **Thay đổi**:
  - `src/hooks/useReaderNavigation.ts`: Tự động giữ nguyên `safeIndex` hai chiều khi chuyển đổi giữa `paged` và `scroll`; nhảy thẳng (`behavior: 'auto'`) tới đúng `#manga-page-<idx>` kèm cờ `isJumping` tránh kích hoạt `IntersectionObserver` các trang trung gian; theo dõi hướng cuộn (`userScrolledUpRef`) và mốc neo `scrollAnchorIndexRef` để chỉ dịch trang trước mốc lịch sử khi người dùng thực sự cuộn lên hoặc click lùi trang.
  - `src/components/reader/ReaderWorkspace.tsx`, `src/components/reader/MangaPageCard.tsx`: Tạm khoá auto-load khi hộp thoại tiếp tục đọc đang mở hoặc đang nhảy trang, giữ chiều cao tối thiểu (`min-h-[360px]`) cho ảnh chưa tải ở chế độ cuộn, và dùng `loading="lazy"` cho trang đầu khi đang khôi phục ở trang sau.
  - `src/App.tsx`: Dùng `window.scrollTo({ top: 0, behavior: 'instant' })` khi tải chương mới để không xung đột với thao tác nhảy tới trang lịch sử.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi.


## Giai đoạn 24: Hỗ Trợ Dark Mode Toàn Trang (Theo Hệ Thống & Tuỳ Chọn Thủ Công)
- **Mục tiêu**: Bổ sung chế độ giao diện tối (Dark Mode) tự động theo tuỳ chọn hệ thống, chống nháy sáng khi tải trang (FOUC), và cho phép người dùng chuyển đổi thủ công giữa Hệ thống / Sáng / Tối.
- **Thay đổi**:
  - `index.html`, `src/styles/index.css`: Khai báo `<meta name="color-scheme" content="light dark" />`, inline script đồng bộ `localStorage` trước khi render, cấu hình `@custom-variant dark` cho Tailwind CSS v4 gắn với `meta[name="color-scheme"]` và `prefers-color-scheme`, cùng biến CSS `light-dark()` (có fallback).
  - `src/hooks/useColorScheme.ts`: Hook quản lý trạng thái `system` / `light` / `dark`, lắng nghe thay đổi `matchMedia` và đồng bộ `storage` giữa các tab.
  - `src/components/layout/HeaderBar.tsx`, `src/components/settings/SettingsDialog.tsx`, `src/App.tsx`: Thêm nút chuyển nhanh Sáng/Tối trên thanh Header và bộ chọn 3 trạng thái (`Hệ thống`, `Sáng`, `Tối`) trong hộp thoại Cài đặt.
  - `src/components/hero/HeroLauncher.tsx`, `src/components/hero/HistoryList.tsx`, `src/components/reader/ReaderToolbar.tsx`, `src/components/reader/ReaderExtraTools.tsx`, `src/components/reader/PagedNavigator.tsx`, `src/components/reader/ReaderWorkspace.tsx`, `src/components/reader/MangaPageCard.tsx`, `src/components/reader/BubbleEditorModal.tsx`, `src/components/reader/ResumePromptDialog.tsx`: Bổ sung bảng màu `dark:*` đồng bộ trên toàn bộ giao diện và các hộp thoại.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi.


## Giai đoạn 27: Giữ Đúng Vị Trí Trang Khi Chuyển Chế Độ Đọc & Tải Thông Minh Từ Điểm Lịch Sử
- **Mục tiêu**: Khắc phục lỗi chuyển từ chế độ `Từng trang` (click lật) sang `Cuộn dọc` bị nhảy về trang 1, đồng thời ngăn việc tự động dịch/tải lại từ trang 1 đến trang đang dừng khi mở lại từ lịch sử bị mất cache; chỉ dịch từ trang lịch sử trở đi và tự động tải các trang trước đó theo nhu cầu khi người dùng click lùi hoặc cuộn lên.
- **Thay đổi**:
  - `src/hooks/useReaderNavigation.ts`: Tự động giữ nguyên `safeIndex` hai chiều khi chuyển đổi giữa `paged` và `scroll`; nhảy thẳng (`behavior: 'auto'`) tới đúng `#manga-page-<idx>` kèm cờ `isJumping` tránh kích hoạt `IntersectionObserver` các trang trung gian; theo dõi hướng cuộn (`userScrolledUpRef`) và mốc neo `scrollAnchorIndexRef` để chỉ dịch trang trước mốc lịch sử khi người dùng thực sự cuộn lên hoặc click lùi trang.
  - `src/components/reader/ReaderWorkspace.tsx`, `src/components/reader/MangaPageCard.tsx`: Tạm khoá auto-load khi hộp thoại tiếp tục đọc đang mở hoặc đang nhảy trang, giữ chiều cao tối thiểu (`min-h-[360px]`) cho ảnh chưa tải ở chế độ cuộn, và dùng `loading="lazy"` cho trang đầu khi đang khôi phục ở trang sau.
  - `src/App.tsx`: Dùng `window.scrollTo({ top: 0, behavior: 'instant' })` khi tải chương mới để không xung đột với thao tác nhảy tới trang lịch sử.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi.


## Giai đoạn 25: Gom Gọn Header & Thanh Công Cụ Đọc Truyện Thành Một Thanh Sticky Duy Nhất
- **Mục tiêu**: Khắc phục tình trạng thanh công cụ bị trôi mất khi cuộn ở chế độ Cuộn dọc và gom gọn Header + thanh điều khiển chương thành một thanh sticky mỏng, tiết kiệm diện tích.
- **Thay đổi**:
  - `src/components/layout/HeaderBar.tsx`: Giảm chiều cao thanh trên (`h-12`), hỗ trợ nhận thanh điều khiển chương làm `children` ngay bên trong `<header className="sticky top-0 z-40 ...">`.
  - `src/components/reader/ReaderToolbar.tsx`, `src/components/reader/ReaderExtraTools.tsx`: Gom gọn tiêu đề chương, bộ đếm tiến độ, nút chuyển `Từng trang` / `Cuộn dọc`, `Dịch hết` và thanh tiến độ `h-0.5` vào dải công cụ dính; chuyển nhóm công cụ mở rộng (phông chữ, nhảy trang, quét lại ảnh, tải `.html`, và chọn chế độ hiển thị trên mobile) thành popover gọn có hỗ trợ đóng bằng `Esc` / click ngoài.
  - `src/components/reader/ReaderWorkspace.tsx`, `src/App.tsx`, `src/components/reader/MangaPageCard.tsx`: Kết nối `HeaderBar` + `ReaderToolbar` thống nhất, tách cảnh báo demo/lỗi ra phần đầu `<main>` và tăng `scroll-mt-24` để nhảy trang ở chế độ cuộn không bị che khuất dưới header.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi.


## Giai đoạn 27: Giữ Đúng Vị Trí Trang Khi Chuyển Chế Độ Đọc & Tải Thông Minh Từ Điểm Lịch Sử
- **Mục tiêu**: Khắc phục lỗi chuyển từ chế độ `Từng trang` (click lật) sang `Cuộn dọc` bị nhảy về trang 1, đồng thời ngăn việc tự động dịch/tải lại từ trang 1 đến trang đang dừng khi mở lại từ lịch sử bị mất cache; chỉ dịch từ trang lịch sử trở đi và tự động tải các trang trước đó theo nhu cầu khi người dùng click lùi hoặc cuộn lên.
- **Thay đổi**:
  - `src/hooks/useReaderNavigation.ts`: Tự động giữ nguyên `safeIndex` hai chiều khi chuyển đổi giữa `paged` và `scroll`; nhảy thẳng (`behavior: 'auto'`) tới đúng `#manga-page-<idx>` kèm cờ `isJumping` tránh kích hoạt `IntersectionObserver` các trang trung gian; theo dõi hướng cuộn (`userScrolledUpRef`) và mốc neo `scrollAnchorIndexRef` để chỉ dịch trang trước mốc lịch sử khi người dùng thực sự cuộn lên hoặc click lùi trang.
  - `src/components/reader/ReaderWorkspace.tsx`, `src/components/reader/MangaPageCard.tsx`: Tạm khoá auto-load khi hộp thoại tiếp tục đọc đang mở hoặc đang nhảy trang, giữ chiều cao tối thiểu (`min-h-[360px]`) cho ảnh chưa tải ở chế độ cuộn, và dùng `loading="lazy"` cho trang đầu khi đang khôi phục ở trang sau.
  - `src/App.tsx`: Dùng `window.scrollTo({ top: 0, behavior: 'instant' })` khi tải chương mới để không xung đột với thao tác nhảy tới trang lịch sử.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi.


## Giai đoạn 26: Tối Ưu Toàn Bộ Header & Công Cụ Đọc Truyện Gọn Trên Đúng 1 Hàng Duy Nhất (Desktop & Mobile)
- **Mục tiêu**: Đưa toàn bộ Header và công cụ đọc chương lên **1 hàng sticky duy nhất (`h-12`)** mà không bỏ bớt bất kỳ tính năng nào, đồng thời tối ưu trải nghiệm chạm trên Mobile.
- **Thay đổi**:
  - `src/components/layout/HeaderBar.tsx`: Rút gọn thành 1 hàng sticky `h-12` (Logo thu gọn icon khi đang đọc, nút `Link2` mở nhanh thanh dán URL khi cần, `Toàn màn hình`, `Sáng/Tối`, `Cài đặt` + thanh tiến độ `h-0.5` sát mép dưới).
  - `src/components/reader/ReaderToolbar.tsx`: Đặt tên chương (kèm sửa nhanh + badge tiến độ `X/Y`), bộ chuyển `Bản dịch` / `Bản gốc` / `Song song` (`lg:`), nút chuyển `Từng trang` / `Cuộn dọc` (1 chạm trên mobile, segmented trên desktop), `Giữ xem gốc`, `Dịch hết` và nút `Công cụ` trên cùng một hàng.
  - `src/components/reader/ReaderExtraTools.tsx`: Nâng cấp popover `Công cụ` (`fixed inset-x-2 top-13` trên mobile để không tràn mép) hiển thị đầy đủ tên chương + thống kê (`%`, `Đã lưu sẵn`, `tok`), phông chữ, nhảy trang, quét lại ảnh, tải `.html`, kèm nhóm chuyển chế độ hiển thị / kiểu đọc / toàn màn hình / sáng-tối cho màn hình nhỏ.
  - `src/components/reader/ReaderWorkspace.tsx`, `src/App.tsx`: Kết nối đầy đủ props cho bố cục 1 hàng thống nhất.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi.


## Giai đoạn 27: Giữ Đúng Vị Trí Trang Khi Chuyển Chế Độ Đọc & Tải Thông Minh Từ Điểm Lịch Sử
- **Mục tiêu**: Khắc phục lỗi chuyển từ chế độ `Từng trang` (click lật) sang `Cuộn dọc` bị nhảy về trang 1, đồng thời ngăn việc tự động dịch/tải lại từ trang 1 đến trang đang dừng khi mở lại từ lịch sử bị mất cache; chỉ dịch từ trang lịch sử trở đi và tự động tải các trang trước đó theo nhu cầu khi người dùng click lùi hoặc cuộn lên.
- **Thay đổi**:
  - `src/hooks/useReaderNavigation.ts`: Tự động giữ nguyên `safeIndex` hai chiều khi chuyển đổi giữa `paged` và `scroll`; nhảy thẳng (`behavior: 'auto'`) tới đúng `#manga-page-<idx>` kèm cờ `isJumping` tránh kích hoạt `IntersectionObserver` các trang trung gian; theo dõi hướng cuộn (`userScrolledUpRef`) và mốc neo `scrollAnchorIndexRef` để chỉ dịch trang trước mốc lịch sử khi người dùng thực sự cuộn lên hoặc click lùi trang.
  - `src/components/reader/ReaderWorkspace.tsx`, `src/components/reader/MangaPageCard.tsx`: Tạm khoá auto-load khi hộp thoại tiếp tục đọc đang mở hoặc đang nhảy trang, giữ chiều cao tối thiểu (`min-h-[360px]`) cho ảnh chưa tải ở chế độ cuộn, và dùng `loading="lazy"` cho trang đầu khi đang khôi phục ở trang sau.
  - `src/App.tsx`: Dùng `window.scrollTo({ top: 0, behavior: 'instant' })` khi tải chương mới để không xung đột với thao tác nhảy tới trang lịch sử.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi.


## Giai đoạn 27: Nút Chỉnh Cỡ Chữ Bản Dịch & Đặt Mặc Định Phông Viết Tay
- **Mục tiêu**: Cho phép người dùng giảm/tăng kích thước chữ bản dịch toàn chương theo ý muốn và đặt phông viết tay (`manga-hand`) làm mặc định.
- **Thay đổi**:
  - `src/types/manga.types.ts`, `src/hooks/useTranslatorSettings.ts`: Thêm `fontScale` (mặc định `1`) vào `TranslatorSettings` và chuyển `DEFAULT_SETTINGS.fontStyle` sang `'manga-hand'`.
  - `src/utils/bubbleGeometry.ts`, `src/components/reader/BubbleOverlay.tsx`, `src/utils/exportTranslatedManga.ts`: Hỗ trợ tham số `fontScale` khi tính toán cỡ chữ khung thoại trên giao diện đọc và khi xuất file `.html` offline; điều chỉnh ngưỡng chữ tối thiểu theo `fontScale` để có thể thu nhỏ chữ mượt mà.
  - `src/components/reader/ReaderExtraTools.tsx`, `src/components/reader/ReaderToolbar.tsx`, `src/components/reader/ReaderWorkspace.tsx`, `src/components/reader/MangaPageCard.tsx`, `src/App.tsx`: Thêm bộ nút **Cỡ chữ bản dịch** (`−` / `%` bấm để đặt lại `100%` / `+`, phạm vi `65%–130%`) trong bảng `Công cụ`.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi.


## Giai đoạn 28: Stream Trực Tiếp Ảnh Qua Proxy (`handleImageProxy`)
- **Mục tiêu**: Giảm thời gian chờ (TTFB) khi tải trang truyện qua `/api/image-proxy` trên Railway (region Singapore) bằng cách stream trực tiếp từng chunk từ nguồn ảnh về trình duyệt thay vì đợi tải toàn bộ ảnh vào RAM rồi mới trả về.
- **Thay đổi**:
  - `server/routes/proxyRoute.ts`: Tách `resolveImageRequestParams` dùng chung; nâng cấp `handleImageProxy` sang cơ chế stream trực tiếp (`Readable.fromWeb` + backpressure `pause`/`resume`), hỗ trợ hủy kết nối upstream khi client đóng sớm (`AbortController`), đồng thời vẫn gom cache RAM cho ảnh `<= 6 MB` để tái sử dụng với `fetchRemoteImageBuffer` khi dịch qua Gemini Vision.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi.


## Giai đoạn 29: Xây Dựng Trang Web Đọc Truyện Online Chuẩn Chỉnh (nhentai API v2 + Bộ Dịch AI)
- **Mục tiêu**: Nâng cấp từ công cụ dán link đơn lẻ thành cổng đọc truyện hoàn chỉnh gồm Khám phá (Mới nhất / Thịnh hành / Tìm kiếm / Lọc ngôn ngữ & Tag), Chi tiết truyện (Thông tin + Xem trước trang + Truyện liên quan), Tủ truyện cá nhân, Ngẫu nhiên và kết nối trực tiếp với bộ đọc & dịch AI sẵn có.
- **Các file đã tạo / cập nhật**:
  - `src/types/nhentai.types.ts`, `src/types/manga.types.ts`: Khai báo kiểu TypeScript nghiêm ngặt cho danh mục, chi tiết, tag, bookmark và cấu hình API v2 (`nhentaiApiKey`, `nhentaiApiBase`, `blacklistedTags`).
  - `server/utils/nhentaiNormalizer.ts`, `server/utils/nhentaiClient.ts`, `server/routes/nhentaiRoute.ts`, `server/index.ts`, `server/utils/htmlImageExtractor.ts`, `render.yaml`: Adapter gọi nhentai API v2 kèm `Authorization: Key`, cache RAM 60s, chuẩn hóa dual-schema, chẩn đoán lỗi mạng/TLS và hỗ trợ dán mã `#ID` trực tiếp.
  - `src/utils/chapterRouter.ts`, `src/utils/localLibraryStore.ts`, `src/hooks/useTranslatorSettings.ts`, `src/components/settings/NhentaiSettingsSection.tsx`, `src/components/settings/SettingsDialog.tsx`: Mở rộng điều hướng `/`, `/library`, `/paste`, `/gallery/:id`, `/gallery/:id/trang-:n`, lưu tủ truyện local và ẩn tag nội bộ (Blacklist).
  - `src/hooks/useGalleryCatalog.ts`, `src/hooks/useGalleryDetail.ts`, `src/hooks/usePortalState.ts`, `src/hooks/useFocusAndKeys.ts`, `src/hooks/useAppRouting.ts`: Tách sạch logic gọi API, chuyển đổi sang `MangaPageItem[]`, điều hướng và phím tắt.
  - `src/components/layout/HeaderBar.tsx`, `src/components/layout/HeaderPortalControls.tsx`, `src/components/catalog/CatalogView.tsx`, `src/components/catalog/CatalogFilterBar.tsx`, `src/components/catalog/GalleryCard.tsx`, `src/components/catalog/GalleryDetailView.tsx`, `src/components/catalog/TagGroupList.tsx`, `src/components/catalog/PagePreviewGrid.tsx`, `src/components/catalog/LibraryView.tsx`, `src/components/catalog/PortalShell.tsx`, `src/components/reader/ReaderToolbar.tsx`, `src/components/reader/ReaderWorkspace.tsx`, `src/App.tsx`: Hoàn thiện giao diện cổng đọc truyện chuẩn Responsive + Dark/Light OLED, hỗ trợ đọc bản gốc 0 Token và quay lại trang chi tiết truyện từ thanh đọc.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi; kiểm tra toàn bộ file mới/sửa đều `< 290` dòng; chạy test Express routes & normalizer/router pass.


## Giai đoạn 30: Bộ Lọc Chuyên Sâu Theo Tag (Bao Gồm / Loại Trừ) & Tác Giả (Artist)
- **Mục tiêu**: Bổ sung mục lọc chuyên sâu theo Tác giả (`artist:"..."`) và kết hợp nhiều Tag bao gồm (`tag:"..."`) / loại trừ (`-tag:"..."`) ngay trên trang Khám phá, đồng thời cho phép bấm trực tiếp vào tên Tác giả dưới mỗi thẻ truyện để lọc nhanh.
- **Thay đổi**:
  - `src/utils/chapterRouter.ts`, `server/utils/nhentaiClient.ts`, `server/routes/nhentaiRoute.ts`, `src/hooks/useGalleryCatalog.ts`: Mở rộng URL query (`artist`, `tags`, `exclude`) và bộ ghép cú pháp tìm kiếm kết hợp đồng thời Tag + Tác giả + Ngôn ngữ + Sắp xếp.
  - `src/components/catalog/TagArtistFilterPanel.tsx`, `src/components/catalog/CatalogFilterBar.tsx`: Tạo bảng mở rộng **Tag & Tác giả** gồm ô lọc Tác giả kèm gợi ý động từ trang hiện tại / tủ truyện, ô nhập nhiều Tag bao gồm/loại trừ, nhóm 20 Tag định dạng & thể loại phổ biến chọn nhanh 1 chạm, và dải chip hiển thị bộ lọc đang bật.
  - `src/components/catalog/GalleryCard.tsx`, `src/components/catalog/CatalogView.tsx`, `src/components/catalog/PortalShell.tsx`: Biến tên Tác giả trên thẻ truyện thành nút lọc trực tiếp và đồng bộ click tag ở trang chi tiết về đúng bộ lọc `artist` hoặc `tags`.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi; toàn bộ file `< 270` dòng; smoke test kiểm chứng ghép query `artist` + `tag` + `-tag` + `language` pass.


## Giai đoạn 31: Xoá Sạch Chữ Gốc Tới Từng Pixel & Tách Thuỳ Bong Bóng (Chống Chữ Gốc/Dịch Lẫn Lộn)
- **Mục tiêu**: Khắc phục lỗi bản dịch đè lên bản gốc nhưng không xoá sạch (còn sót cột chữ Nhật ngoài `box_2d`, bong bóng ghép nhiều thuỳ bị đặt chữ lệch).
- **Thay đổi**:
  - `server/utils/geminiPromptBuilder.ts` (mới), `server/utils/geminiVision.ts`: Prompt/schema yêu cầu `box_2d` bao trọn 100% cột chữ (kể cả dấu `…!?`, furigana), tách riêng từng thuỳ bong bóng ghép, lọc trùng toạ độ (`deduplicateDetectedBubbles`).
  - `src/utils/bubbleMaskCleaner.ts`, `bubbleEnclosedHoleEraser.ts`, `bubblePixelOps.ts`, `bubbleLobePartition.ts` (mới): Dò vùng nền bong bóng kín bằng flood-fill, xoá mọi nét chữ bên trong (không phụ thuộc `box_2d`) + nội suy theo scanline giữ nguyên viền/gradient; Voronoi theo cổ thắt để tách các thuỳ và canh lại hộp chữ vào lõi mỗi thuỳ; bong bóng hở/SFX dùng thuật toán cụm ký tự.
  - `src/hooks/useBubbleCanvasCleaner.ts` (mới), `MangaPageCard.tsx`, `BubbleOverlay.tsx`, `bubbleGeometry.ts`, `exportTranslatedManga.ts`: Lớp `<canvas>` xoá chữ phủ trên ảnh, chữ dịch đặt theo hộp lõi đã tinh chỉnh; xuất `.html` dùng cùng thuật toán.
- **Kiểm thử**: `npm run build` pass; kịch bản mô phỏng (cột chữ ngoài box, 3 thuỳ dính nhau, bong bóng tối, khuôn mặt) pass — chữ gốc xoá sạch, viền & mặt nhân vật nguyên vẹn.


## Giai đoạn 32: Đồng Bộ Giao Diện Tủ Truyện Giống Trang Chủ
- **Mục tiêu**: Thiết kế lại trang Tủ truyện (`LibraryView`) dùng chung bố cục lưới, thẻ truyện (`GalleryCard`), huy hiệu ngôn ngữ/số trang đã dịch và thanh tìm kiếm/lọc/sắp xếp đồng bộ với trang chủ (`CatalogView` + `CatalogFilterBar`).
- **Các file đã cập nhật**:
  - `src/utils/localLibraryStore.ts`: Thêm `getTranslatedPagesByGalleryId` (dùng chung cho cả `CatalogView` và `LibraryView`) và `bookmarkToGallerySummary`.
  - `src/components/catalog/GalleryCard.tsx`: Thêm tuỳ chọn `onRemove` để tái sử dụng trực tiếp `GalleryCard` trong Tủ truyện với nút xoá nhanh ở góc trên phải.
  - `src/components/catalog/LibraryView.tsx`: Đồng bộ khung `max-w-7xl`, lưới responsive `2 → 6` cột, thanh tìm kiếm + sắp xếp (`Mới lưu`, `Tên A-Z`, `Nhiều trang`, `Đã dịch`) + lọc ngôn ngữ, hiển thị tiến độ trang đã dịch và bấm lọc theo tác giả.
  - `src/components/catalog/PortalShell.tsx`: Kết nối `onSelectArtist` và `onBrowseCatalog` cho `LibraryView`.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi.


## Giai đoạn 33: Sửa Triệt Để Lỗi Xoá Nhoè, Lệch Khung & Tràn Chữ Bong Bóng (Cập nhật Giai đoạn 31)
- **Mục tiêu**: Khắc phục tình trạng bản cũ xoá nhoè ngang (kéo vệt xám từ viền chữ), rò rỉ flood-fill ra nền khung truyện làm chữ dịch nhảy ra ngoài bong bóng, và chữ Tiếng Việt bị tràn khỏi khung thoại.
- **Thay đổi**:
  - `server/utils/geminiPromptBuilder.ts`: Khôi phục thứ tự `box_2d` trước `originalText` trong `GEMINI_RESPONSE_SCHEMA` để chuẩn hoá grounding toạ độ từ Gemini Vision.
  - `src/utils/bubblePixelOps.ts`, `src/utils/bubbleRoiFlood.ts` (mới), `src/utils/bubbleSafeBox.ts` (mới), `src/utils/bubbleLobePartition.ts`, `src/utils/bubbleMaskCleaner.ts` (xoá `bubbleEnclosedHoleEraser.ts` cũ):
    - Thay nội suy run-length gây nhoè bằng `fillClosedBubbleInterior`: phủ toàn bộ lòng bong bóng kín (`dist >= 2.2`) bằng màu giấy theo từng hàng ngang (`rowColor`, làm mượt dọc 5 hàng để giữ gradient và không kéo vệt xám).
    - Siết chặt kiểm tra kín viền (`3x3` erosion, `wallRatio >= 0.78`, `bgArea/bboxArea >= 0.30`, giới hạn diện tích/kích thước vùng kín, kiểm tra `seedInRoiRatio >= 0.30` và giới hạn nhảy tâm thuỳ `maxCenterJump`). Bong bóng hở viền/SFX giữ nguyên `box_2d` và phủ nền đặc trên overlay thay vì vẽ đè nửa vời lên Canvas.
  - `src/components/reader/BubbleOverlay.tsx`, `src/utils/bubbleGeometry.ts`, `src/components/reader/MangaPageCard.tsx`, `src/utils/exportTranslatedManga.ts`: Đo tràn chữ trực tiếp trên `spanRef` (bỏ `max-h-full` gây đo sai chiều cao) để thu cỡ chữ vừa khít hộp; bỏ `textShadow`/`strokeText` gây nhoè trên bong bóng đã xoá sạch; sửa race condition `imgLoaded` khi ảnh đã có sẵn trong cache trình duyệt.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi; toàn bộ 12 file liên quan đều `< 270` dòng; `verifyBubbleCleaner.ts` pass toàn bộ (xoá sạch không nhoè, giữ nguyên gradient & nét nhân vật, tách chuẩn 3 thuỳ, từ chối 100% bong bóng hở viền tràn ra khung, warm run `71.1ms`).


## Giai đoạn 34: Tối Ưu Tách Nét Chữ Khỏi Viền, Cắt Cổ Rò Rỉ & Chống Mất Chữ Theo Kiến Trúc Open-Source Manga Cleaners
- **Mục tiêu**: Giải quyết triệt để 5 lỗi thực tế từ ảnh chụp người dùng (chữ Hán/Anh đậm chặn flood-fill, chữ trắng trên nền trắng bị ẩn, bong bóng hở viền tràn sang mặt/cổ nhân vật, hộp chữ lệch khỏi bong bóng đã xoá, và chữ bị cắt sát mép ảnh) dựa trên tham khảo kiến trúc từ `VoxelCubes/PanelCleaner`, `zyddnys/manga-image-translator` và `guuguo/MangaInlay`.
- **Thay đổi**:
  - `src/utils/bubbleRoiWindow.ts` (mới), `src/utils/bubbleRoiFlood.ts`:
    - Phân loại Connected Components (`classifyWallVsGlyphMask`) trước khi flood-fill để tách biệt nét chữ rời (`glyph`) khỏi đường viền khung/nhân vật (`wallMask`), giúp flood-fill xuyên qua chữ Hán/Anh dày đặc sát viền mà không làm vỡ đường viền.
    - Ưu tiên gieo hạt từ lõi trung tâm `box_2d` để góc khung chữ nhật không rò ra ngoài bong bóng cong; mở rộng cửa sổ tìm kiếm cho bong bóng nhiều thuỳ.
    - Áp dụng **Euclidean Neck-Severing Opening** (`applyNeckSeveringOpening`) cắt đứt các khe hở rò rỉ `4–11px` sang cổ/mặt nhân vật trong khi vẫn giữ nguyên bong bóng nhiều thuỳ có `box_2d` ở từng thuỳ, kết hợp giới hạn diện tích theo số thuỳ `K` (`<= 11%` cho 1 bong bóng đơn).
  - `src/utils/bubblePixelOps.ts`, `src/utils/bubbleOpenCleaner.ts` (mới), `src/utils/bubbleMaskCleaner.ts`:
    - `samplePaperColorInBox` lấy mẫu cả viền đệm `+1.5%` và siết điều kiện nhận diện nền tối (`p75 < 135 && ...`), bổ sung `ensureContrastingTextColor` chống tuyệt đối lỗi chữ trắng trên nền trắng.
    - `fillClosedBubbleInterior` phân tách `eraseDist` (không kẹp mép ảnh bị cắt để xoá sạch tới sát mép) và `layoutDist` (kẹp cả 4 mép để giữ lề chữ an toàn).
    - Với bong bóng hở viền/SFX, `cleanOpenBubbleGlyphs` xoá cụm ký tự nối liền theo cột/hàng quanh `box_2d` mà không bao giờ nhảy sang mặt nhân vật.
  - `src/utils/bubbleLobePartition.ts`, `src/utils/bubbleSafeBox.ts`: Bổ sung `ClampEdgeFlags` và `clampFallbackInsideLobe` đảm bảo mọi bong bóng đã xoá sạch luôn đặt chữ nằm gọn bên trong lòng thuỳ tương ứng.
  - `src/hooks/useBubbleCanvasCleaner.ts`, `src/components/reader/MangaPageCard.tsx`, `src/components/reader/BubbleOverlay.tsx`, `src/utils/exportTranslatedManga.ts`: Truyền trực tiếp `sampledColors` vào overlay/xuất HTML, đồng bộ sửa `textColor` cũ bị sai tương phản và thêm `[overflow-wrap:anywhere]` chống tràn ngang/dọc.
- **Kiểm thử**: `npm run build` (`tsc --noEmit && vite build`) pass 0 lỗi; toàn bộ 11 file liên quan đều `<= 263` dòng (`106`–`263`); `verifyBubbleCleaner.ts` pass cả 7 kịch bản thực tế (chữ Nhật cột dọc, 3 thuỳ chuyển sắc, chữ Hán dày sát viền, chữ Anh sát mép cắt ảnh, hộp lệch ngoài bầu thoại, nền trắng bị gắn cờ tối sai, bong bóng hở viền rò sang mặt nhân vật).

## Giai đoạn 35: Tăng Cỡ Chữ Đọc Truyện Mặc Định Lên 150%
- **Mục tiêu**: Tăng kích thước chữ bản dịch mặc định (mức `100%`) lên ~150% so với trước để dễ đọc hơn, đồng thời giữ cơ chế tự thu vừa khung tránh tràn chữ.
- **Thay đổi**:
  - [bubbleGeometry.ts](file:///Users/mathi/Desktop/manga-live-translator/src/utils/bubbleGeometry.ts): Nhân hệ số `1.5` cho `estimatedSize`, nâng `responsiveMax` (`21–31px`), `maxAllowedByBox` (`safeH * 0.6`, `safeW * 0.42`) và `minBase` (`14–16.5px`).
  - [BubbleOverlay.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/reader/BubbleOverlay.tsx): Nâng giới hạn vòng lặp tự co chữ (`guard < 60`) và cập nhật `minReadable` lên `Math.max(7.5, Number((8.5 * fontScale).toFixed(1)))` để đảm bảo chữ lớn vẫn không tràn khỏi bong bóng hẹp.
  - [ReaderExtraTools.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/reader/ReaderExtraTools.tsx): Mở rộng mức tăng cỡ chữ tối đa từ `130%` (`1.3`) lên `160%` (`1.6`).
- **Kiểm thử**: `npx tsc --noEmit && npm run build` pass 0 lỗi.

## Giai đoạn 36: Nút Tải Lại Ảnh Khi Lỗi Hiển Thị & Tự Động Fallback CDN Proxy
- **Mục tiêu**: Khắc phục tình trạng thẻ `<img>` hiển thị chấm hỏi (`?`) dù trang đã dịch xong (`status === 'done'`), đồng thời cho phép bấm **Tải lại ảnh** ngay kế bên nút **Dịch lại**.
- **Thay đổi**:
  - [imageFetchHelper.ts](file:///Users/mathi/Desktop/manga-live-translator/server/utils/imageFetchHelper.ts) (mới), [proxyRoute.ts](file:///Users/mathi/Desktop/manga-live-translator/server/routes/proxyRoute.ts): Bổ sung retry tự động & fallback xoay vòng giữa các CDN node nhentai (`i.nhentai.net`, `i1..i4.nhentai.net` / `t..t4`), chặn phản hồi không phải ảnh (`text/html` từ Cloudflare/nhà mạng), chia sẻ `inflightFetches` cho `/api/image-proxy` và hỗ trợ tham số `_imgRetry` bỏ qua cache lỗi cũ.
  - [nhentaiNormalizer.ts](file:///Users/mathi/Desktop/manga-live-translator/server/utils/nhentaiNormalizer.ts): Bổ sung ánh xạ đuôi `a -> avif` và fallback đọc `pageObj.url` nếu schema thiếu `pageObj.path`.
  - [usePageImageLoader.ts](file:///Users/mathi/Desktop/manga-live-translator/src/hooks/usePageImageLoader.ts) (mới), [MangaPageCard.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/reader/MangaPageCard.tsx): Thêm hook quản lý vòng đời tải ảnh (`onError`, nhận diện ảnh chết sẵn trong cache, tự động thử tải lại 1 lần khi trang vừa dịch xong mà ảnh đang lỗi, và hiện nút **Tải lại ảnh** kế bên nút **Dịch lại** khi ảnh lỗi hoặc treo quá `8s`, kèm thẻ nạp lại trên khung ảnh cho chế độ Toàn màn hình).
- **Kiểm thử**: `npx tsc --noEmit && npm run build` pass 0 lỗi; unit/smoke test `imageFetchHelper` & `proxyRoute` pass.

## Giai đoạn 37: Preload Ảnh Tuần Tự Theo Thứ Tự Ưu Tiên (`+1 → +2 → +3`)
- **Mục tiêu**: Tránh tải dồn 5 trang tiếp theo cùng lúc gây nghẽn băng thông với trang đang xem và tăng nguy cơ lỗi chấm hỏi (`?`) trên CDN.
- **Thay đổi**:
  - [imagePreloader.ts](file:///Users/mathi/Desktop/manga-live-translator/src/utils/imagePreloader.ts) (mới): Tạo `SequentialImagePreloader` tải tuần tự từng trang một tối đa `3` trang kế tiếp (`+1` xong mới sang `+2`, `+3`), giữ tối đa `12` ảnh LRU hợp lệ (không lưu URL tải lỗi), tự huỷ vòng preload cũ khi lật trang nhanh.
  - [useReaderNavigation.ts](file:///Users/mathi/Desktop/manga-live-translator/src/hooks/useReaderNavigation.ts), [MangaPageCard.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/reader/MangaPageCard.tsx), [ReaderWorkspace.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/reader/ReaderWorkspace.tsx): Chờ trang đang xem tải xong (hoặc tối đa `2.5s` fallback) rồi mới kích hoạt preload tuần tự, đồng thời không huỷ tiến trình preload khi trạng thái dịch của trang khác cập nhật.
- **Kiểm thử**: `npx tsc --noEmit && npm run build` pass 0 lỗi; test logic `SequentialImagePreloader` với mock `Image` pass.

## Giai đoạn 38: Tách Riêng Tủ Truyện & Lịch Sử Đọc Dịch Lên Header (Giao Diện Lưới Giống Trang Chủ)
- **Mục tiêu**: Tách biệt hoàn toàn **Tủ truyện** và **Lịch sử đọc dịch** thành hai mục riêng ngay trên thanh Header (`/library` và `/history`), đồng thời thiết kế trang Lịch sử theo giao diện lưới thẻ truyện giống trang chủ, tự động dùng trang đầu tiên làm ảnh bìa cho truyện ngoài API.
- **Thay đổi**:
  - [chapterRouter.ts](file:///Users/mathi/Desktop/manga-live-translator/src/utils/chapterRouter.ts), [usePortalState.ts](file:///Users/mathi/Desktop/manga-live-translator/src/hooks/usePortalState.ts), [useAppRouting.ts](file:///Users/mathi/Desktop/manga-live-translator/src/hooks/useAppRouting.ts): Bổ sung tab & route `/history` tách biệt khỏi `/library`, cùng hàm `extractGalleryIdFromSourceUrl`.
  - [HeaderPortalControls.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/layout/HeaderPortalControls.tsx), [HeaderBar.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/layout/HeaderBar.tsx): Đưa đủ 4 mục (`Khám phá`, `Tủ truyện`, `Lịch sử`, `Dán link`) lên thanh điều hướng Header với bố cục responsive 1 cây `<nav>` gọn gàng trên cả desktop lẫn di động.
  - [manga.types.ts](file:///Users/mathi/Desktop/manga-live-translator/src/types/manga.types.ts), [chapterCacheDb.ts](file:///Users/mathi/Desktop/manga-live-translator/src/utils/chapterCacheDb.ts), [useGalleryDetail.ts](file:///Users/mathi/Desktop/manga-live-translator/src/hooks/useGalleryDetail.ts), [localLibraryStore.ts](file:///Users/mathi/Desktop/manga-live-translator/src/utils/localLibraryStore.ts): Lưu và đọc `firstPageUrl` từ Supabase `pages_urls[0]` / IndexedDB `pages[0]` kèm `coverUrl`, `language`, `artists` và cache cục bộ ảnh bìa truyện API.
  - [useHistoryCovers.ts](file:///Users/mathi/Desktop/manga-live-translator/src/hooks/useHistoryCovers.ts) (mới), [HistoryCard.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/catalog/HistoryCard.tsx) (mới), [HistoryView.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/catalog/HistoryView.tsx) (mới): Giao diện Lịch sử dạng lưới thẻ truyện `2 → 6` cột giống trang chủ (tìm kiếm, sắp xếp, lọc `Từ API` / `Ngoài API`, thanh tiến độ đọc, sửa tiêu đề inline, xoá nhanh); truyện API ưu tiên ảnh bìa API (có fallback trang đầu), truyện ngoài API dùng trang đầu tiên làm ảnh bìa qua proxy.
  - [LibraryView.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/catalog/LibraryView.tsx), [HeroLauncher.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/hero/HeroLauncher.tsx), [PortalShell.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/catalog/PortalShell.tsx): Gỡ `HistoryList` cũ khỏi Tủ truyện và Dán link, kết nối `HistoryView` vào `PortalShell`.
- **Kiểm thử**: `npx tsc --noEmit && npm run build` pass 0 lỗi (`968ms`), toàn bộ file component/hook `<= 260` dòng; unit assertions cho route `/history`, `extractGalleryIdFromSourceUrl` và `proxiedChapterImage` pass.

## Giai đoạn 39: Phân Trang Cố Định 24 Truyện/Trang Cho Lịch Sử & Tủ Truyện
- **Mục tiêu**: Giới hạn số truyện hiển thị mỗi trang (`24` bộ/trang) trên **Lịch sử** và **Tủ truyện** để tránh tải lại/nạp ảnh hàng loạt gây chậm, hỗ trợ chuyển trang (`Trước` / `Sau` / `Tới trang`).
- **Thay đổi**:
  - [PaginationBar.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/catalog/PaginationBar.tsx) (mới): Tạo thanh phân trang dùng chung (`Trước`, `Trang X / Y`, `Sau`, ô nhảy tới trang).
  - [HistoryView.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/catalog/HistoryView.tsx), [LibraryView.tsx](file:///Users/mathi/Desktop/manga-live-translator/src/components/catalog/LibraryView.tsx): Cắt danh sách theo `ITEMS_PER_PAGE = 24` và chỉ truyền danh sách của trang hiện tại vào `useHistoryCovers` để chỉ tải ảnh bìa cho trang đang xem.
- **Kiểm thử**: `npx tsc --noEmit && npm run build` pass 0 lỗi (`987ms`).
