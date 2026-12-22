import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { evaluateProgramVerification } from '@folio/domain';

export interface DbAuthContext {
  userId: string;
  email: string;
}

export interface QueryExecutor {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<{ rows: T[]; affectedRows?: number }>;
}

export interface VerifiedUser {
  userId: string;
  email: string;
  displayName?: string;
  grantInitialMembership?: { role: 'member' | 'admin'; status: 'pending' | 'active' | 'revoked' };
}

export interface WorkspaceDatabase {
  provisionVerifiedUser(user: VerifiedUser): Promise<void>;
  asUser<T>(user: DbAuthContext, run: (tx: QueryExecutor) => Promise<T>): Promise<T>;
}

export async function setAuthenticatedContext(tx: QueryExecutor, ctx: DbAuthContext): Promise<void> {
  const claimsJson = JSON.stringify({
    sub: ctx.userId,
    email: ctx.email.toLowerCase(),
    role: 'authenticated',
  });
  await tx.query(
    `SELECT
       set_config('request.jwt.claim.sub', $1, true),
       set_config('request.jwt.claim.email', $2, true),
       set_config('request.jwt.claim.role', 'authenticated', true),
       set_config('request.jwt.claims', $3, true)`,
    [ctx.userId, ctx.email.toLowerCase(), claimsJson]
  );
  await tx.query('SET LOCAL ROLE authenticated;');
}

export interface TrackerProgramSeedItem {
  program_key: string;
  company_slug: string;
  company_name: string;
  program_name: string;
  cohort?: string;
  market?: string;
  industry?: string;
  cycle?: string | null;
  program_type?: string;
  original_open_text?: string | null;
  original_deadline_text?: string | null;
  original_status_text?: string | null;
  start_text?: string | null;
  gpa_requirement?: string | null;
  gpa_criteria?: string | null;
  functions_tracks?: string | null;
  eligibility_notes?: string | null;
  opening_date?: string | null;
  open_date_iso?: string | null;
  deadline_date?: string | null;
  deadline_date_iso?: string | null;
  date_precision?: string;
  official_portal_url?: string | null;
  source_url?: string | null;
  source_tab_name?: string | null;
  detail_tab?: string | null;
  source_reviewed_at?: string | null;
  verification_status?:
    | 'verified_open'
    | 'upcoming_window'
    | 'closed_by_deadline'
    | 'needs_reverification'
    | 'unverified';
  rounds_summary?: unknown[];
  company_overview?: string | null;
  details?: {
    tracks_text?: string;
    selection_process_text?: string;
    roadmap_and_benefits?: string;
    cohort_notes?: string;
    rounds?: unknown[];
    eligibility?: {
      education_and_major?: string;
      experience?: string;
      nationality_and_work_auth?: string;
    };
  };
}

function findRepoRoot(startDir: string = process.cwd()): string {
  let curr = path.resolve(/*turbopackIgnore: true*/ startDir);
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(/*turbopackIgnore: true*/ curr, 'pnpm-workspace.yaml'))) {
      return curr;
    }
    const parent = path.dirname(curr);
    if (parent === curr) break;
    curr = parent;
  }
  return path.resolve(/*turbopackIgnore: true*/ startDir);
}

/**
 * Real PostgreSQL + Row-Level Security Engine powered by PGlite (PostgreSQL WASM).
 * Executes actual supabase/migrations/*.sql and enforces PostgreSQL SET LOCAL ROLE
 * + auth.uid() RLS policies on every transaction.
 */
export class PostgresRlsEngine {
  private db: PGlite;
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private readonly repoRoot: string;
  private mutex: Promise<void> = Promise.resolve();

  constructor(options?: { dataDir?: string; repoRoot?: string }) {
    this.repoRoot = options?.repoRoot ?? findRepoRoot();
    const dataDir = options?.dataDir;
    if (dataDir && dataDir !== 'memory://') {
      fs.mkdirSync(path.dirname(dataDir), { recursive: true });
      this.db = new PGlite(dataDir);
    } else {
      this.db = new PGlite();
    }
  }

