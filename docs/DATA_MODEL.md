# FOLIO MT — MÔ HÌNH DỮ LIỆU QUAN HỆ & CHÍNH SÁCH RLS (DATA MODEL)

Toàn bộ lược đồ định nghĩa tại [`supabase/migrations/0001_folio_core.sql`](../supabase/migrations/0001_folio_core.sql) và dữ liệu học thuật nguyên bản tại [`supabase/migrations/0002_seed_authored_learning_content.sql`](../supabase/migrations/0002_seed_authored_learning_content.sql).

---

## 1. Phân vùng Schema & Nguyên tắc Bảo mật Tầng CSDL

1. **`public` Schema (Bắt buộc `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` trên 100% bảng):**
   - Mọi chính sách mặc định là **từ chối (`deny by default`)**.
   - Role `anon` không được phép đọc hay ghi bất kỳ bảng nào.
   - Role `authenticated` chỉ đọc được danh mục chung khi `public.is_active_member() = TRUE` (đã kích hoạt mã mời Cohort hợp lệ).
   - Các bảng dữ liệu cá nhân (`user_applications`, `user_goals`, `tasks`, `study_sessions`, `reading_progress`, `highlights`, `quiz_attempts`, `case_attempts`, `star_stories`, `cv_profiles`, `flashcards`, `ai_conversations`) khóa chặt cả `USING` lẫn `WITH CHECK` theo `owner_id = auth.uid()`.
2. **`private_grading` Schema (Cô lập hoàn toàn khỏi Client & Learner):**
   - Chứa `private_grading.question_answer_keys` và `private_grading.case_reference_guides`.
   - Đã `REVOKE ALL` khỏi `PUBLIC`, `anon`, `authenticated`.
   - Chỉ có hàm RPC `public.submit_quiz_attempt` và `public.submit_case_attempt` (`SECURITY DEFINER` với `SET search_path = public, private_grading` cố định) mới được đối chiếu đáp án bên trong giao dịch nộp bài, ghi lại `graded_snapshot` bất biến và đảm bảo tính **idempotent** khi mạng chập chờn hoặc người dùng bấm nộp lặp lại.

---

## 2. Danh mục các bảng chính

| Nhóm | Bảng | Khóa & Ràng buộc chính | Chính sách RLS |
|---|---|---|---|
| **Danh tính & Cohort** | `profiles`, `app_memberships`, `invitations` | `profiles.id = auth.users.id`; `invitations.token_hash` (SHA-256) | Người dùng chỉ xem `profile` và `membership` của mình; không thể tự `UPDATE` nâng quyền; chỉ `admin` quản lý `invitations`. |
| **Theo dõi MT** | `companies`, `programs`, `user_applications` | `programs.program_key` duy nhất; `UNIQUE(owner_id, program_id)` | Thành viên active đọc `companies`/`programs`; `user_applications` cô lập tuyệt đối theo `owner_id`. |
| **Lộ trình & Lịch** | `user_goals`, `tasks`, `study_sessions` | `daily_minutes BETWEEN 15 AND 480`, `round_number 1..4` | Cô lập 100% theo `owner_id = auth.uid()`. |
| **Thư viện & Đọc** | `documents`, `reading_progress`, `highlights`, `notes` | `notes.version` chống xung đột ghi đè; `vn_normalize` tìm tiếng Việt không dấu | `documents` mở theo `approved_member_catalog`, `owner_id` hoặc chia sẻ nhóm còn hạn; `notes` riêng tư hoặc chia sẻ đọc qua `shared_resources`. |
| **Aptitude Test** | `question_sets`, `questions`, `quiz_attempts`, `private_grading.question_answer_keys` | `deadline_at` tính trên server; `graded_snapshot` bất biến | Đề bài đọc bởi thành viên active; lượt thi riêng theo `owner_id`; đáp án ẩn hoàn toàn trước khi nộp. |
| **Case Lab** | `cases`, `case_attempts`, `private_grading.case_reference_guides` | 9 chuyên mục, 4 bước nháp + `self_scores` JSONB | Hướng dẫn giải mẫu chỉ mở vào `revealed_guide` sau khi gọi `submit_case_attempt`. |
| **Phỏng vấn & CV** | `interview_questions`, `star_stories`, `cv_profiles` | Tệp CV lưu tại `personal-docs/[uid]/...`, kiểm tra magic bytes & SHA-256 | `star_stories` và `cv_profiles` tuyệt đối riêng tư theo `owner_id`. |
| **Nhóm học kín** | `groups`, `group_members`, `group_invites`, `shared_resources` | `redeem_group_invite` kiểm tra hạn & số lượt; `revoked_at` cắt quyền ngay | Chỉ thành viên nhóm thấy tài nguyên được chia sẻ; thu hồi (`revoked_at IS NOT NULL`) ngắt quyền đọc tức thì. |
| **Quản trị nguồn** | `import_runs`, `import_items` | Lưu hash định danh & phân loại quyền | Chỉ `public.is_app_admin()` được phép truy cập. |
