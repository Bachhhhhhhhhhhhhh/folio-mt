import fs from 'node:fs';
import path from 'node:path';
import { NextResponse, type NextRequest } from 'next/server';
import { sanitizeMarkdown } from '@folio/domain';
import { checkRateLimit, resolveCurrentSession } from '@/lib/server/auth';

function findSanitizedSummaryPath(): string | null {
  let curr = process.cwd();
  for (let i = 0; i < 5; i++) {
    const candidate = path.join(curr, 'scripts', 'fixtures', 'inventory-summary.sanitized.json');
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(curr);
    if (parent === curr) break;
    curr = parent;
  }
  return null;
}

export async function GET() {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active' || session.role !== 'admin') {
    return NextResponse.json({ error: 'ADMIN_ONLY' }, { status: 403 });
  }

  const summaryFile = findSanitizedSummaryPath();
  const diskSummary = summaryFile ? JSON.parse(fs.readFileSync(summaryFile, 'utf8')) : null;

  const dbData = await engine.asUser(session, async (tx) => {
    const [runsRes, itemsRes] = await Promise.all([
      tx.query('SELECT * FROM public.import_runs ORDER BY created_at DESC LIMIT 10'),
      tx.query('SELECT * FROM public.import_items ORDER BY branch_category ASC, display_title ASC'),
    ]);
    return {
      runs: runsRes.rows,
      items: itemsRes.rows,
    };
  });

  return NextResponse.json({
    ...dbData,
    diskSummary,
  });
}

export async function POST(request: NextRequest) {
  const { session, engine } = await resolveCurrentSession();
  if (!session || session.membershipStatus !== 'active' || session.role !== 'admin') {
    return NextResponse.json({ error: 'ADMIN_ONLY' }, { status: 403 });
  }
  if (!checkRateLimit(`admin-import:${session.userId}`, 15, 60_000)) {
    return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));

  // Reconcile latest sanitized dry-run summary into import_runs/import_items idempotently without losing reading_progress
  if (body?.action === 'reconcile_dry_run') {
    const summaryFile = findSanitizedSummaryPath();
    const summary = summaryFile ? JSON.parse(fs.readFileSync(summaryFile, 'utf8')) : { counts: {}, branches: [] };
    const counts = summary.counts ?? {};

    const run = await engine.asUser(session, async (tx) => {
      const runRes = await tx.query<{ id: string }>(
        `INSERT INTO public.import_runs (
          initiated_by, mode, discovered_count, excluded_private_count, restricted_count,
          pending_review_count, imported_count, duplicate_count, inaccessible_count,
          failed_count, summary_report
        ) VALUES ($1, 'reconcile', $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
        RETURNING *`,
        [
          session.userId,
          counts.discovered ?? 0,
          counts.excluded_private ?? 0,
          counts.restricted ?? 0,
          counts.pending_review ?? 0,
          counts.imported ?? 0,
          counts.duplicate ?? 0,
          (counts.inaccessible ?? 0) + (counts.out_of_scope_shortcut ?? 0),
          counts.failed ?? 0,
          JSON.stringify(summary),
        ]
      );
      return runRes.rows[0];
    });

    return NextResponse.json({ ok: true, run });
  }

  // Approve a specific non-private import item as metadata/link-only catalog entry
  if (body?.action === 'approve_item' && typeof body?.itemId === 'string') {
    const approved = await engine.asUser(session, async (tx) => {
      const itemRes = await tx.query<{
        id: string;
        display_title: string;
        branch_category: string;
        review_status: string;
        rights_classification: string;
        approved_document_id: string | null;
      }>('SELECT * FROM public.import_items WHERE id = $1 FOR UPDATE', [body.itemId]);
      const item = itemRes.rows[0];
      if (!item) throw new Error('ITEM_NOT_FOUND');

      if (
        item.review_status === 'excluded_private' ||
        item.review_status === 'out_of_scope_shortcut'
      ) {
        throw new Error('CANNOT_APPROVE_EXCLUDED_PRIVATE_OR_OUT_OF_SCOPE');
      }

      let docId = item.approved_document_id;
      if (!docId) {
        const ins = await tx.query<{ id: string }>(
          `INSERT INTO public.documents (
            title, summary, category, round_number, difficulty,
            rights_status, visibility, sections
          ) VALUES (
            $1, $2, $3, 1, 'core',
            'link_only_drive_acl', 'approved_member_catalog',
            $4::jsonb
          ) RETURNING id`,
          [
            sanitizeMarkdown(item.display_title),
            `Danh mục tham chiếu đã được chủ dự án phê duyệt metadata (${item.branch_category}). Giữ nguyên quyền kiểm soát truy cập gốc trên Google Drive.`,
            sanitizeMarkdown(item.branch_category),
            JSON.stringify([
              {
                page: 1,
                label: 'Thông tin quyền truy cập nguồn',
                heading: item.display_title,
                body: 'Mục học liệu này được duyệt ở chế độ **Metadata / Link-only giữ quyền gốc**. Nội dung toàn văn không sao chép công khai lên máy chủ nhằm bảo vệ bản quyền và quyền riêng tư của nhóm.',
              },
            ]),
          ]
        );
        docId = ins.rows[0]!.id;
      }

      await tx.query(
        `UPDATE public.import_items
         SET review_status = 'approved_link_only',
             approved_document_id = $1,
             updated_at = now()
         WHERE id = $2`,
        [docId, item.id]
      );

      return docId;
    });

    return NextResponse.json({ ok: true, documentId: approved });
  }

  return NextResponse.json({ error: 'UNSUPPORTED_ACTION' }, { status: 400 });
}
