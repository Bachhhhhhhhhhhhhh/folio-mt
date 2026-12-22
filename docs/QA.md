# FOLIO MT — BÁO CÁO KIỂM THỬ, BẢO MẬT & KIỂM ĐỊNH THỊ GIÁC (QA)

- **Ngày xác minh:** 2026-12-22
- **Môi trường kiểm thử thực tế:** Windows PowerShell 5.1, Node.js `v24.12.0`, `pnpm 10.34.10`, Python `3.14.11`, PostgreSQL WASM `@electric-sql/pglite 0.6.4`, Next.js `16.5.3`, Expo `58.1.4`, Playwright `1.66.1` (Chromium `161.0` + `@axe-core/playwright 4.14.1`).

---

## 1. Ma trận Kiểm thử Tự động Đã Thực Thi Thực Tế

| Tầng kiểm thử | Lệnh chạy | Kết quả | Nội dung kiểm chứng cụ thể |
|---|---|---|---|
| **Secret & Private ID Leak Scan** | `pnpm security:scan` | **PASS (`0` vi phạm / 132 tệp)** | Quét chống rò rỉ toàn bộ `727` Google Drive File IDs từ manifest riêng tư, `4` SHA-256 anchor digests, API keys (`AIza`, `gho_`, `sb_secret_`), JWT `service_role` và tên tệp CV cá nhân. |
| **Static Typecheck & Lint** | `pnpm typecheck` & `pnpm lint` | **PASS (`0` lỗi trên cả 5 packages/apps)** | Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) trên `@folio/design`, `@folio/domain`, `@folio/data`, `@folio/web`, `@folio/mobile`. |
| **Unit Tests** | `pnpm test:unit` | **PASS (`6/6` tests)** | Tìm kiếm tiếng Việt có/không dấu, khử XSS Markdown (`<script>`, `onerror`, `javascript:`, `<iframe>`), múi giờ `Asia/Ho_Chi_Minh` & trạng thái hạn nộp trung thực, lịch SRS (`Again/Hard/Good/Easy`, sàn ease `1.30`), tiến độ 4 vòng & đếm ngược server deadline. |
| **PostgreSQL RLS & Storage Integration** | `pnpm test:rls` | **PASS (`7/7` tests)** | Thực thi trực tiếp `0001_folio_core.sql` + `0002_seed_authored_learning_content.sql` trên engine PostgreSQL thực với `SET LOCAL ROLE`: chặn `anon`; chặn tài khoản `pending` chưa có mã mời; chống dùng lại/hết hạn/sai email mã mời; chống tự nâng quyền `admin`; cô lập tuyệt đối User A vs User B; khóa bảng đáp án `private_grading` trước khi nộp & nộp idempotent; chia sẻ nhóm có thu hồi tức thì (`revoked_at`); kiểm tra magic bytes `%PDF-`/DOCX, chặn macro `vbaProject.bin`/SVG/HTML & TTL Signed URL. |
| **Playwright E2E + Axe WCAG 2.2 AA** | `pnpm test:e2e` | **PASS (`4/4` kịch bản)** | Bảo vệ route chưa đăng nhập, chặn Open Redirect, cổng mã mời `FOLIO-BETA-2026`, hành trình trọn vẹn Member A (Onboarding → Library Reader → Timed Quiz không lộ key → Case Lab mở khóa giải mẫu → STAR → Tracker 30 chương trình → Notes khử XSS → SRS), **đồng bộ đa context cùng UID**, **cô lập chéo User B**, **0 lỗi Axe WCAG 2.2 AA**, **0 tràn ngang (`scrollWidth <= clientWidth`) từ `1440px` xuống `320px`**, và chụp bộ 17 ảnh QA Sáng/Tối. |
| **Production Web Build** | `pnpm build` | **PASS (`0` lỗi, `0` cảnh báo)** | Next.js 16.5.3 Turbopack build sạch toàn bộ route động & PWA assets. |
| **Expo Native Config Check** | `npx expo config --type public` | **PASS** | Xác nhận cấu hình `sdkVersion: 58.0.0`, deep-link `foliomt://auth/callback`, `expo-router`, `expo-secure-store` và `tsc --noEmit` của `apps/mobile`. |

---

## 2. Nhật ký Kiểm định Thị giác trên Trình duyệt Thật (Alpha 1 → Alpha 2)

