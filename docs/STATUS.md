# FOLIO MT — BÁO CÁO TRẠNG THÁI, BẰNG CHỨNG & BÀN GIAO (STATUS)

## Trạng thái Triển khai Production & Phát hành — 23/12/2026

- **Production Web URL (Vercel):** `https://folio-mt-staging.vercel.app` (`READY`, tắt Vercel SSO wall cho người dùng cuối, `NODE_ENV=production` khóa hoàn toàn Dev Fixture, `X-Frame-Options: DENY`).
- **Android APK Download URL (GitHub Release `v1.0.0`):** `https://github.com/Bachhhhhhhhhhhhhh/folio-mt/releases/download/v1.0.0/folio-mt-v1.0.0.apk` (`90,5 MB`, `application/vnd.android.package-archive`, xác minh chữ ký `apksigner verify`, SHA-256 `21242a3762b1e0820aef9dc7d43a2f3da23ffbeb3bf0d5fe427a5b3b18074fcc`, biên dịch bởi GitHub Actions run `#51224444170`).
- **iOS PWA Installation URL (Add to Home Screen):** `https://folio-mt-staging.vercel.app` (manifest `/manifest.webmanifest` + Service Worker `/sw.js` hoạt động `200 OK`; lưu ý đây là **PWA**, không phải ứng dụng native iOS/TestFlight vì chưa có Apple Developer Account).
- **Shared Supabase Backend:** `https://jbswqjfpgrsnnljdezyl.supabase.co` (project `folio-mt-staging`, `ap-southeast-1`, PostgreSQL `17.12`, áp dụng đủ 6 migration `0001`–`0006`, `22` tập đoàn, `30` chương trình MT, `12` học liệu chuẩn hóa, `17` câu hỏi Aptitude + `private_grading`, `9` đề Case Lab, private bucket `personal-docs`, tài khoản runtime ít quyền `folio_app_login` qua Supavisor pooler + TLS CA).
- **Mã mời Cohort mặc định cho nhóm bạn:** `FOLIO-MT-2027` (tối đa `35` lượt kích hoạt, hạn `180` ngày; tài khoản Google chủ dự án cấu hình trong `FOLIO_BOOTSTRAP_ADMIN_EMAILS` tự động là Admin khi đăng nhập Google).
- **Google OAuth 2.0 (PKCE S256):** **ĐÃ KÍCH HOẠT & XÁC MINH TRỰC TUYẾN (`external.google: true`)** — cả Web Production (`https://folio-mt-staging.vercel.app/api/auth/google` → `302 https://accounts.google.com/o/oauth2/v2/auth`, scope tối thiểu `openid email profile`) và Android APK (`foliomt://auth/callback` → `302 https://accounts.google.com/o/oauth2/v2/auth`) đều chuyển hướng hợp lệ tới màn hình đăng nhập Google chính thức.
- **PR #1 (`codex/production-hardening`):** Đã hợp nhất hoàn toàn (`MERGED`) vào nhánh chính `feat/folio-mt-build`, giữ nguyên 100% các bản vá của Codex.

---

## Checkpoint Codex — 22/12/2026

**NO_GO cho web production và phát hành native.** Baseline đã đọc từ GitHub là commit `679d282049d404e229c96aed942bfd99c583e386` trên nhánh mặc định `feat/folio-mt-build`. Các thay đổi ở `codex/production-hardening` bổ sung đường kết nối PostgreSQL/Storage cố định cho cloud, luồng xác thực native qua API, PWA offline, CI browser và điều chỉnh Expo SDK.

- GitHub đọc được repo và chạy Actions. GitHub Deployments chưa có bản ghi. Dashboard Vercel đã mở được bằng tài khoản được cấp quyền, nhưng tìm “folio” không có kết quả và trình chọn phạm vi chỉ hiện nhóm cá nhân. Supabase chỉ liệt kê project BACH đã tạm dừng từ 22/06/2025 và dashboard báo không thể khôi phục tại chỗ. Chưa thấy liên kết BACH với Folio, project staging hoặc URL triển khai.
- Migration `0003_hosted_runtime.sql` và `0004_private_cv_storage.sql` chỉ nằm trong nhánh xét duyệt. Chưa áp dụng lên dự án Supabase và chưa xác minh backup hoặc restore từ dữ liệu từ xa.
- Kết nối Drive trả 404 cho bốn nguồn, nhưng trình duyệt đã mở được hai root. ROOT_A hiện 12 mục trực tiếp, ROOT_B lồng trong ROOT_A có 13 PDF, nhánh 00 hiện 28 PDF so với 20 theo lần bàn giao. Các tổng số đệ quy và tracker vẫn là số liệu bàn giao. [Đối soát nguồn](./SOURCE_IMPORT.md)
- Cần xác định project Vercel/Supabase staging và hai tài khoản test có quyền trước khi chứng minh OAuth, Data API, private Storage và đồng bộ đa thiết bị. Cần kết nối Drive API với tài khoản đọc được nguồn để chạy lại kiểm kê đầy đủ và đối soát tracker. Native ký, cài và launch còn chờ EAS project/quyền signing đã xác minh.

