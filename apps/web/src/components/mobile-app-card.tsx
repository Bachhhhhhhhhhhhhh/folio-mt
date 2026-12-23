'use client';

import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { Badge, Panel } from '@/components/ui';

export const ANDROID_APK_URL =
  'https://github.com/Bachhhhhhhhhhhhhh/folio-mt/releases/download/v1.0.0/folio-mt-v1.0.0.apk';

export function MobileAppInstallCard() {
  const [showIosGuide, setShowIosGuide] = useState(false);

  return (
    <Panel className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-primary" />
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
            Ứng dụng trên Điện thoại
          </h3>
        </div>
        <Badge tone="primary">Android APK &amp; iOS PWA</Badge>
      </div>

      <p className="text-xs leading-relaxed text-muted">
        Đồng bộ trực tiếp cùng tài khoản Google &amp; cơ sở dữ liệu Supabase với bản Web.
      </p>

      <div className="flex flex-wrap gap-2">
        <a
          href={ANDROID_APK_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-input bg-primary px-3 text-xs font-medium text-primary-fg transition-colors hover:bg-primary-hover"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Tải App Android (.apk)</span>
        </a>
        <button
          type="button"
          onClick={() => setShowIosGuide((v) => !v)}
          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-input border border-border bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-subtle"
        >
          <Smartphone className="h-3.5 w-3.5 text-primary" />
          <span>Cài trên iPhone (PWA)</span>
        </button>
      </div>

      {showIosGuide ? (
        <ol className="space-y-1 rounded-input border border-border bg-subtle p-3 text-[11px] leading-relaxed text-muted">
          <li>
            <strong className="text-ink">Bước 1:</strong> Mở{' '}
            <code className="font-mono text-ink">folio-mt-staging.vercel.app</code> bằng trình duyệt{' '}
            <strong className="text-ink">Safari</strong> trên iPhone.
          </li>
          <li>
            <strong className="text-ink">Bước 2:</strong> Chạm biểu tượng{' '}
            <strong className="text-ink">Chia sẻ (Share)</strong> ở thanh dưới cùng.
          </li>
          <li>
            <strong className="text-ink">Bước 3:</strong> Chọn{' '}
            <strong className="text-ink">Thêm vào MH chính (Add to Home Screen)</strong> →{' '}
            <strong className="text-ink">Thêm</strong>. Ứng dụng sẽ mở toàn màn hình như app cài đặt.
          </li>
        </ol>
      ) : null}
    </Panel>
  );
}
