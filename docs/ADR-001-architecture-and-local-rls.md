# ADR-001: Dual-Mode Real PostgreSQL Architecture (Supabase Cloud + Local PGlite RLS)

- **Trạng thái:** Accepted
- **Ngày:** 2026-12-22

## Bối cảnh
Yêu cầu kỹ thuật đòi hỏi:
1. Cùng một lược đồ CSDL quan hệ PostgreSQL (`supabase/migrations/*.sql`) với Row-Level Security (`ENABLE ROW LEVEL SECURITY`) bắt buộc trên toàn bộ bảng và tách biệt đáp án chấm thi.
2. Kiểm thử tích hợp RLS thực tế (anonymous, User A, User B, thành viên nhóm, thu hồi quyền, admin) chứ không chỉ kiểm tra boolean trên giao diện.
3. Môi trường máy trạm Windows hiện tại không cài đặt Docker Desktop hoặc `supabase` CLI, và chưa được cấp khóa Supabase Cloud project trực tuyến (không tự ý tạo cloud project khi chưa được chủ dự án chỉ định).

## Quyết định
1. Viết toàn bộ schema chuẩn Supabase PostgreSQL trong `supabase/migrations/0001_folio_core.sql` (bao gồm schema `auth` tương thích khi chạy độc lập, roles `anon`, `authenticated`, `service_role`, hàm `auth.uid()`, `auth.jwt()`, và schema tách biệt `private_grading` không cấp quyền `SELECT` cho `anon`/`authenticated`).
2. Ở tầng dữ liệu server (`packages/data`), cung cấp bộ điều phối PostgreSQL thống nhất:
   - **Khi có `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`:** Kết nối trực tiếp tới Supabase Auth (Google OAuth PKCE SSR) và Supabase Postgres/Storage thực.
   - **Khi chạy Local / CI chưa gắn Cloud:** Khởi chạy `@electric-sql/pglite` (bản biên dịch WASM của PostgreSQL chính thống lưu trữ bền vững tại `.local-data/pglite`), thực thi nguyên văn `supabase/migrations/*.sql`, và bọc mọi truy vấn của người dùng trong giao dịch PostgreSQL thực có `SET LOCAL ROLE authenticated` (hoặc `anon`) cùng `set_config('request.jwt.claim.sub', userId, true)`.
3. Nhờ đó, **mọi chính sách RLS của PostgreSQL được thực thi thật ở tầng cơ sở dữ liệu** ngay trên máy local và trong bộ test CI/Playwright mà không cần Docker và không bao giờ suy giảm xuống mock in-memory giả tạo.

## Hệ quả
- Lược đồ SQL tương thích trực tiếp khi đẩy lên Supabase Cloud (`supabase db push`).
- Kiểm thử RLS bắt được lỗi phân quyền SQL thật (ví dụ thiếu `WITH CHECK`, rò rỉ bảng đáp án, leo thang đặc quyền `owner_id`).
- Luồng Dev Auth Fixture được khóa cứng bởi `NODE_ENV !== 'production'` và `FOLIO_ENABLE_DEV_AUTH_FIXTURE === '1'`, hiển thị tách biệt hoàn toàn với nút đăng nhập Google OAuth thật.
