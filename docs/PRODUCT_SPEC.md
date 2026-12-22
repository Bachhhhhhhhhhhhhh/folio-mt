# FOLIO MT — PRODUCT & ENGINEERING SPECIFICATION

- **Chủ dự án:** Trương Thế Bách
- **Phiên bản tài liệu:** 1.0.0 (2026-12-22)
- **Định hướng sản phẩm:** Nền tảng học thuật & quản trị hành trình ứng tuyển Management Trainee (MT), Business Case và tuyển dụng tập đoàn lớn (Big Corps) cho nhóm 10–30 thành viên được mời (invite-only beta).
- **Nền tảng mục tiêu:** Web responsive + PWA + Native Mobile (Expo / React Native cho iOS & Android), dùng chung một hệ quản trị dữ liệu PostgreSQL có Row-Level Security (RLS) và Google OAuth 2.0.

---

## 1. Mục tiêu sản phẩm & Nguyên tắc cốt lõi

1. **Sản phẩm thật, dữ liệu thật, cô lập theo từng cá nhân (`owner_id = auth.uid()`):**
   - Không làm landing page quảng cáo, không dùng điểm streak giả, không tạo biểu đồ/percentile ảo khi chưa có dữ liệu thực của người dùng.
   - Mọi ghi chú, bản nháp case, STAR story, lịch sử làm bài aptitude, checklist CV và trạng thái nộp đơn đều mặc định **riêng tư (`private`)**.
2. **Ngôn ngữ tự nhiên cho ứng viên MT Việt Nam:**
   - Giao diện tiếng Việt chuẩn xác, giữ nguyên thuật ngữ tuyển dụng chuyên ngành bằng tiếng Anh (`Management Trainee`, `Online Assessment`, `Numerical Reasoning`, `SJT`, `Assessment Centre`, `Issue Tree`, `MECE`, `STAR`).
   - Hỗ trợ song ngữ `vi` / `en` qua hệ thống i18n có fallback an toàn.
3. **Tôn trọng bản quyền & an toàn nguồn tài liệu:**
   - Kho Google Drive của chủ dự án được kiểm kê **chỉ đọc (`readonly`)**.
   - **Tuyệt đối loại trừ** thư mục `03. CV & Hồ sơ MT cá nhân` khỏi quy trình quét, lập chỉ mục và seed.
   - Các học liệu khóa học/sách thương mại/bộ đề bên thứ ba mặc định ở trạng thái `restricted` hoặc `link_only_drive_acl` (chỉ mở qua liên kết giữ nguyên quyền gốc của Google Drive cho thành viên được phép), không sao chép toàn văn lên bucket công khai.
   - Câu hỏi luyện tập Aptitude và Case Rubric trong hệ thống là **nội dung tự soạn (`authored_original`)** dựa trên khung kỹ năng, có gắn nhãn rõ ràng.
   - Dữ liệu Tracker 22 tập đoàn giữ nguyên `original_date_text`, `source_reviewed_at` (`2026-11-27`), `timezone` (`Asia/Ho_Chi_Minh`) và `verification_status`; không hiển thị trạng thái cũ như dữ liệu thời gian thực chưa kiểm chứng; loại bỏ hoàn toàn các cột kế hoạch cá nhân `N–P`.

---

## 2. Kiến trúc thông tin (Information Architecture)