Đã chạy trình duyệt trực tiếp trên `http://localhost:3000` qua hai vòng đánh giá thiết kế:
1. **Phát hiện ở Alpha 1 & Đã sửa triệt để ở Alpha 2:**
   - Bổ sung bộ render `<FormattedMarkdown />` an toàn kết hợp font `Source Serif 4` (`72ch`) trong Split Reader và Case Studio (xóa hoàn toàn hiện tượng lộ ký hiệu `**` hoặc `\n` thô và sửa ký tự lạ trong Exhibit 2 thành `"gồm VAT 8%"`).
   - Khóa chiều cao thanh bên Desktop (`lg:sticky lg:top-0 lg:h-screen`) giữ khối nhận diện tài khoản cố định khi cuộn danh sách 30 chương trình MT.
   - Chống ngắt dòng chữ mồ côi trên toàn bộ huy hiệu trạng thái, bảng `/applications` và `/admin/imports`, đồng thời căn đáy đồng nhất cho 8 thẻ chỉ số Dry-run.
   - Ẩn chữ `"Folio MT"` dưới ngưỡng `380px` (giữ biểu trưng `[F]`) và tắt `devIndicators` để khung hình siêu nhỏ `320×568` không có bất kỳ điểm chồng lấn nào ở cả thanh trên lẫn thanh điều hướng đáy.

---

## 3. Các Hạng mục Chưa Xác minh Trực tuyến / Cần Thao tác Chủ dự án

1. **Google OAuth thật trên môi trường Cloud:** Mã nguồn PKCE SSR (`apps/web`) và System Browser Deep-link (`apps/mobile`) đã hoàn thiện, nhưng chưa bấm consent Google thực tế vì chưa được cấp khóa Supabase Cloud & Google OAuth Client của chủ dự án.
2. **File cài đặt nhị phân đã ký (`.apk` / TestFlight `.ipa`):** Mã nguồn gốc React Native/Expo (`apps/mobile`) đã vượt qua kiểm tra kiểu tĩnh và cấu hình SDK 58, nhưng máy trạm Windows cục bộ không có macOS/Xcode cho iOS và chưa đăng nhập tài khoản EAS của chủ dự án để ký cloud binary.

## Kiểm thử nhánh production hardening — 22/12/2026

Windows, Node.js 24.12.0, pnpm 10.34.10 và Chromium Playwright. Mọi tài khoản, hoạt động đọc và CV trong suite là fixture. Chạy PostgreSQL/PGlite cục bộ.

| Lệnh hoặc phép thử | Kết quả |
| --- | --- |
| `pnpm install --frozen-lockfile` | Baseline cài được từ lockfile, exit 0. CI xác nhận lại với lockfile mới. |
| `pnpm typecheck`, `pnpm lint`, `pnpm build` | Xem lần chạy của PR. |
| `pnpm test` | 15 bài unit/RLS. Lần bổ sung policy Storage đạt 9/9 bài RLS, gồm Storage bucket mô phỏng trên PGlite và quyền truy cập sau khi thu hồi membership. |
| `pnpm test:e2e` | 5/5, exit 0 ở lần kiểm tra hardening. Gồm CV riêng tư, thay file, thu hồi link cũ, Chrome responsive 1440–320 px và Axe trong các tuyến có mặt trong suite. |
| `next start` + Chromium, cổng 3101 | Exit 0. Fixture HTTP 403, chuyển hướng khi chưa đăng nhập, 3 PNG manifest, service worker active, mất mạng hiện trang công khai và cache không chứa URL riêng. |
| `pnpm inventory:dry-run`, `pnpm inventory:reconcile` | Exit 0 trên manifest mẫu, 0 nhập. |
| `pnpm audit --prod`, `pnpm security:scan` | Chạy trên lockfile và mã đã stage trước PR. |
| Expo `config --type public` | SDK 58.0.0, scheme `foliomt`. |
| Expo Doctor | Exit 0, 20/20 sau khi sửa schema và đưa phụ thuộc về phiên bản SDK hỗ trợ. |
| `expo export --platform android --platform ios` | Exit 0, xuất được hai Hermes bundle. Kiểm thử cài đặt và signing chờ thiết bị/EAS. |

Playwright lưu 17 ảnh trong `.local-data/qa-screenshots/`. Đã xem desktop Today, Tracker mobile dark và Today tại 320 px. Các ảnh là màn hình fixture Chromium. Hiệu năng, WebKit/thiết bị thật, cloud OAuth, backup/restore và PostgreSQL/Storage trực tuyến vẫn chờ kiểm thử trong môi trường tương ứng.