  private async withLock<T>(work: () => Promise<T>): Promise<T> {
    const prev = this.mutex;
    let release!: () => void;
    this.mutex = new Promise<void>((res) => {
      release = res;
    });
    await prev;
    try {
      return await work();
    } finally {
      release();
    }
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      await this.db.waitReady;
      await this.db.exec(`
        CREATE TABLE IF NOT EXISTS public.schema_migrations (
          version TEXT PRIMARY KEY,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      const migrationsDir = path.join(this.repoRoot, 'supabase', 'migrations');
      const files = fs
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith('.sql'))
        .sort();

      for (const file of files) {
        const check = await this.db.query<{ version: string }>(
          'SELECT version FROM public.schema_migrations WHERE version = $1',
          [file]
        );
        if (check.rows.length > 0) continue;

        const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
        await this.db.exec(sql);
        await this.db.query(
          'INSERT INTO public.schema_migrations (version) VALUES ($1) ON CONFLICT DO NOTHING',
          [file]
        );
      }

      await this.db.exec("GRANT SELECT, INSERT, UPDATE ON auth.users TO service_role");
      await this.seedPublicTrackerIfPresent();
      await this.seedSanitizedImportSummaryIfPresent();
      this.initialized = true;
    })();

    return this.initPromise;
  }

  async close(): Promise<void> {
    await this.db.close();
  }

  private async seedPublicTrackerIfPresent(): Promise<void> {
    const fixturePath = path.join(
      this.repoRoot,
      'scripts',
      'fixtures',
      'public-tracker-programs.json'
    );
    let items: TrackerProgramSeedItem[] = [];

    if (fs.existsSync(fixturePath)) {
      const raw = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
      items = Array.isArray(raw) ? raw : Array.isArray(raw.programs) ? raw.programs : [];
    }

    if (items.length === 0) {
      // Minimal verified fallback if fixture hasn't been written yet
      items = [
        {
          program_key: 'unilever__uflp__2026-2027__vn',
          company_slug: 'unilever',
          company_name: 'Unilever Vietnam',
          program_name: 'Unilever Future Leaders Programme (UFLP)',
          cohort: '2026–2027',
          market: 'Việt Nam',
          industry: 'FMCG',
          program_type: 'Management Trainee',
          original_open_text: 'Quý 1 hàng năm (tham chiếu rà soát 27/11/2026)',
          original_deadline_text: 'Theo thông báo cổng chính thức',
          original_status_text: 'Theo dõi lịch mở đơn',
          gpa_requirement: 'Tốt nghiệp ĐH, dưới 2 năm kinh nghiệm',
          official_portal_url: 'https://careers.unilever.com/vietnam',
          source_tab_name: 'Unilever',
          source_reviewed_at: '2026-11-27',
        },
      ];
    }

    await this.db.transaction(async (tx: Transaction) => {
      await tx.exec('SET LOCAL ROLE service_role;');
      for (const item of items) {
        const portalUrl = item.official_portal_url ?? item.source_url ?? null;
        const openDateIso = item.opening_date ?? item.open_date_iso ?? null;
        const deadlineDateIso = item.deadline_date ?? item.deadline_date_iso ?? null;
        const tracksText = item.functions_tracks ?? item.details?.tracks_text ?? null;
        const eligibilityParts = [
          item.details?.eligibility?.education_and_major,
          item.details?.eligibility?.experience,
          item.details?.cohort_notes,
        ].filter(Boolean);
        const eligibilityText =
          item.eligibility_notes ?? (eligibilityParts.length > 0 ? eligibilityParts.join(' • ') : null);
        const roundsList = item.rounds_summary ?? item.details?.rounds ?? [];

        const companyRes = await tx.query<{ id: string }>(
          `INSERT INTO public.companies (slug, name, market_focus, industry, official_careers_url, overview)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (slug) DO UPDATE
             SET name = EXCLUDED.name,
                 industry = EXCLUDED.industry,
                 official_careers_url = COALESCE(EXCLUDED.official_careers_url, public.companies.official_careers_url),
                 overview = COALESCE(EXCLUDED.overview, public.companies.overview)
           RETURNING id`,
          [
            item.company_slug,
            item.company_name,
            item.market ?? 'Việt Nam',
            item.industry ?? 'Đa ngành',
            portalUrl,
            item.company_overview ?? item.details?.roadmap_and_benefits ?? null,
          ]
        );
        const companyId = companyRes.rows[0]!.id;
        const computedVerification =
          item.verification_status ??
          evaluateProgramVerification({
            deadlineDate: deadlineDateIso,
            openingDate: openDateIso,
            originalStatusText: item.original_status_text,
            sourceReviewedAt: item.source_reviewed_at ?? '2026-11-27',
          });

        const safePrecision =
          item.date_precision === 'exact_date' || item.date_precision === 'exact_deadline_day'
            ? 'exact_date'
            : [
                  'month_only',
                  'quarter_or_text',
                  'month_or_text',
                  'unknown',
                ].includes(item.date_precision ?? '')
              ? item.date_precision
              : 'month_or_text';

        const safeVerification = [
          'verified_open',
          'upcoming_window',
          'closed_by_deadline',
          'needs_reverification',
          'unverified',
        ].includes(computedVerification)
          ? computedVerification
          : 'needs_reverification';

        await tx.query(
          `INSERT INTO public.programs (
            company_id, program_key, program_name, cohort, market, industry, cycle, program_type,
            original_open_text, original_deadline_text, original_status_text, start_text,
            gpa_requirement, functions_tracks, eligibility_notes, opening_date, deadline_date,
            date_precision, official_portal_url, source_tab_name, source_reviewed_at,
            verification_status, rounds_summary
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8,
            $9, $10, $11, $12,
            $13, $14, $15, $16, $17,
            $18, $19, $20, $21,
            $22, $23::jsonb
          )
          ON CONFLICT (program_key) DO UPDATE SET
            program_name = EXCLUDED.program_name,
            market = EXCLUDED.market,
            industry = EXCLUDED.industry,
            original_open_text = EXCLUDED.original_open_text,
            original_deadline_text = EXCLUDED.original_deadline_text,
            original_status_text = EXCLUDED.original_status_text,
            start_text = EXCLUDED.start_text,
            gpa_requirement = EXCLUDED.gpa_requirement,
            functions_tracks = EXCLUDED.functions_tracks,
            eligibility_notes = EXCLUDED.eligibility_notes,
            opening_date = EXCLUDED.opening_date,
            deadline_date = EXCLUDED.deadline_date,
            official_portal_url = EXCLUDED.official_portal_url,
            source_tab_name = EXCLUDED.source_tab_name,
            source_reviewed_at = EXCLUDED.source_reviewed_at,
            verification_status = EXCLUDED.verification_status,
            rounds_summary = EXCLUDED.rounds_summary,
            updated_at = now()`,
          [
            companyId,
            item.program_key,
            item.program_name,
            item.cohort ?? '2026–2027',
            item.market ?? 'Việt Nam',
            item.industry ?? 'Đa ngành',
            item.cycle ?? null,
            item.program_type ?? 'Management Trainee',
            item.original_open_text ?? null,
            item.original_deadline_text ?? null,
            item.original_status_text ?? null,
            item.start_text ?? null,
            item.gpa_requirement ?? item.gpa_criteria ?? null,
            tracksText,
            eligibilityText,
            openDateIso && /^\d{4}-\d{2}-\d{2}$/.test(openDateIso) ? openDateIso : null,
            deadlineDateIso && /^\d{4}-\d{2}-\d{2}$/.test(deadlineDateIso)
              ? deadlineDateIso
              : null,
            safePrecision,
            portalUrl,
            item.source_tab_name ?? item.detail_tab ?? null,
            item.source_reviewed_at ?? '2026-11-27',
            safeVerification,
            JSON.stringify(roundsList),
          ]
        );
      }
    });
  }

  private async seedSanitizedImportSummaryIfPresent(): Promise<void> {
    const summaryPath = path.join(
      this.repoRoot,
      'scripts',
      'fixtures',
      'inventory-summary.sanitized.json'
    );
    if (!fs.existsSync(summaryPath)) return;

    const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
    const counts = summary.counts ?? {};

    await this.db.transaction(async (tx: Transaction) => {
      await tx.exec('SET LOCAL ROLE service_role;');
      const existing = await tx.query<{ count: string }>(
        'SELECT count(*)::text AS count FROM public.import_runs'
      );
      if (Number(existing.rows[0]?.count ?? '0') > 0) return;

      const runRes = await tx.query<{ id: string }>(
        `INSERT INTO public.import_runs (
          mode, discovered_count, excluded_private_count, restricted_count,
          pending_review_count, imported_count, duplicate_count, inaccessible_count,
          failed_count, summary_report
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
        RETURNING id`,
        [
          'dry_run',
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
      const runId = runRes.rows[0]!.id;

      const branchMap = summary.branch_breakdown && typeof summary.branch_breakdown === 'object'
        ? Object.values(summary.branch_breakdown as Record<string, Record<string, unknown>>)
        : [];
      const branches: Array<Record<string, unknown>> = Array.isArray(summary.branches)
        ? summary.branches
        : branchMap;

      for (const b of branches) {
        const branchCode = String(b.branch_code ?? b.branch ?? 'General');
        if (branchCode === 'ROOT') continue;
        const keyHash = crypto
          .createHash('sha256')
          .update(`branch:${branchCode}`)
          .digest('hex')
          .slice(0, 24);
        const sc = (b.status_counts ?? {}) as Record<string, number>;
        const derivedStatus =
          (sc.excluded_private ?? 0) > 0
            ? 'excluded_private'
            : branchCode === '09'
              ? 'out_of_scope_shortcut'
              : (sc.restricted ?? 0) > 0 && (sc.pending_review ?? 0) === 0
                ? 'restricted'
                : 'pending_review';

        const rightsClass =
          derivedStatus === 'excluded_private'
            ? 'private_excluded'
            : derivedStatus === 'out_of_scope_shortcut'
              ? 'restricted_external_shortcut'
              : derivedStatus === 'restricted'
                ? 'restricted_third_party'
                : 'link_only_drive_acl';

        const filesCount = Number(b.files ?? 0);
        const foldersCount = Number(b.folders ?? 0);
        const shortcutsCount = Number(b.shortcuts ?? 0);

        await tx.query(
          `INSERT INTO public.import_items (
            run_id, source_key_hash, display_title, branch_category, mime_type,
            byte_size, rights_classification, review_status, notes
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          ON CONFLICT (source_key_hash) DO NOTHING`,
          [
            runId,
            keyHash,
            String(b.label_vi ?? b.display_title ?? branchCode),
            `Nhánh ${branchCode}`,
            'application/vnd.google-apps.folder',
            typeof b.total_bytes === 'number' ? b.total_bytes : null,
            rightsClass,
            derivedStatus,
            `Kiểm kê chỉ đọc: ${filesCount} tệp, ${foldersCount} thư mục${shortcutsCount > 0 ? `, ${shortcutsCount} shortcut ngoài phạm vi (đã chặn)` : ''}.`,
          ]
        );
      }
    });
  }

  /**
   * Provisions or refreshes a verified user identity upon OAuth callback or test fixture login.
   * Does NOT grant role elevation from user metadata; membership must come from explicit param or invite.
   */
  async provisionVerifiedUser(params: VerifiedUser): Promise<void> {
    await this.init();
    await this.withLock(async () => {
      await this.db.transaction(async (tx: Transaction) => {
        await tx.exec('SET LOCAL ROLE service_role;');
        await tx.query(
          `INSERT INTO auth.users (id, email, email_confirmed_at)
           VALUES ($1, $2, now())
           ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, updated_at = now()`,
          [params.userId, params.email.toLowerCase()]
        );

        await tx.query(
          `INSERT INTO public.profiles (id, email, display_name)
           VALUES ($1, $2, $3)
           ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email`,
          [
            params.userId,
            params.email.toLowerCase(),
            params.displayName ?? (params.email.split('@')[0] || 'Ứng viên MT'),
          ]
        );

        if (params.grantInitialMembership) {
          await tx.query(
            `INSERT INTO public.app_memberships (user_id, role, status)
             VALUES ($1, $2, $3)
             ON CONFLICT (user_id) DO NOTHING`,
            [
              params.userId,
              params.grantInitialMembership.role,
              params.grantInitialMembership.status,
            ]
          );
        } else {
          await tx.query(
            `INSERT INTO public.app_memberships (user_id, role, status)
             VALUES ($1, 'member', 'pending')
             ON CONFLICT (user_id) DO NOTHING`,
            [params.userId]
          );
        }
      });
    });
  }

  /**
   * Executes SQL inside a transaction locked to PostgreSQL `anon` role with empty JWT claims.
   */
  async asAnon<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    await this.init();
    return this.withLock(async () =>
      this.db.transaction(async (tx: Transaction) => {
        await tx.exec(`
          SET LOCAL ROLE anon;
          SELECT
            set_config('request.jwt.claim.sub', '', true),
            set_config('request.jwt.claim.email', '', true),
            set_config('request.jwt.claim.role', 'anon', true),
            set_config('request.jwt.claims', '{}', true);
        `);
        return fn(tx as unknown as QueryExecutor);
      })
    );
  }

  /**
   * Executes SQL inside a transaction locked to PostgreSQL `authenticated` role
   * with `auth.uid()` bound to `ctx.userId`. Every RLS policy is strictly enforced!
   */
  async asUser<T>(ctx: DbAuthContext, fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    await this.init();
    return this.withLock(async () =>
      this.db.transaction(async (tx: Transaction) => {
        await setAuthenticatedContext(tx, ctx);
        return fn(tx as unknown as QueryExecutor);
      })
    );
  }

  /**
   * Restricted solely to system bootstrap, migrations, and test setup — NEVER user endpoints.
   */
  async asServiceRole<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    await this.init();
    return this.withLock(async () =>
      this.db.transaction(async (tx: Transaction) => {
        await tx.exec('SET LOCAL ROLE service_role;');
        return fn(tx as unknown as QueryExecutor);
      })
    );
  }
}

const globalForPg = globalThis as unknown as {
  __folioPostgresEngine?: PostgresRlsEngine;
};

export function getSharedPostgresEngine(): PostgresRlsEngine {
  if (!globalForPg.__folioPostgresEngine) {
    const repoRoot = findRepoRoot();
    const relDir = process.env.FOLIO_LOCAL_DB_DIR || '.local-data/pglite';
    const dataDir =
      relDir === 'memory://'
        ? 'memory://'
        : path.isAbsolute(relDir)
          ? relDir
          : path.join(/*turbopackIgnore: true*/ repoRoot, relDir);
    globalForPg.__folioPostgresEngine = new PostgresRlsEngine({ dataDir, repoRoot });
  }
  return globalForPg.__folioPostgresEngine;
}

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}