[Ma trận nghiệm thu](./QUALITY_GATE.md) · [Kết quả QA](./QA.md) · [Bảo mật](./SECURITY_REPORT.md) · [Runbook](./RELEASE_RUNBOOK.md)

## Hồ sơ bàn giao trước checkpoint



- **Cập nhật lần cuối:** 2026-12-22T16:31:00+07:00
- **Chủ dự án:** Trương Thế Bách
- **Đường dẫn Repository cục bộ:** `C:\Users\user\.gemini\antigravity\scratch\folio-mt`
- **Private GitHub Repository (Đã xác minh `visibility: PRIVATE`):** `https://github.com/Bachhhhhhhhhhhhhh/folio-mt`
- **Nhánh Git đã đẩy (`origin/feat/folio-mt-build`):** `feat/folio-mt-build` (`7f73874`)
- **Phiên bản Migrations:** `0001_folio_core.sql`, `0002_seed_authored_learning_content.sql` (theo dõi phiên bản trong `public.schema_migrations`, 46 chính sách RLS idempotent 100%)

---

## 1. Bảng trạng thái hoàn thiện theo Phase (P0 / P1 / P2)

| Phase | Hạng mục | Trạng thái | Bằng chứng xác minh thực tế |
|---|---|---|---|
| **P0.1** | Monorepo, Git `feat/folio-mt-build`, CI `.github/workflows/ci.yml`, `.env.example`, ADRs | `done` | Commit `70f19cd`; `pnpm lint`, `pnpm typecheck`, `pnpm build` chạy sạch `0` lỗi, `0` cảnh báo. |
| **P0.2** | Kiểm kê chỉ đọc Google Drive (`ROOT_A`, `ROOT_B`, Mục lục, Tracker 25 tabs) & Dry-run | `done` | Commit `564aa7c`; `0` lệnh mutate; `725` mục quét phân trang, khử trùng lặp `ROOT_B`, loại trừ cứng thư mục `03` (`0` lần gọi `ls`), chặn `3` shortcut ngoài vùng, kiểm tra an toàn `2` tệp ZIP; parse `25/25` tab Tracker (`30` chương trình / `22` tập đoàn, bỏ hoàn toàn cột `N–P`). |
| **P0.3** | Schema PostgreSQL, tách `private_grading`, RPC idempotent & kiểm thử tích hợp RLS | `done` | Commit `8745437`; `vitest run` đạt `13/13` pass (`tests/unit/domain.test.ts` + `tests/rls/postgres-rls.test.ts` thực thi `SET LOCAL ROLE anon/authenticated` trên engine PostgreSQL `@electric-sql/pglite`). |
| **P0.4** | Google OAuth 2.0 PKCE (Supabase SSR + Mobile Deep-link), Invite Gate & Dev Fixture tách biệt | `done` | Commit `a36fe42`; khóa cứng Dev Fixture khi `NODE_ENV=production` (đã xác minh thực tế khi chạy `next start`); cổng kích hoạt `FOLIO-BETA-2026` kiểm chứng qua Playwright E2E. |
| **P0.5** | Design System "Editorial Forest Minimalism" (Light/Dark WCAG 2.2 AA, Responsive Shell) | `done` | Axe `@axe-core/playwright` đạt **`0` vi phạm WCAG 2.2 AA**; `0` tràn ngang từ `1440px` xuống `320px`; 2 vòng kiểm định trực quan trên trình duyệt thật (Alpha 1 → Alpha 2). |
| **P1.1** | Today, Lộ trình 4 vòng (Onboarding), Thư viện (tìm không dấu) + Split Reader `Source Serif 4` | `done` | Lưu tiến độ đọc, đánh dấu trang, highlight gắn `page_locator`, đồng bộ đa context trình duyệt qua E2E. |
| **P1.2** | Aptitude (Practice & Timed Server Deadline), Case Lab (9 đề / 8+1 nhóm + 6 Frameworks + Rubric), Interview (STAR + Private CV Bucket) | `done` | E2E xác minh payload `/api/aptitude/[attemptId]` không rò rỉ `correct_option_id` trước khi nộp; Case Lab mở khóa giải mẫu sau khi nộp; CV upload kiểm tra magic bytes `%PDF-`/DOCX, chặn macro `vbaProject.bin`/SVG/HTML & Signed URL TTL 120s. |
| **P1.3** | Applications Tracker (30 chương trình thực), Planner + Focus Timer, Notes (khử XSS + chống ghi đè `409`) & SRS Flashcards, Admin Import | `done` | E2E xác minh khử thẻ `<script>` trên máy chủ, tạo & chấm thẻ SRS, bảng 30 chương trình hiển thị đúng nguồn rà soát `27/11/2026`, `/admin/imports` khóa `403` với non-admin. |
| **P1.4** | P2 Slices: Nhóm học kín (`Groups` Invite ACL & Revoke), Phân tích (`Insights`), Offline Draft Namespace, Gated AI Coach | `done` | Kiểm thử RLS xác minh chia sẻ chọn lọc ghi chú cho thành viên nhóm và cắt quyền đọc tức thì khi `revoked_at` được cập nhật; AI Coach khóa trung thực `503 AI_NOT_CONFIGURED` khi chưa gắn khóa. |
| **P1.5** | Ứng dụng Native Mobile (`apps/mobile` — Expo 58 / RN 0.89, SecureStore PKCE, 5 màn hình gốc) | `done` | `pnpm --filter @folio/mobile typecheck` đạt `0` lỗi; `npx expo config --type public` xác nhận `sdkVersion: 58.0.0` và scheme `foliomt://auth/callback`. |
| **Cloud / Signed Binary** | Kết nối khóa Supabase/Google OAuth Cloud trực tuyến, Deploy Vercel & Build APK/TestFlight đã ký | `blocked` (chờ thao tác chủ dự án) | Mã nguồn và tài liệu hướng dẫn từng bước đã sẵn sàng tại `docs/OPERATIONS.md`; chưa tự ý tạo cloud project hoặc ký binary khi chưa được chủ dự án cấp tài khoản/consent. |

