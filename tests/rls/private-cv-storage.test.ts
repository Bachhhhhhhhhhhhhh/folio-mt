import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import { setAuthenticatedContext } from '@folio/data/server';

const owner = { userId: '00000000-0000-4000-a000-000000000001', email: 'owner@folio.test' };
const member = { userId: '00000000-0000-4000-a000-000000000002', email: 'member@folio.test' };
const pending = { userId: '00000000-0000-4000-a000-000000000003', email: 'pending@folio.test' };

it('enforces private CV Storage policies even alongside a permissive policy', async () => {
  const db = new PGlite();
  try {
    await db.exec(fs.readFileSync('supabase/migrations/0001_folio_core.sql', 'utf8'));
    await db.exec(`
      CREATE SCHEMA storage;
      CREATE TABLE storage.buckets (
        id text PRIMARY KEY, name text, public boolean,
        file_size_limit integer, allowed_mime_types text[]
      );
      CREATE TABLE storage.objects (bucket_id text NOT NULL, name text NOT NULL);
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      GRANT USAGE ON SCHEMA storage TO anon, authenticated;
      GRANT SELECT, INSERT, DELETE ON storage.objects TO anon, authenticated;
      CREATE POLICY existing_permissive_policy ON storage.objects FOR ALL
        USING (true) WITH CHECK (true);
    `);
    await db.exec(fs.readFileSync('supabase/migrations/0004_private_cv_storage.sql', 'utf8'));

    for (const [user, status] of [[owner, 'active'], [member, 'active'], [pending, 'pending']] as const) {
      await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [user.userId, user.email]);
      await db.query('INSERT INTO public.app_memberships (user_id, status) VALUES ($1, $2)', [user.userId, status]);
    }
    const bucket = await db.query('SELECT public, file_size_limit FROM storage.buckets WHERE id = $1', ['personal-docs']);
    expect(bucket.rows).toEqual([{ public: false, file_size_limit: 5 * 1024 * 1024 }]);

    const insert = "INSERT INTO storage.objects VALUES ('personal-docs', $1)";
    const list = "SELECT name FROM storage.objects WHERE bucket_id = 'personal-docs'";
    const filename = owner.userId + '/fixture.pdf';
    await db.transaction(async (tx) => {
      await setAuthenticatedContext(tx, owner);
      await tx.query(insert, [filename]);
      expect((await tx.query(list)).rows).toEqual([{ name: filename }]);
    });
    await db.transaction(async (tx) => {
      await setAuthenticatedContext(tx, member);
      expect((await tx.query(list)).rows).toEqual([]);
      expect((await tx.query("DELETE FROM storage.objects WHERE name = $1 RETURNING name", [filename])).rows).toEqual([]);
    });
    await expect(db.transaction(async (tx) => {
      await setAuthenticatedContext(tx, member);
      await tx.query(insert, [filename]);
    })).rejects.toThrow(/row-level security/i);
    await expect(db.transaction(async (tx) => {
      await setAuthenticatedContext(tx, pending);
      await tx.query(insert, [pending.userId + '/fixture.pdf']);
    })).rejects.toThrow(/row-level security/i);
    await db.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE anon');
      expect((await tx.query(list)).rows).toEqual([]);
    });

    await db.query("UPDATE public.app_memberships SET status = 'revoked' WHERE user_id = $1", [owner.userId]);
    await db.transaction(async (tx) => {
      await setAuthenticatedContext(tx, owner);
      expect((await tx.query(list)).rows).toEqual([]);
    });
  } finally {
    await db.close();
  }
}, 15_000);
