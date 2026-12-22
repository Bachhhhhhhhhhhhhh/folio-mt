# Folio MT

Nền tảng ôn thi **Management Trainee (MT)**, **Aptitude Test** và **Business Case** dành cho cá nhân và nhóm học kín (invite-only cohort), vận hành đồng bộ trên **Web / PWA** (`apps/web`) và **Native Mobile iOS/Android** (`apps/mobile`) với cơ sở dữ liệu PostgreSQL áp dụng **Row-Level Security (RLS)** bắt buộc.

> **Tuyên bố độc lập:** Folio MT là công cụ học tập độc lập; không liên kết, không đại diện tuyển dụng và không nộp hồ sơ tự động thay mặt ứng viên tới bất kỳ doanh nghiệp nào.

## Cấu trúc Monorepo

```text
apps/web              Next.js 16 App Router, TypeScript, Tailwind CSS, PWA Service Worker
apps/mobile           Expo 58 / React Native 0.88, Expo Router, SecureStore PKCE Auth
packages/domain       Zod schemas, tìm kiếm tiếng Việt không dấu, khử XSS, SRS, 4-Round engine
packages/design       Semantic color tokens (WCAG 2.2 AA Light/Dark), i18n VI/EN
packages/data         Per-user TanStack Query keys, PostgreSQL RLS engine (Supabase + PGlite), Private Storage
supabase/migrations   Lược đồ PostgreSQL + RLS + RPC chấm bài idempotent + Học liệu nguyên bản
scripts/              CLI kiểm kê chỉ đọc Google Drive, parse 25 tab Tracker, dry-run/reconcile & secret scan
tests/                Kiểm thử Unit, PostgreSQL RLS Integration & Playwright E2E + Axe Accessibility
docs/                 PRODUCT_SPEC, DESIGN_SYSTEM, DATA_MODEL, SOURCE_IMPORT, OPERATIONS, QA, STATUS, ADRs
```

## Khởi chạy nhanh

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example apps/web/.env.local
pnpm test
pnpm dev
```

Mở `http://localhost:3000`. Xem chi tiết cấu hình Google OAuth / Supabase / Vercel / Expo EAS trong [`docs/OPERATIONS.md`](./docs/OPERATIONS.md) và báo cáo trạng thái kiểm chứng tại [`docs/STATUS.md`](./docs/STATUS.md).

Xem [cổng nghiệm thu](./docs/QUALITY_GATE.md) và [runbook phát hành](./docs/RELEASE_RUNBOOK.md) trước khi cấu hình staging hoặc production.
