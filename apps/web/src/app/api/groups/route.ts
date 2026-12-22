import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { GroupCreateSchema, GroupShareSchema, sanitizeMarkdown } from '@folio/domain';
import { hashInviteToken } from '@folio/data/server';
import { checkRateLimit, resolveCurrentSession } from '@/lib/server/auth';

export async function GET() {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const data = await engine.asUser(session, async (tx) => {
    const [groupsRes, sharesRes, ownNotesRes] = await Promise.all([
      tx.query(
        `SELECT g.id, g.name, g.description, g.owner_id,
                (g.owner_id = auth.uid()) AS is_owner,
                (SELECT count(*)::int FROM public.group_members gm WHERE gm.group_id = g.id) AS member_count
         FROM public.groups g
         ORDER BY g.created_at DESC`
      ),
      tx.query(
        `SELECT sr.id, sr.group_id, sr.resource_type, sr.resource_id, sr.shared_by,
                sr.expires_at::text, sr.revoked_at::text, sr.created_at::text,
                COALESCE(n.title, d.title, 'Tài nguyên đã chia sẻ') AS resource_title,
                (sr.shared_by = auth.uid()) AS can_revoke
         FROM public.shared_resources sr
         LEFT JOIN public.notes n ON sr.resource_type = 'note' AND n.id = sr.resource_id
         LEFT JOIN public.documents d ON sr.resource_type = 'document' AND d.id = sr.resource_id
         WHERE sr.revoked_at IS NULL
         ORDER BY sr.created_at DESC`
      ),
      tx.query(
        `SELECT id, title FROM public.notes WHERE owner_id = auth.uid() ORDER BY updated_at DESC LIMIT 30`
      ),
    ]);

    return {
      groups: groupsRes.rows,
      sharedResources: sharesRes.rows,
      shareableNotes: ownNotesRes.rows,
    };
  });

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  if (!checkRateLimit(`groups:${session.userId}`, 25, 60_000)) {
    return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));

  if (body?.action === 'create_group') {
    const parsed = GroupCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Tên nhóm cần ít nhất 2 ký tự.' }, { status: 400 });
    }
    const group = await engine.asUser(session, async (tx) => {
      const g = await tx.query<{ id: string }>(
        `INSERT INTO public.groups (name, description, owner_id)
         VALUES ($1, $2, $3) RETURNING *`,
        [
          sanitizeMarkdown(parsed.data.name),
          sanitizeMarkdown(parsed.data.description),
          session.userId,
        ]
      );
      await tx.query(
        `INSERT INTO public.group_members (group_id, user_id, role)
         VALUES ($1, $2, 'owner')`,
        [g.rows[0]!.id, session.userId]
      );
      return g.rows[0];
    });
    return NextResponse.json({ ok: true, group });
  }

  if (body?.action === 'create_invite' && typeof body?.groupId === 'string') {
    const rawCode = `GRP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const maxUses = Math.min(20, Math.max(1, Number(body?.maxUses ?? 5)));
    await engine.asUser(session, (tx) =>
      tx.query(
        `INSERT INTO public.group_invites (group_id, token_hash, code_hint, single_use, max_uses, expires_at, created_by)
         VALUES ($1, $2, $3, $4, $5, now() + interval '7 days', $6)`,
        [
          body.groupId,
          hashInviteToken(rawCode),
          rawCode.slice(-4),
          maxUses === 1,
          maxUses,
          session.userId,
        ]
      )
    );
    return NextResponse.json({ ok: true, inviteCode: rawCode });
  }

  if (body?.action === 'join_group' && typeof body?.inviteCode === 'string') {
    try {
      const joined = await engine.asUser(session, (tx) =>
        tx.query<{ redeem_group_invite: string }>('SELECT public.redeem_group_invite($1)', [
          body.inviteCode,
        ])
      );
      return NextResponse.json({ ok: true, groupId: joined.rows[0]?.redeem_group_invite });
    } catch {
      return NextResponse.json(
        { error: 'Mã mời nhóm không hợp lệ, đã hết hạn hoặc bị thu hồi.' },
        { status: 400 }
      );
    }
  }

  if (body?.action === 'share_resource') {
    const parsed = GroupShareSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Thông tin chia sẻ tài nguyên chưa hợp lệ.' }, { status: 400 });
    }
    await engine.asUser(session, (tx) =>
      tx.query(
        `INSERT INTO public.shared_resources (group_id, shared_by, resource_type, resource_id, expires_at)
         VALUES (
           $1, $2, $3, $4,
           CASE WHEN $5::int IS NOT NULL THEN now() + ($5::text || ' days')::interval ELSE NULL END
         )
         ON CONFLICT (group_id, resource_type, resource_id) DO UPDATE SET
           revoked_at = NULL,
           shared_by = EXCLUDED.shared_by,
           expires_at = EXCLUDED.expires_at`,
        [
          parsed.data.groupId,
          session.userId,
          parsed.data.resourceType,
          parsed.data.resourceId,
          parsed.data.expiresInDays ?? null,
        ]
      )
    );
    return NextResponse.json({ ok: true });
  }

  if (body?.action === 'revoke_share' && typeof body?.shareId === 'string') {
    await engine.asUser(session, (tx) =>
      tx.query('UPDATE public.shared_resources SET revoked_at = now() WHERE id = $1', [
        body.shareId,
      ])
    );
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'UNSUPPORTED_ACTION' }, { status: 400 });
}