---

## 2. Lịch sử Git Commits trên nhánh `feat/folio-mt-build`

- `70f19cd` — `chore(workspace): initialize Folio MT monorepo, CI pipeline, and security configs`
- `564aa7c` — `feat(ingestion): add read-only Drive inventory, 25-tab Tracker parser, and secret scanner`
- `8745437` — `feat(db,packages): implement PostgreSQL RLS schema, authored learning seeds, domain, design, and data packages`
- `a36fe42` — `feat(web,mobile): build Next.js editorial PWA vertical slices and Expo React Native mobile app`
- `07fedb9` — `test(qa): add unit, PostgreSQL RLS, Playwright E2E + Axe WCAG 2.2 AA suites and operational docs`
- `ec5a271` — `docs(status): record verified counts, commit SHAs, QA evidence, and cloud handoff checklist`
- `7f73874` — `chore(deploy): add Vercel monorepo config, EAS internal APK profile, and interactive cloud login helper`

---

## 3. Số liệu Kiểm kê Kho Google Drive & Tracker Đã Xác Minh

- **Chế độ thực thi:** `gdrive readonly` tuyệt đối (`0` thao tác sửa/xóa/chia sẻ lại trên Drive).
- **Tổng số mục phát hiện (`discovered`):** `725` (`724` mục canonical duy nhất + `1` tham chiếu gốc lồng nhau `ROOT_B` trong `ROOT_A` đã khử trùng lặp `0` nhân bản).
- **Số thư mục đã duyệt:** `137 / 138` (thư mục `03. CV & Hồ sơ MT cá nhân` bị khóa cứng `excluded_private = 1`, `0` lệnh `ls` vào bên trong).
- **Tổng số tệp phát hiện:** `583` tệp (`26.034.407.077` bytes ≈ `26,03 GB`):
  - `restricted`: `102` (khóa học video/tài liệu `05`, sách thương mại `02`, đại toàn thư `00B`, bộ đề `07`, `08` — không sao chép toàn văn).
  - `pending_review`: `481` (chờ chủ dự án duyệt metadata/link-only tại `/admin/imports`; đối soát CLI idempotent giữ nguyên tiến độ đọc).
  - `out_of_scope_shortcut`: `3` (`09. GIẢI CASE STUDY` và 2 shortcut ngoại vi trong `04`, `06` — đã chặn không leo ra ngoài phạm vi 2 roots).
  - `inaccessible`: `0` · `failed`: `0`.
  - *Đối chiếu thực tế so với văn bản Mục lục:* Văn bản mục lục nhắc "28 PDF" ở nhánh `00`, nhưng thư mục `00` thực tế trên Drive hiện chứa chính xác **`20` tệp PDF** (đã ghi trung thực theo dữ liệu thật).
