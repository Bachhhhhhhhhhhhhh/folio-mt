import { NextResponse, type NextRequest } from 'next/server';
import { ProfileSettingsSchema, sanitizeMarkdown } from '@folio/domain';
import { deletePrivatePersonalDoc } from '@folio/data/server';
import {
  getPrivateStorageRootDir,
  isSupabaseCloudConfigured,
  resolveCurrentSession,
} from '@/lib/server/auth';

export async function GET() {
  const { session, engine } = await resolveCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const profile = await engine.asUser(session, async (tx) => {
    const res = await tx.query(
      `SELECT id, email, display_name, locale, timezone, theme_preference,
              onboarding_completed, ai_opt_in, notification_opt_in, updated_at::text
       FROM public.profiles WHERE id = $1`,
      [session.userId]
    );
    return res.rows[0];
  });

  return NextResponse.json({
    profile,
    runtime: {
      supabaseCloudConnected: isSupabaseCloudConfigured(),
      aiCoachConfigured: Boolean(process.env.AI_API_KEY && process.env.AI_BASE_URL),
      version: '0.1.0-beta',
    },
  });
}

export async function POST(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));

  // Export all user-owned data as portable JSON
  if (body?.action === 'export_my_data') {
    const dump = await engine.asUser(session, async (tx) => {
      const [profile, goals, tasks, notes, flashcards, stories, apps, quizzes, cases] =
        await Promise.all([
          tx.query('SELECT * FROM public.profiles WHERE id = auth.uid()'),
          tx.query('SELECT * FROM public.user_goals WHERE owner_id = auth.uid()'),
          tx.query('SELECT * FROM public.tasks WHERE owner_id = auth.uid()'),
          tx.query('SELECT * FROM public.notes WHERE owner_id = auth.uid()'),
          tx.query('SELECT * FROM public.flashcards WHERE owner_id = auth.uid()'),
          tx.query('SELECT * FROM public.star_stories WHERE owner_id = auth.uid()'),
          tx.query('SELECT * FROM public.user_applications WHERE owner_id = auth.uid()'),
          tx.query('SELECT * FROM public.quiz_attempts WHERE owner_id = auth.uid()'),
          tx.query('SELECT * FROM public.case_attempts WHERE owner_id = auth.uid()'),
        ]);

      return {
        exportedAt: new Date().toISOString(),
        ownerId: session.userId,
        profile: profile.rows[0],
        goals: goals.rows,
        tasks: tasks.rows,
        notes: notes.rows,
        flashcards: flashcards.rows,
        starStories: stories.rows,
        applications: apps.rows,
        quizAttempts: quizzes.rows,
        caseAttempts: cases.rows,
      };
    });
    return NextResponse.json({ ok: true, exportBundle: dump });
  }

  // Confirmed erase of all user-owned private study records & private CV file
  if (body?.action === 'erase_my_data') {
    if (body?.confirmationPhrase !== 'XOA DU LIEU CA NHAN') {
      return NextResponse.json(
        { error: 'Vui lòng nhập chính xác cụm từ xác nhận: XOA DU LIEU CA NHAN' },
        { status: 400 }
      );
    }

    await engine.asUser(session, async (tx) => {
      const cvRes = await tx.query<{ private_cv_storage_key: string | null }>(
        'SELECT private_cv_storage_key FROM public.cv_profiles WHERE owner_id = auth.uid()'
      );
      const key = cvRes.rows[0]?.private_cv_storage_key;
      if (key) {
        try {
          deletePrivatePersonalDoc({
            storageRootDir: getPrivateStorageRootDir(),
            requesterId: session.userId,
            storageKey: key,
          });
        } catch {
          // Ignore missing storage object
        }
      }

      for (const tbl of [
        'public.notes',
        'public.flashcards',
        'public.star_stories',
        'public.cv_profiles',
        'public.user_applications',
        'public.quiz_attempts',
        'public.case_attempts',
        'public.highlights',
        'public.reading_progress',
        'public.study_sessions',
        'public.tasks',
        'public.user_goals',
        'public.ai_conversations',
      ]) {
        await tx.query(`DELETE FROM ${tbl} WHERE owner_id = auth.uid()`);
      }
      await tx.query('UPDATE public.profiles SET onboarding_completed = FALSE WHERE id = auth.uid()');
    });

    return NextResponse.json({ ok: true });
  }

  const parsed = ProfileSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Cài đặt hồ sơ không hợp lệ.' }, { status: 400 });
  }

  const updated = await engine.asUser(session, async (tx) => {
    const res = await tx.query(
      `UPDATE public.profiles
       SET display_name = $1,
           locale = $2,
           timezone = $3,
           theme_preference = $4,
           ai_opt_in = COALESCE($5, ai_opt_in),
           notification_opt_in = COALESCE($6, notification_opt_in),
           updated_at = now()
       WHERE id = auth.uid()
       RETURNING *`,
      [
        sanitizeMarkdown(parsed.data.displayName),
        parsed.data.locale,
        parsed.data.timezone,
        parsed.data.themePreference,
        parsed.data.aiOptIn ?? null,
        parsed.data.notificationOptIn ?? null,
      ]
    );
    return res.rows[0];
  });

  return NextResponse.json({ ok: true, profile: updated });
}
