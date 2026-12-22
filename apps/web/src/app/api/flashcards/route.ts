import { NextResponse, type NextRequest } from 'next/server';
import {
  FlashcardCreateSchema,
  FlashcardReviewSchema,
  sanitizeMarkdown,
  scheduleNextFlashcardReview,
} from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

export async function GET() {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const flashcards = await engine.asUser(session, async (tx) => {
    const res = await tx.query(
      `SELECT id, deck_name, front_text, back_text, round_number,
              ease_factor::text, interval_days, repetitions,
              due_at::text, last_reviewed_at::text,
              (due_at <= now()) AS is_due
       FROM public.flashcards
       ORDER BY due_at ASC`
    );
    return res.rows;
  });

  return NextResponse.json({ flashcards });
}

export async function POST(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));

  if (body?.action === 'delete' && typeof body?.flashcardId === 'string') {
    await engine.asUser(session, (tx) =>
      tx.query('DELETE FROM public.flashcards WHERE id = $1', [body.flashcardId])
    );
    return NextResponse.json({ ok: true });
  }

  if (body?.action === 'review') {
    const parsed = FlashcardReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Đánh giá SRS không hợp lệ.' }, { status: 400 });
    }

    const updated = await engine.asUser(session, async (tx) => {
      const curRes = await tx.query<{
        id: string;
        ease_factor: string;
        interval_days: number;
        repetitions: number;
        round_number: number;
      }>(
        'SELECT id, ease_factor::text, interval_days, repetitions, round_number FROM public.flashcards WHERE id = $1 FOR UPDATE',
        [parsed.data.flashcardId]
      );
      const cur = curRes.rows[0];
      if (!cur) return null;

      const next = scheduleNextFlashcardReview(
        {
          easeFactor: Number(cur.ease_factor),
          intervalDays: cur.interval_days,
          repetitions: cur.repetitions,
        },
        parsed.data.rating
      );

      const upd = await tx.query(
        `UPDATE public.flashcards
         SET ease_factor = $1,
             interval_days = $2,
             repetitions = $3,
             due_at = $4::timestamptz,
             last_reviewed_at = now(),
             updated_at = now()
         WHERE id = $5
         RETURNING *, (due_at <= now()) AS is_due`,
        [next.easeFactor, next.intervalDays, next.repetitions, next.dueAtIso, cur.id]
      );

      await tx.query(
        `INSERT INTO public.study_sessions (owner_id, round_number, activity_type, duration_seconds, reference_id)
         VALUES ($1, $2, 'flashcards', 30, $3)`,
        [session.userId, cur.round_number, cur.id]
      );

      return upd.rows[0];
    });

    if (!updated) {
      return NextResponse.json({ error: 'FLASHCARD_NOT_FOUND' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, flashcard: updated });
  }

  const parsed = FlashcardCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Thẻ ghi nhớ chưa hợp lệ.' },
      { status: 400 }
    );
  }

  const card = await engine.asUser(session, async (tx) => {
    const res = await tx.query(
      `INSERT INTO public.flashcards (owner_id, deck_name, front_text, back_text, round_number)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *, TRUE AS is_due`,
      [
        session.userId,
        sanitizeMarkdown(parsed.data.deckName),
        sanitizeMarkdown(parsed.data.frontText),
        sanitizeMarkdown(parsed.data.backText),
        parsed.data.roundNumber,
      ]
    );
    return res.rows[0];
  });

  return NextResponse.json({ ok: true, flashcard: card });
}