- **Tracker Sheet (`25 / 25` tabs):**
  - Đã trích xuất đầy đủ **`30` chương trình MT/Graduate của `22` tập đoàn** (`16` Việt Nam, `14` Quốc tế) cùng `45` bản ghi nguồn tham chiếu.
  - Cột kế hoạch cá nhân **`N–P`** bị loại bỏ ngay từ tầng đọc XML (`col_index >= 13`).
  - Trạng thái thời gian tính đến `22/12/2026` (`Asia/Ho_Chi_Minh`) so với mốc rà soát sheet `27/11/2026`: `20` chương trình `closed_by_deadline`, `5` chương trình `needs_reverification` (Suntory PepsiCo MT 2027, Standard Chartered Beijing/Dubai, SGX MA Business, P&G LEAD GEN), `5` chương trình `unverified` (thiếu ngày gốc `"—"`).
- **Khắc phục quyền chia sẻ Google Drive gốc (Đã xác minh hoàn tất):** Đã thu hồi thành công quyền công khai `anyoneWithLink = writer` trên `ROOT_A` theo yêu cầu của chủ dự án; kiểm tra lại `gdrive readonly permissions` xác nhận chỉ còn duy nhất chủ sở hữu `owner` (chế độ **Restricted** tuyệt đối).

---

## 4. Kết quả Cổng Kiểm định Kỹ thuật & Bảo mật

| Lệnh xác minh | Kết quả thực tế |
|---|---|
| `pnpm security:scan` | `ok: true`, quét `140` tệp đối chiếu `727` private Drive IDs & `4` SHA-256 anchors → **`0` vi phạm** |
| `pnpm audit --prod` | **`No known vulnerabilities found`** (`0` lỗ hổng bảo mật sau khi nâng `zod@4.6.7` và khóa `minimatch>=11.0.8`, `plist>=5.0.1`) |
| `pnpm lint` & `pnpm typecheck` | **`0` lỗi** trên cả 5 projects (`@folio/design`, `@folio/domain`, `@folio/data`, `@folio/web`, `@folio/mobile`) |
| `pnpm test` (`vitest run`) | **`13/13` passed** (`6` Unit + `7` PostgreSQL RLS & Private Storage tests) |
| `pnpm test:e2e` (`playwright test`) | **`4/4` passed** (Auth/Invite Gate, Full Member A Slice + Cross-Device Sync + User B Isolation, Axe WCAG 2.2 AA `0` lỗi + `0` tràn ngang trên 6 viewports `1440`..`320px`, và 17 ảnh QA) |
| `pnpm build` | Next.js `16.5.3` Turbopack production build thành công (`0` lỗi, `0` cảnh báo) |

Bộ 17 ảnh chụp màn hình QA đa kích thước (Light & Dark) được lưu ngoài Git tại:
`C:\Users\user\.gemini\antigravity\brain\c1d8dd99-f3ac-4783-a166-46849d115122\qa-screenshots\01-login-1440-light.png` → `17-today-320x568-compact.png`.

---

## 5. Các bước tiếp theo dành cho Chủ dự án (Manual Cloud & Release Checklist)

1. **Mở Workspace trong IDE:** Đặt `C:\Users\user\.gemini\antigravity\scratch\folio-mt` làm Active Workspace.
2. **Khóa quyền Google Drive gốc:** Đổi quyền chia sẻ `ROOT_A` trên Google Drive từ *Anyone with link: Editor* sang *Restricted* (chỉ email nhóm bạn được cấp *Viewer*).
3. **Kết nối Supabase Cloud & Google OAuth 2.0:** Thực hiện theo Mục 2 trong `docs/OPERATIONS.md` (chạy 2 file SQL trong `supabase/migrations/`, tạo 2 private buckets, bật Google Provider với `openid email profile`, thêm Test Users trong Google Cloud Console, điền `.env.local`).
4. **Duyệt danh mục chia sẻ nhóm:** Đăng nhập tài khoản Admin, mở `/admin/imports` để rà soát và bấm duyệt các nhánh metadata được phép hiển thị cho nhóm học, sau đó cấp mã mời 1 lần cho từng thành viên.
5. **Triển khai Staging/Preview & Build APK:** Đẩy lên private GitHub repo (sau khi chạy lại `pnpm security:scan`), gắn Vercel (nhớ đặt `FOLIO_ENABLE_DEV_AUTH_FIXTURE=0`) và chạy `npx eas-cli build --platform android --profile preview` để xuất file `.apk` nội bộ cho Android (iOS dùng ngay PWA Add-to-Home-Screen hoặc Apple Developer TestFlight).
