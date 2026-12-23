import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { hashInviteToken } from '@folio/data/server';
import { checkRateLimit, resolveCurrentSession } from '@/lib/server/auth';

const RedeemSchema = z.object({
  action: z.literal('redeem'),
  code: z.string().trim().min(4).max(128),
});

const CreateSchema = z.object({
  action: z.literal('create'),
  customCode: z.string().trim().min(4).max(64).optional().or(z.literal('')),
  intendedEmail: z.string().trim().email().optional().or(z.literal('')),
  maxUses: z.number().int().min(1).max(500).default(20),
  expiresInDays: z.number().int().min(1).max(365).default(30),
});

const RevokeSchema = z.object({
  action: z.literal('revoke'),
  invitationId: z.string().uuid(),
});

export async function GET() {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active' || session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const rows = await engine.asUser(session, async (tx) => {
    const res = await tx.query(
      `SELECT id, code_hint, intended_email, granted_role, single_use, max_uses, used_count, expires_at, revoked_at, created_at
       FROM public.invitations
       ORDER BY created_at DESC LIMIT 50`
    );
    return res.rows;
  });

  return NextResponse.json({ invitations: rows });
}

export async function POST(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  if (!checkRateLimit(`invites:${session.userId}`, 20, 60_000)) {
    return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));

  if (body?.action === 'redeem') {
    const parsed = RedeemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Mã mời không hợp lệ.' }, { status: 400 });
    }
    try {
      await engine.asUser(session, (tx) =>
        tx.query('SELECT public.redeem_invitation($1)', [parsed.data.code])
      );
      return NextResponse.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'INVITE_FAILED';
      const userMessage = msg.includes('EXPIRED')
        ? 'Mã mời đã hết hạn.'
        : msg.includes('REVOKED')
          ? 'Mã mời đã bị thu hồi.'
          : msg.includes('ALREADY_USED')
            ? 'Mã mời một lần này đã được sử dụng.'
            : msg.includes('EMAIL_MISMATCH')
              ? 'Mã mời này được cấp riêng cho địa chỉ email khác.'
              : 'Mã mời không chính xác hoặc không còn hiệu lực.';
      return NextResponse.json({ error: userMessage }, { status: 400 });
    }
  }

  if (session.membershipStatus !== 'active' || session.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  if (body?.action === 'create') {
    const parsed = CreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Mã mời cần dài từ 4 đến 64 ký tự.' },
        { status: 400 }
      );
    }
    const rawCode =
      parsed.data.customCode && parsed.data.customCode.length >= 4
        ? parsed.data.customCode.trim()
        : `FMT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const codeHint = rawCode;
    const singleUse = parsed.data.maxUses === 1;

    try {
      await engine.asUser(session, (tx) =>
        tx.query(
          `INSERT INTO public.invitations (token_hash, code_hint, intended_email, single_use, max_uses, expires_at, created_by)
           VALUES ($1, $2, $3, $4, $5, now() + ($6::text || ' days')::interval, $7)`,
          [
            hashInviteToken(rawCode),
            codeHint,
            parsed.data.intendedEmail ? parsed.data.intendedEmail.toLowerCase() : null,
            singleUse,
            parsed.data.maxUses,
            String(parsed.data.expiresInDays),
            session.userId,
          ]
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('unique') || msg.toLowerCase().includes('duplicate')) {
        return NextResponse.json(
          { error: 'Mã mời này đã tồn tại trong hệ thống. Vui lòng nhập mã khác.' },
          { status: 409 }
        );
      }
      throw err;
    }

    return NextResponse.json({ ok: true, rawCode, codeHint });
  }

  if (body?.action === 'revoke') {
    const parsed = RevokeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'ID lời mời không hợp lệ.' }, { status: 400 });
    }
    await engine.asUser(session, (tx) =>
      tx.query('UPDATE public.invitations SET revoked_at = now() WHERE id = $1', [
        parsed.data.invitationId,
      ])
    );
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'UNSUPPORTED_ACTION' }, { status: 400 });
}