| Phân hệ | Route Web | Mobile Tab / Screen | Chức năng cốt lõi (Vertical Slice) |
|---|---|---|---|
| **Hôm nay (Today)** | `/today` | `Today` | Lời chào ngắn, 1 CTA chính "Tiếp tục ôn" từ tiến độ thật, stepper 4 vòng ứng tuyển, kế hoạch hôm nay, thời lượng thực học & hạn nộp sắp tới. |
| **Lộ trình (Roadmap)** | `/roadmap` | `Learn → Roadmap` | Onboarding chọn chương trình mục tiêu, ngày mục tiêu, số phút/ngày; lộ trình 4 vòng linh hoạt (ghi chú biến thể theo hãng), task/skill/milestone tính từ dữ liệu hoàn thành thực. |
| **Thư viện (Library & Reader)** | `/library`, `/library/[id]` | `Learn → Library` | Tìm kiếm tiếng Việt có dấu & không dấu, lọc theo vòng/chuyên mục/công ty/quyền; split reader desktop & full-screen reader mobile; lưu trang đang đọc, bookmark, highlight có `page_locator`, ghi chú riêng; mở link Drive giữ quyền gốc cho tài liệu `link_only`. |
| **Luyện Test (Aptitude)** | `/aptitude`, `/aptitude/[attemptId]` | `Practice → Aptitude` | Numerical, Verbal (`True / False / Cannot Say`), Logical, SJT; chế độ Practice & Timed Mock (server deadline, navigator, mark for review, idempotent submit, ẩn answer key trước khi nộp). |
| **Case Lab** | `/cases`, `/cases/[id]` | `Practice → Case Lab` | 8 chuyên mục Case Mastery + thư viện Framework nguyên bản (3C, 4P, Profitability, Market Entry, Growth, Operations); trình soạn 4 bước có autosave (Brief & Issue Tree MECE → Sizing/Assumptions → Numerical Analysis → Recommendation & Risks) + tự chấm theo 5 tiêu chí Rubric minh bạch. |
| **Phỏng vấn & AC (Interview)** | `/interview` | `Practice → Interview` | Ngân hàng STAR Story cá nhân, CV Checklist riêng tư (kèm vùng tải tệp CV cá nhân cô lập theo UID), câu hỏi theo competency, bản nháp trả lời có bấm giờ & hướng dẫn Assessment Centre (GD, Role-play, In-tray, Case pitch). |
| **Theo dõi MT (Applications)** | `/applications` | `Tracker` | Danh mục chương trình MT từ Tracker đã kiểm duyệt (22 tập đoàn VN & khu vực), lọc theo thị trường/ngành/trạng thái xác minh, ghim và theo dõi tiến độ ứng tuyển cá nhân (`Quan tâm` → `Offer/Rejected`), ghi chú & hạn nộp cá nhân. |
| **Kế hoạch (Planner)** | `/planner` | `Today → Planner` | Lịch tuần/agenda, timebox, danh sách việc cần làm, đồng hồ tập trung (Focus Timer) lưu `study_sessions` thực. |
| **Ghi chú & Flashcards** | `/notes` | `Learn → Notes & SRS` | Soạn thảo Markdown đã khử XSS, autosave kèm kiểm soát phiên bản (`version` / conflict dialog), thẻ ghi nhớ SRS minh bạch (`Again / Hard / Good / Easy`, `due_at`). |
| **Phân tích (Insights)** | `/insights` | `More → Insights` | Thống kê từ dữ liệu thực: độ hoàn thành 4 vòng, độ chính xác theo nhóm kỹ năng, thời gian thực học, empty state trung thực khi chưa đủ dữ liệu. |
| **Nhóm học (Groups)** | `/groups` | `More → Groups` | Nhóm kín invite-only (`owner/admin/member`), mã mời dùng một lần hoặc có hạn & thu hồi (`revoke`), chia sẻ chọn lọc tài nguyên đã duyệt mà không lộ ghi chú/điểm/CV riêng. |
| **Quản trị nguồn (Admin Import)** | `/admin/imports` | Web Admin | Chỉ dành cho `admin`: xem manifest dry-run, phân loại quyền, duyệt (`approve`) tài liệu vào catalog nhóm, đối soát (`reconcile`) không làm mất tiến độ đọc. |
| **Cài đặt & AI Coach** | `/settings` | `More → Settings` | Hồ sơ, múi giờ, ngôn ngữ VI/EN, giao diện Sáng/Tối/Hệ thống, xuất dữ liệu JSON cá nhân, xóa dữ liệu có xác nhận; AI Coach server-proxy chỉ bật khi cấu hình khóa hợp lệ & người dùng opt-in. |

