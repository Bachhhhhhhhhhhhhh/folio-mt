import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { sanitizeMarkdown, TaskUpsertSchema } from '@folio/domain';
import { resolveCurrentSession } from '@/lib/server/auth';

const SessionLogSchema = z.object({
  action: z.literal('log_focus_session'),
  roundNumber: z.number().int().min(1).max(4).default(1),
  durationSeconds: z.number().int().min(10).max(43200),
  note: z.string().max(400).optional(),
});

export async function GET() {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const data = await engine.asUser(session, async (tx) => {
    const [tasksRes, sessionsRes, appsRes] = await Promise.all([
      tx.query(
        `SELECT id, title, description, round_number, skill_tag, status, due_date::text, estimated_minutes, linked_route
         FROM public.tasks
         ORDER BY due_date ASC NULLS LAST, CASE status WHEN 'in_progress' THEN 0 WHEN 'todo' THEN 1 ELSE 2 END, created_at DESC`
      ),
      tx.query(
        `SELECT id, round_number, activity_type, duration_seconds, note, started_at::text
         FROM public.study_sessions
         ORDER BY started_at DESC LIMIT 20`
      ),
      tx.query(
        `SELECT ua.id, ua.status, ua.personal_deadline::text, p.program_name, c.name AS company_name
         FROM public.user_applications ua
         JOIN public.programs p ON p.id = ua.program_id
         JOIN public.companies c ON c.id = p.company_id
         WHERE ua.personal_deadline IS NOT NULL
         ORDER BY ua.personal_deadline ASC`
      ),
    ]);

    return {
      tasks: tasksRes.rows,
      studySessions: sessionsRes.rows,
      applicationMilestones: appsRes.rows,
    };
  });

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));

  if (body?.action === 'log_focus_session') {
    const parsed = SessionLogSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Thời lượng phiên tập trung không hợp lệ.' }, { status: 400 });
    }
    const row = await engine.asUser(session, async (tx) => {
      const res = await tx.query(
        `INSERT INTO public.study_sessions (
          owner_id, round_number, activity_type, duration_seconds, note,
          started_at, ended_at
        ) VALUES ($1, $2, 'focus_timer', $3, $4, now() - ($5::text || ' seconds')::interval, now())
        RETURNING *`,
        [
          session.userId,
          parsed.data.roundNumber,
          parsed.data.durationSeconds,
          parsed.data.note ? sanitizeMarkdown(parsed.data.note) : null,
          String(parsed.data.durationSeconds),
        ]
      );
      return res.rows[0];
    });
    return NextResponse.json({ ok: true, studySession: row });
  }

  const parsed = TaskUpsertSchema.safeParse(body.task ?? body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Công việc không hợp lệ.' },
      { status: 400 }
    );
  }
  const t = parsed.data;
  const saved = await engine.asUser(session, async (tx) => {
    if (t.id) {
      const res = await tx.query(
        `UPDATE public.tasks
         SET title = $1, description = $2, round_number = $3, skill_tag = $4,
             status = $5, due_date = $6, estimated_minutes = $7, linked_route = $8,
             completed_at = CASE WHEN $5 = 'done' THEN COALESCE(completed_at, now()) ELSE NULL END,
             updated_at = now()
         WHERE id = $9 RETURNING *`,
        [
          sanitizeMarkdown(t.title),
          sanitizeMarkdown(t.description),
          t.roundNumber,
          t.skillTag,
          t.status,
          t.dueDate || null,
          t.estimatedMinutes,
          t.linkedRoute || null,
          t.id,
        ]
      );
      return res.rows[0];
    }
    const res = await tx.query(
      `INSERT INTO public.tasks (owner_id, title, description, round_number, skill_tag, status, due_date, estimated_minutes, linked_route)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [
        session.userId,
        sanitizeMarkdown(t.title),
        sanitizeMarkdown(t.description),
        t.roundNumber,
        t.skillTag,
        t.status,
        t.dueDate || null,
        t.estimatedMinutes,
        t.linkedRoute || null,
      ]
    );
    return res.rows[0];
  });
  return NextResponse.json({ ok: true, task: saved });
}
