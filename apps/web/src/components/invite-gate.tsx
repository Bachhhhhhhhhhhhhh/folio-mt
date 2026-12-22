'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, LogOut } from 'lucide-react';
import { useFolioApp } from './providers';
import { Badge, Button, Panel } from './ui';

export function InviteGateCard({ isDevFixture }: { isDevFixture: boolean }) {
  const router = useRouter();
  const { session, refreshSession, clearUserCacheAndSignOut } = useFolioApp();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'redeem', code }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Mã mời không hợp lệ.');
      } else {
        await refreshSession();
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg py-12">
      <Panel className="p-6">
        <div className="flex items-center justify-between gap-2">
          <Badge tone="primary">Invite-Only Beta</Badge>
          <span className="text-xs text-muted">{session?.email}</span>
        </div>
        <h1 className="mt-3 text-xl font-semibold text-ink">
          Xác nhận mã mời thành viên nhóm Folio MT
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          Tài khoản của bạn đã xác thực danh tính, nhưng dữ liệu học liệu và không gian ôn tập chỉ
          mở cho nhóm thành viên đã được cấp mã mời hợp lệ.
        </p>

        {isDevFixture ? (
          <div className="mt-3 rounded-input border border-border bg-subtle px-3 py-2 text-xs text-muted">
            Môi trường Local Dev Fixture: bạn có thể thử mã mời mẫu{' '}
            <code className="font-mono font-semibold text-ink">FOLIO-BETA-2026</code> để kiểm chứng
            giao dịch kích hoạt RLS.
          </div>
        ) : null}

        <form onSubmit={handleRedeem} className="mt-5 space-y-3">
          <div>
            <label htmlFor="invite-code" className="block text-xs font-medium text-ink">
              Mã mời thành viên
            </label>
            <input
              id="invite-code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Ví dụ: FMT-8A4C19B2"
              className="mt-1 min-h-[44px] w-full rounded-input border border-border bg-surface px-3 text-sm text-ink focus:outline-none"
            />
          </div>
          {error ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button type="submit" disabled={submitting || code.trim().length < 4}>
              <KeyRound className="h-4 w-4" />
              <span>{submitting ? 'Đang kiểm tra...' : 'Kích hoạt quyền truy cập'}</span>
            </Button>
            <Button variant="ghost" onClick={() => clearUserCacheAndSignOut()}>
              <LogOut className="h-4 w-4" />
              <span>Đăng xuất</span>
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