---

## 3. Checklist Scope & Phân kỳ (P0 / P1 / P2)

### P0 — Nền tảng bắt buộc (Foundation)
- [x] Khởi tạo monorepo TypeScript strict (`apps/web`, `apps/mobile`, `packages/domain`, `packages/design`, `packages/data`, `supabase/migrations`, `scripts`, `tests`, `docs`).
- [ ] Kiểm kê chỉ đọc (`gdrive readonly`) 4 điểm neo Google Drive, khử trùng lặp `ROOT_B` trong `ROOT_A`, loại trừ tuyệt đối thư mục `03`, xuất báo cáo dry-run và parse 25 tab Tracker (bỏ cột `N–P`).
- [ ] Schema PostgreSQL đầy đủ kèm RLS (`ENABLE ROW LEVEL SECURITY` trên toàn bộ bảng), tách bảng đáp án `private_grading`, kiểm thử tích hợp RLS trực tiếp trên engine PostgreSQL thực (PGlite / Supabase).
- [ ] Luồng xác thực Google OAuth 2.0 PKCE chuẩn Supabase + cổng kiểm tra thành viên invite-only + Dev Auth Fixture tách biệt rõ ràng (chỉ chạy ngoài môi trường production).
- [ ] Hệ thống thiết kế **Editorial Forest Minimalism** (WCAG 2.2 AA Light/Dark, không gradient tím/glassmorphism, điều hướng responsive desktop sidebar + mobile bottom bar).
- [ ] Vertical slice cốt lõi: Login → Onboarding → Today → CRUD dữ liệu riêng tư → Đồng bộ đa phiên/thiết bị → Import Tracker có kiểm duyệt.

### P1 — Phiên bản Beta hoàn chỉnh (Core Beta)
- [ ] Roadmap 4 vòng có chỉnh sửa mục tiêu & tính toán tiến độ thực.
- [ ] Library & Split/Mobile Reader có tìm kiếm tiếng Việt không dấu, bookmark, highlight theo trang, ghi chú riêng.
- [ ] Aptitude Practice & Timed Mock với server deadline, question navigator, nộp bài idempotent, ẩn đáp án trước khi nộp.
- [ ] Case Lab 8 chuyên mục + Framework Library + trình soạn 4 bước autosave + chấm điểm Rubric 5 tiêu chí.
- [ ] Interview Hub: STAR Stories CRUD + Private CV Checklist & upload vùng riêng + Competency Question Bank + hướng dẫn Assessment Centre.
- [ ] Applications Tracker (22 hãng từ nguồn thực) + Planner & Focus Timer + Markdown Notes (conflict-safe) & SRS Flashcards.
- [ ] Ứng dụng gốc Expo React Native (`apps/mobile`) dùng chung domain/tokens/API cho Today, Learn, Practice, Tracker, Settings.
- [ ] PWA manifest, icons nguyên bản, service worker chỉ cache tài nguyên tĩnh an toàn (không cache auth/notes/CV).
- [ ] Trang Admin Import Review (`/admin/imports`) + CLI reconcile.

### P2 — Mở rộng nâng cao (Enhancements)
- [ ] Nhóm học kín (`Groups`) với mã mời có hạn/thu hồi và chia sẻ tài nguyên có kiểm soát ACL.
- [ ] Phân tích học tập (`Insights`) từ dữ liệu thực của người dùng.
- [ ] Bản nháp ngoại tuyến có phân vùng theo `userId` và xóa sạch khi đăng xuất.
- [ ] AI Coach server-side proxy (tự động ẩn/khóa trung thực kèm giải thích khi chưa cấu hình `AI_API_KEY`).
