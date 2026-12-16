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
