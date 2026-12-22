# FOLIO MT — HƯỚNG DẪN VẬN HÀNH, TRIỂN KHAI CLOUD & BẢO MẬT (OPERATIONS)

## 1. Chạy và Kiểm thử Cục bộ (Local Development)

Yêu cầu: **Node.js >= 20.11**, **pnpm 10+**, **Python 3.10+** (chỉ dùng thư viện chuẩn khi chạy script parse Tracker). Không bắt buộc cài Docker nhờ engine PostgreSQL WASM `@electric-sql/pglite` thực thi trực tiếp `supabase/migrations/*.sql` với đầy đủ RLS.

```powershell
# 1. Cài đặt dependencies
pnpm install

# 2. Sao chép tệp cấu hình mẫu
Copy-Item .env.example .env.local

# 3. Chạy kiểm tra rò rỉ khóa & ID riêng tư
pnpm security:scan

# 4. Chạy bộ kiểm thử Unit & PostgreSQL Row-Level Security
pnpm test

# 5. Khởi chạy Web / PWA tại http://localhost:3000
pnpm dev

# 6. Khởi chạy ứng dụng gốc Expo Mobile
pnpm dev:mobile
```

---

## 2. Kết nối Supabase Cloud & Google OAuth 2.0 Thật (Staging / Production)

### Bước 2.1 — Khởi tạo Supabase Project (Free Tier)
1. Đăng nhập Supabase Dashboard → Tạo project tại region **Singapore (`ap-southeast-1`)**.
2. Mở SQL Editor hoặc dùng `supabase db push` để chạy lần lượt:
   - `supabase/migrations/0001_folio_core.sql`
   - `supabase/migrations/0002_seed_authored_learning_content.sql`
3. Tạo 2 Private Storage Buckets (tắt cờ *Public bucket*):
   - `personal-docs` (giới hạn 5 MB, chỉ MIME `application/pdf` và `application/vnd.openxmlformats-officedocument.wordprocessingml.document`).
   - `group-approved`.
4. Lấy `Project URL` và `Publishable / Anon Key` điền vào `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

### Bước 2.2 — Cấu hình Google Cloud OAuth Consent & Credentials
1. Trong Google Cloud Console → **OAuth consent screen**:
   - Chọn **External** (trạng thái *Testing*, thêm danh sách Gmail của Trương Thế Bách và nhóm bạn 10–30 người vào **Test users**).
   - Chỉ chọn đúng 3 scopes cơ bản: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`. **Không** xin quyền Google Drive cho luồng đăng nhập người học.
2. Trong **Credentials → Create OAuth client ID (Web application)**:
   - **Authorized JavaScript origins:** `http://localhost:3000` (dev) và domain Vercel staging/prod của bạn.
   - **Authorized redirect URIs:** `https://<PROJECT_REF>.supabase.co/auth/v1/callback`.
3. Dán `Client ID` và `Client Secret` trực tiếp vào **Supabase Dashboard → Authentication → Providers → Google** (tuyệt đối không đặt Google Client Secret vào `.env` của frontend hay `EXPO_PUBLIC_*`).
4. Trong **Supabase → Authentication → URL Configuration**:
   - **Site URL:** `https://<ten-mien-cua-ban>`
   - **Redirect URLs (Allowlist chính xác, không dùng wildcard rộng):**
     - `http://localhost:3000/auth/callback`
     - `https://<ten-mien-cua-ban>/auth/callback`
     - `foliomt://auth/callback` (cho ứng dụng gốc Expo iOS/Android)

### Bước 2.3 — Thiết lập Admin đầu tiên & Tắt Dev Fixture trên Production
- Trên Vercel (hoặc môi trường host):
  - Đặt `NODE_ENV=production`
  - Đặt `FOLIO_ENABLE_DEV_AUTH_FIXTURE=0`
  - Đặt `FOLIO_BOOTSTRAP_ADMIN_EMAILS=<gmail-chinh-chu-cua-bach>` để lần đăng nhập Google xác thực đầu tiên tự động cấp quyền `admin` cho chủ dự án, từ đó tạo mã mời 1 lần tại `/admin/imports` cho các thành viên trong nhóm.

---

## 3. Triển khai Web/PWA (Vercel) & Native App (Expo EAS)

### Web & PWA
- Kết nối private GitHub repo với Vercel (Root Directory: `apps/web` hoặc build command `pnpm build` từ gốc monorepo).
- Cách cài PWA cho nhóm thử nghiệm beta:
  - **iOS (Safari):** Mở URL HTTPS → Nhấn nút **Chia sẻ (Share)** → **Thêm vào Màn hình chính (Add to Home Screen)**.
  - **Android (Chrome):** Mở URL HTTPS → Menu `⋮` → **Cài đặt ứng dụng (Install app)**.

### Native Android APK & iOS Build (Expo EAS)
- Đăng nhập tài khoản Expo của chủ dự án: `npx eas-cli login`.
- Build bản cài nội bộ Android (`.apk` không cần trả phí Google Play):
  ```powershell
  cd apps/mobile
  npx eas-cli build --platform android --profile preview
  ```
- Với iOS thiết bị thật (TestFlight / Ad-hoc): cần tài khoản Apple Developer Program hợp lệ để ký chứng chỉ; trước khi có chứng chỉ Apple Developer, các thành viên iOS có thể dùng ngay kênh PWA Add-to-Home-Screen hoặc chạy trên iOS Simulator (`pnpm --filter @folio/mobile ios` trên macOS).

---

## 4. Sao lưu, Khôi phục & Ước tính Chi phí (Xác minh 22/12/2026)

| Dịch vụ | Gói khuyến nghị cho nhóm 10–30 người | Chi phí ước tính | Giới hạn & Lưu ý sao lưu |
|---|---|---|---|
| **Supabase** | Free Tier | `$0 / tháng` | 500 MB Postgres, 1 GB Storage, 50.000 MAU. Nên chạy script xuất backup SQL định kỳ hàng tuần vì Free Tier không bật Point-in-Time Recovery tự động. |
| **Vercel** | Hobby (Personal Non-Commercial) | `$0 / tháng` | HTTPS tự động, Preview Deployment cho mỗi PR. |
| **Expo EAS** | Free Plan | `$0 / tháng` | 30 lượt build miễn phí/tháng (đủ cho các đợt phát hành APK nội bộ nhóm). |
| **Apple Developer** | Chỉ cần nếu phát hành TestFlight/App Store iOS | `$99 / năm` (Tùy chọn) | Không bắt buộc ở giai đoạn MVP vì iOS dùng được PWA đầy đủ. |
