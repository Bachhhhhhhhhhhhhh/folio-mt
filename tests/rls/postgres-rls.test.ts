import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresRlsEngine,
  createSignedStorageToken,
  deletePrivatePersonalDoc,
  hashInviteToken,
  readPrivatePersonalDoc,
  storePrivatePersonalDoc,
  verifySignedStorageToken,
} from '@folio/data/server';

const ADMIN_USER = {
  userId: '00000000-0000-4000-a000-000000000001',
  email: 'admin.owner@folio.test',
};
const USER_A = {
  userId: '00000000-0000-4000-a000-00000000000a',
  email: 'candidate.a@folio.test',
};
const USER_B = {
  userId: '00000000-0000-4000-a000-00000000000b',
  email: 'candidate.b@folio.test',
};
const PENDING_USER = {
  userId: '00000000-0000-4000-a000-00000000000c',
  email: 'uninvited.c@folio.test',
};

describe('PostgreSQL Row-Level Security (RLS), Grading Isolation, Invites & Private Storage', () => {
  let engine: PostgresRlsEngine;
  let tempStorageDir: string;

  beforeAll(async () => {
    engine = new PostgresRlsEngine({ dataDir: 'memory://' });
    await engine.init();
    tempStorageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-mt-storage-test-'));

    await engine.provisionVerifiedUser({
      ...ADMIN_USER,
      displayName: 'Bách Admin',
      grantInitialMembership: { role: 'admin', status: 'active' },
    });
    await engine.provisionVerifiedUser({
      ...USER_A,
      displayName: 'Ứng viên A',
      grantInitialMembership: { role: 'member', status: 'active' },
    });
    await engine.provisionVerifiedUser({
      ...USER_B,
      displayName: 'Ứng viên B',
      grantInitialMembership: { role: 'member', status: 'active' },
    });
    await engine.provisionVerifiedUser({
      ...PENDING_USER,
      displayName: 'Người dùng Chưa có Invite',
      grantInitialMembership: { role: 'member', status: 'pending' },
    });
  });

  afterAll(async () => {
    if (engine) await engine.close();
    if (tempStorageDir) fs.rmSync(tempStorageDir, { recursive: true, force: true });
  });

  it('limits hosted provisioning to verified identities and preserves existing membership', async () => {
    const unknown = '00000000-0000-4000-a000-00000000000d';
    const provision = 'SELECT folio_internal.provision_verified_user($1, $2, $3, $4)';
    await expect(
      engine.asUser(USER_A, (tx) => tx.query(provision, [USER_A.userId, USER_A.email, null, true]))
    ).rejects.toThrow();
    await expect(
      engine.asServiceRole(async (tx) => {
        await tx.query('SET LOCAL ROLE folio_runtime');
        await tx.query(provision, [unknown, 'unknown@folio.test', null, false]);
      })
    ).rejects.toThrow('VERIFIED_AUTH_USER_REQUIRED');

    await engine.asServiceRole(async (tx) => {
      await tx.query(
        'INSERT INTO auth.users (id, email, email_confirmed_at) VALUES ($1, $2, now())',
        [unknown, 'verified@folio.test']
      );
      await tx.query('SET LOCAL ROLE folio_runtime');
      await tx.query(provision, [unknown, 'verified@folio.test', 'Verified fixture', false]);
      await tx.query(provision, [unknown, 'verified@folio.test', 'Different name', true]);
    });
    const membership = await engine.asUser({ userId: unknown, email: 'verified@folio.test' }, (tx) =>
      tx.query('SELECT role, status FROM public.app_memberships WHERE user_id = auth.uid()')
    );
    expect(membership.rows).toEqual([{ role: 'member', status: 'pending' }]);
  });

  it('denies anonymous (anon) access to private tables, catalog tables, and answer keys', async () => {
    await expect(
      engine.asAnon((tx) => tx.query('SELECT * FROM public.notes'))
    ).rejects.toThrow();

    await expect(
      engine.asAnon((tx) => tx.query('SELECT * FROM public.programs'))
    ).rejects.toThrow();

    await expect(
      engine.asAnon((tx) => tx.query('SELECT * FROM private_grading.question_answer_keys'))
    ).rejects.toThrow();
  });

  it('blocks authenticated non-members (pending status) until redeeming a valid single-use invite, and blocks replay/expiry/elevation', async () => {
    // Pending user cannot read catalog or insert private notes
    const pendingPrograms = await engine.asUser(PENDING_USER, (tx) =>
      tx.query('SELECT id FROM public.programs')
    );
    expect(pendingPrograms.rows).toHaveLength(0);

    await expect(
      engine.asUser(PENDING_USER, (tx) =>
        tx.query('INSERT INTO public.notes (owner_id, title, content_md) VALUES ($1, $2, $3)', [
          PENDING_USER.userId,
          'Trái phép',
          'Không có membership',
        ])
      )
    ).rejects.toThrow();

    // Pending user cannot self-elevate membership role/status
    await expect(
      engine.asUser(PENDING_USER, (tx) =>
        tx.query("UPDATE public.app_memberships SET status = 'active', role = 'admin' WHERE user_id = $1", [
          PENDING_USER.userId,
        ])
      )
    ).rejects.toThrow();

    // Admin creates 1 expired invite and 1 valid single-use invite
    const expiredToken = 'INV-EXPIRED-2025';
    const validToken = 'INV-COHORT-2026-ONCE';

    await engine.asUser(ADMIN_USER, async (tx) => {
      await tx.query(
        `INSERT INTO public.invitations (token_hash, code_hint, intended_email, single_use, max_uses, expires_at, created_by)
         VALUES ($1, 'EXP1', $2, TRUE, 1, now() - interval '1 hour', $3)`,
        [hashInviteToken(expiredToken), PENDING_USER.email, ADMIN_USER.userId]
      );
      await tx.query(
        `INSERT INTO public.invitations (token_hash, code_hint, intended_email, single_use, max_uses, expires_at, created_by)
         VALUES ($1, 'VAL1', $2, TRUE, 1, now() + interval '2 days', $3)`,
        [hashInviteToken(validToken), PENDING_USER.email, ADMIN_USER.userId]
      );
    });

    // Expired invite rejected
    await expect(
      engine.asUser(PENDING_USER, (tx) =>
        tx.query('SELECT public.redeem_invitation($1)', [expiredToken])
      )
    ).rejects.toThrow(/INVITE_EXPIRED/);

    // Wrong user email trying to redeem PENDING_USER's targeted invite -> rejected
    await expect(
      engine.asUser(USER_B, (tx) => tx.query('SELECT public.redeem_invitation($1)', [validToken]))
    ).rejects.toThrow(/INVITE_EMAIL_MISMATCH/);

    // Valid redemption activates PENDING_USER
    const redeemRes = await engine.asUser(PENDING_USER, (tx) =>
      tx.query<{ redeem_invitation: boolean }>('SELECT public.redeem_invitation($1)', [validToken])
    );
    expect(redeemRes.rows[0]?.redeem_invitation).toBe(true);

    // Replay of single-use invite fails immediately
    await expect(
      engine.asUser(PENDING_USER, (tx) =>
        tx.query('SELECT public.redeem_invitation($1)', [validToken])
      )
    ).rejects.toThrow(/INVITE_ALREADY_USED/);

    // Now activated user CAN read catalog
    const activePrograms = await engine.asUser(PENDING_USER, (tx) =>
      tx.query('SELECT id FROM public.programs')
    );
    expect(activePrograms.rows.length).toBeGreaterThanOrEqual(1);
  });

  it('strictly isolates User A private data (notes, STAR stories, applications, CV profile, flashcards) from User B and blocks owner spoofing', async () => {
    const programId = await engine.asUser(USER_A, async (tx) => {
      const p = await tx.query<{ id: string }>('SELECT id FROM public.programs LIMIT 1');
      return p.rows[0]!.id;
    });

    // User A creates private records across core tables
    const createdIds = await engine.asUser(USER_A, async (tx) => {
      const note = await tx.query<{ id: string }>(
        `INSERT INTO public.notes (owner_id, title, content_md)
         VALUES ($1, 'Chiến lược UFLP riêng của A', 'Ghi chú mật') RETURNING id`,
        [USER_A.userId]
      );
      const story = await tx.query<{ id: string }>(
        `INSERT INTO public.star_stories (owner_id, title, situation_md, action_md, result_md)
         VALUES ($1, 'Dự án tối ưu tồn kho của A', 'S', 'A', 'Giảm 18% đứt hàng') RETURNING id`,
        [USER_A.userId]
      );
      const app = await tx.query<{ id: string }>(
        `INSERT INTO public.user_applications (owner_id, program_id, status, private_note)
         VALUES ($1, $2, 'preparing', 'Mục tiêu số 1 của A') RETURNING id`,
        [USER_A.userId, programId]
      );
      await tx.query(
        `INSERT INTO public.cv_profiles (owner_id, target_function, private_notes)
         VALUES ($1, 'Supply Chain', 'Link CV riêng của A')`,
        [USER_A.userId]
      );
      return {
        noteId: note.rows[0]!.id,
        storyId: story.rows[0]!.id,
        appId: app.rows[0]!.id,
      };
    });

    // User A cannot spoof owner_id = USER_B on INSERT or UPDATE
    await expect(
      engine.asUser(USER_A, (tx) =>
        tx.query('INSERT INTO public.notes (owner_id, title, content_md) VALUES ($1, $2, $3)', [
          USER_B.userId,
          'Giả mạo B',
          'Spoof',
        ])
      )
    ).rejects.toThrow();

    await expect(
      engine.asUser(USER_A, (tx) =>
        tx.query('UPDATE public.notes SET owner_id = $1 WHERE id = $2', [
          USER_B.userId,
          createdIds.noteId,
        ])
      )
    ).rejects.toThrow();

    // User B queries all private tables -> sees ZERO rows belonging to User A
    await engine.asUser(USER_B, async (tx) => {
      const notes = await tx.query('SELECT * FROM public.notes WHERE id = $1', [createdIds.noteId]);
      const stories = await tx.query('SELECT * FROM public.star_stories WHERE id = $1', [
        createdIds.storyId,
      ]);
      const apps = await tx.query('SELECT * FROM public.user_applications WHERE id = $1', [
        createdIds.appId,
      ]);
      const cvs = await tx.query('SELECT * FROM public.cv_profiles WHERE owner_id = $1', [
        USER_A.userId,
      ]);

      expect(notes.rows).toHaveLength(0);
      expect(stories.rows).toHaveLength(0);
      expect(apps.rows).toHaveLength(0);
      expect(cvs.rows).toHaveLength(0);

      // User B tries UPDATE / DELETE on User A's note -> 0 rows affected
      const upd = await tx.query(
        "UPDATE public.notes SET title = 'B phá hoại' WHERE id = $1 RETURNING id",
        [createdIds.noteId]
      );
      const del = await tx.query('DELETE FROM public.notes WHERE id = $1 RETURNING id', [
        createdIds.noteId,
      ]);
      expect(upd.rows).toHaveLength(0);
      expect(del.rows).toHaveLength(0);
    });
  });

  it('hides Aptitude answer keys and Case reference guides before submit, and grades idempotently via server RPC', async () => {
    // Learner cannot read private_grading tables directly
    await expect(
      engine.asUser(USER_A, (tx) =>
        tx.query('SELECT * FROM private_grading.question_answer_keys')
      )
    ).rejects.toThrow();

    await expect(
      engine.asUser(USER_A, (tx) =>
        tx.query('SELECT * FROM private_grading.case_reference_guides')
      )
    ).rejects.toThrow();

    // Start timed quiz attempt as USER_A on Numerical set
    const setId = '20000000-0000-4000-8000-000000000001';
    const attemptId = await engine.asUser(USER_A, async (tx) => {
      const res = await tx.query<{ id: string }>(
        `INSERT INTO public.quiz_attempts (owner_id, question_set_id, mode, deadline_at, draft_answers)
         VALUES ($1, $2, 'timed', now() + interval '450 seconds', $3::jsonb)
         RETURNING id`,
        [
          USER_A.userId,
          setId,
          JSON.stringify({
            '21000000-0000-4000-8000-000000000001': 'B', // correct
            '21000000-0000-4000-8000-000000000002': 'B', // correct
            '21000000-0000-4000-8000-000000000003': 'A', // wrong (correct is C)
          }),
        ]
      );
      return res.rows[0]!.id;
    });

    // User B cannot submit User A's attempt
    await expect(
      engine.asUser(USER_B, (tx) =>
        tx.query('SELECT * FROM public.submit_quiz_attempt($1, NULL)', [attemptId])
      )
    ).rejects.toThrow(/ATTEMPT_NOT_FOUND_OR_FORBIDDEN/);

    // User A submits -> 2/5 correct = 40.00%
    const firstSubmit = await engine.asUser(USER_A, (tx) =>
      tx.query<{
        id: string;
        status: string;
        score_correct: number;
        score_total: number;
        accuracy_pct: string;
        submitted_at: string;
      }>('SELECT * FROM public.submit_quiz_attempt($1, NULL)', [attemptId])
    );
    expect(firstSubmit.rows[0]?.status).toBe('submitted');
    expect(firstSubmit.rows[0]?.score_correct).toBe(2);
    expect(firstSubmit.rows[0]?.score_total).toBe(5);
    expect(Number(firstSubmit.rows[0]?.accuracy_pct)).toBe(40);

    // Repeated submit with all-correct tampered payload MUST return immutable first snapshot (idempotent!)
    const secondSubmit = await engine.asUser(USER_A, (tx) =>
      tx.query<{
        score_correct: number;
        submitted_at: string;
      }>('SELECT * FROM public.submit_quiz_attempt($1, $2::jsonb)', [
        attemptId,
        JSON.stringify({
          '21000000-0000-4000-8000-000000000001': 'B',
          '21000000-0000-4000-8000-000000000002': 'B',
          '21000000-0000-4000-8000-000000000003': 'C',
          '21000000-0000-4000-8000-000000000004': 'B',
          '21000000-0000-4000-8000-000000000005': 'C',
        }),
      ])
    );
    expect(secondSubmit.rows[0]?.score_correct).toBe(2);
    expect(secondSubmit.rows[0]?.submitted_at).toEqual(firstSubmit.rows[0]?.submitted_at);
  });

  it('enforces invite-only Group sharing ACL and immediately cuts access upon share revocation', async () => {
    const groupInviteToken = 'GRP-CASE-CLUB-2026';

    const { groupId, sharedNoteId, privateUnsharedNoteId, shareRowId } = await engine.asUser(
      USER_A,
      async (tx) => {
        const g = await tx.query<{ id: string }>(
          `INSERT INTO public.groups (name, description, owner_id)
           VALUES ('Nhóm luyện Case FMCG', 'Nhóm kín 5 bạn', $1) RETURNING id`,
          [USER_A.userId]
        );
        const gId = g.rows[0]!.id;
        await tx.query(
          `INSERT INTO public.group_members (group_id, user_id, role)
           VALUES ($1, $2, 'owner')`,
          [gId, USER_A.userId]
        );
        await tx.query(
          `INSERT INTO public.group_invites (group_id, token_hash, code_hint, max_uses, expires_at, created_by)
           VALUES ($1, $2, 'FMCG', 3, now() + interval '1 day', $3)`,
          [gId, hashInviteToken(groupInviteToken), USER_A.userId]
        );

        const nShared = await tx.query<{ id: string }>(
          `INSERT INTO public.notes (owner_id, title, content_md)
           VALUES ($1, 'Tổng hợp Framework RTM chia sẻ nhóm', 'Nội dung nhóm') RETURNING id`,
          [USER_A.userId]
        );
        const nPrivate = await tx.query<{ id: string }>(
          `INSERT INTO public.notes (owner_id, title, content_md)
           VALUES ($1, 'Nhật ký phỏng vấn riêng không chia sẻ', 'Bí mật A') RETURNING id`,
          [USER_A.userId]
        );

        const sr = await tx.query<{ id: string }>(
          `INSERT INTO public.shared_resources (group_id, shared_by, resource_type, resource_id)
           VALUES ($1, $2, 'note', $3) RETURNING id`,
          [gId, USER_A.userId, nShared.rows[0]!.id]
        );

        return {
          groupId: gId,
          sharedNoteId: nShared.rows[0]!.id,
          privateUnsharedNoteId: nPrivate.rows[0]!.id,
          shareRowId: sr.rows[0]!.id,
        };
      }
    );

    // Before joining group, User B cannot see shared note
    const beforeJoin = await engine.asUser(USER_B, (tx) =>
      tx.query('SELECT id FROM public.notes WHERE id = $1', [sharedNoteId])
    );
    expect(beforeJoin.rows).toHaveLength(0);

    // User B redeems group invite
    const joined = await engine.asUser(USER_B, (tx) =>
      tx.query<{ redeem_group_invite: string }>('SELECT public.redeem_group_invite($1)', [
        groupInviteToken,
      ])
    );
    expect(joined.rows[0]?.redeem_group_invite).toBe(groupId);

    // User B CAN read the explicitly shared note, CANNOT edit it, and CANNOT see User A's unshared note!
    await engine.asUser(USER_B, async (tx) => {
      const canSeeShared = await tx.query('SELECT title FROM public.notes WHERE id = $1', [
        sharedNoteId,
      ]);
      expect(canSeeShared.rows).toHaveLength(1);

      const cannotSeePrivate = await tx.query('SELECT title FROM public.notes WHERE id = $1', [
        privateUnsharedNoteId,
      ]);
      expect(cannotSeePrivate.rows).toHaveLength(0);

      const cannotEditShared = await tx.query(
        "UPDATE public.notes SET title = 'Sửa trộm' WHERE id = $1 RETURNING id",
        [sharedNoteId]
      );
      expect(cannotEditShared.rows).toHaveLength(0);
    });

    // User A revokes the share -> User B immediately loses read access!
    await engine.asUser(USER_A, (tx) =>
      tx.query('UPDATE public.shared_resources SET revoked_at = now() WHERE id = $1', [shareRowId])
    );

    const afterRevoke = await engine.asUser(USER_B, (tx) =>
      tx.query('SELECT id FROM public.notes WHERE id = $1', [sharedNoteId])
    );
    expect(afterRevoke.rows).toHaveLength(0);
  });

  it('restricts import_runs and import_items strictly to app admins', async () => {
    const nonAdminRead = await engine.asUser(USER_A, (tx) =>
      tx.query('SELECT * FROM public.import_runs')
    );
    expect(nonAdminRead.rows).toHaveLength(0);

    await expect(
      engine.asUser(USER_A, (tx) =>
        tx.query("INSERT INTO public.import_runs (mode, discovered_count) VALUES ('dry_run', 10)")
      )
    ).rejects.toThrow();

    const adminInsert = await engine.asUser(ADMIN_USER, (tx) =>
      tx.query<{ id: string }>(
        "INSERT INTO public.import_runs (initiated_by, mode, discovered_count) VALUES ($1, 'dry_run', 95) RETURNING id",
        [ADMIN_USER.userId]
      )
    );
    expect(adminInsert.rows[0]?.id).toBeDefined();
  });

  it('validates private CV uploads by magic bytes, blocks active/macro files, and enforces owner + TTL on signed access', () => {
    // Reject HTML disguised or SVG/EXE
    expect(() =>
      storePrivatePersonalDoc({
        storageRootDir: tempStorageDir,
        ownerId: USER_A.userId,
        originalFilename: 'payload.svg',
        bytes: Buffer.from('<svg onload=alert(1)></svg>'),
      })
    ).toThrow(/DISALLOWED_ACTIVE_FILE_EXTENSION/);

    // Reject fake .pdf without %PDF- magic header
    expect(() =>
      storePrivatePersonalDoc({
        storageRootDir: tempStorageDir,
        ownerId: USER_A.userId,
        originalFilename: 'fake.pdf',
        bytes: Buffer.from('<html>not a pdf</html>'),
      })
    ).toThrow(/INVALID_FILE_MAGIC_BYTES/);

    // Reject macro-containing DOCX
    expect(() =>
      storePrivatePersonalDoc({
        storageRootDir: tempStorageDir,
        ownerId: USER_A.userId,
        originalFilename: 'macro.docx',
        bytes: Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('word/vbaProject.bin')]),
      })
    ).toThrow(/MACRO_DOCUMENT_BLOCKED/);

    // Accept valid %PDF-1.7 document into personal-docs/<userA>/...
    const pdfBytes = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF');
    const saved = storePrivatePersonalDoc({
      storageRootDir: tempStorageDir,
      ownerId: USER_A.userId,
      originalFilename: 'Truong_CV_Sample_Test.pdf',
      bytes: pdfBytes,
    });
    expect(saved.storageKey.startsWith(`personal-docs/${USER_A.userId}/`)).toBe(true);

    // User B cannot read or delete User A's storageKey directly
    expect(() =>
      readPrivatePersonalDoc({
        storageRootDir: tempStorageDir,
        requesterId: USER_B.userId,
        storageKey: saved.storageKey,
      })
    ).toThrow(/STORAGE_ACCESS_DENIED/);

    expect(() =>
      deletePrivatePersonalDoc({
        storageRootDir: tempStorageDir,
        requesterId: USER_B.userId,
        storageKey: saved.storageKey,
      })
    ).toThrow(/STORAGE_DELETE_DENIED/);

    // Short-lived signed token works for User A within TTL, fails for User B, and fails once TTL expires
    const secret = 'test-signing-secret-32-bytes-minimum';
    const { token } = createSignedStorageToken({
      storageKey: saved.storageKey,
      ownerId: USER_A.userId,
      secret,
      ttlSeconds: 60,
      nowMs: 1_000_000,
    });

    expect(
      verifySignedStorageToken({
        token,
        requesterId: USER_A.userId,
        secret,
        nowMs: 1_030_000,
      })
    ).toBe(saved.storageKey);

    expect(() =>
      verifySignedStorageToken({
        token,
        requesterId: USER_B.userId,
        secret,
        nowMs: 1_030_000,
      })
    ).toThrow(/SIGNED_URL_OWNER_MISMATCH/);

    expect(() =>
      verifySignedStorageToken({
        token,
        requesterId: USER_A.userId,
        secret,
        nowMs: 1_061_000,
      })
    ).toThrow(/SIGNED_URL_EXPIRED/);
  });
});
