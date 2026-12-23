import { Pool } from 'pg';
import { setAuthenticatedContext, type DbAuthContext, type QueryExecutor, type VerifiedUser } from './postgres-rls';

class HostedPostgresEngine {
  private readonly pool: Pool;

  constructor(connectionString: string) {
    const url = new URL(connectionString);
    if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') {
      throw new Error('INVALID_FOLIO_DATABASE_URL');
    }
    url.search = '';
    // Upgrade Supabase Supavisor session pooler (:5432, max 15 clients globally)
    // to transaction pooler (:6543, 200+ clients) because every query uses
    // transaction-scoped SET LOCAL RLS inside BEGIN ... COMMIT.
    if (
      url.hostname.endsWith('.pooler.supabase.com') &&
      (url.port === '' || url.port === '5432') &&
      process.env.FOLIO_DATABASE_KEEP_SESSION_POOLER !== 'true'
    ) {
      url.port = '6543';
    }
    const ca = process.env.FOLIO_DATABASE_CA;
    this.pool = new Pool({
      connectionString: url.toString(),
      ssl: { rejectUnauthorized: true, ...(ca ? { ca } : {}) },
      max: 3,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 10_000,
      allowExitOnIdle: true,
    });
    this.pool.on('error', () => console.error('FOLIO_DATABASE_IDLE_CONNECTION_FAILED'));
  }

  private async connectWithRetry() {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.pool.connect();
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : '';
        const isTransient =
          msg.includes('EMAXCONNSESSION') ||
          msg.includes('max clients') ||
          msg.includes('timeout exceeded') ||
          msg.includes('Connection terminated');
        if (!isTransient || attempt === 2) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
      }
    }
    throw lastError;
  }

  private async transaction<T>(run: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    const client = await this.connectWithRetry();
    let discard = false;
    // Serialize concurrent Promise.all() calls on the same checked-out PoolClient
    // to prevent pg@9 concurrent-query deprecation warnings and protocol contention.
    let pending: Promise<unknown> = Promise.resolve();
    const tx: QueryExecutor = {
      query<Row>(sql: string, params?: unknown[]) {
        const next = pending.then(async () => {
          const response = await client.query(sql, params);
          return { rows: response.rows as Row[], affectedRows: response.rowCount ?? undefined };
        });
        pending = next.catch(() => {});
        return next;
      },
    };
    try {
      await client.query('BEGIN');
      const result = await run(tx);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        discard = true;
      }
      throw error;
    } finally {
      client.release(discard);
    }
  }

  asUser<T>(user: DbAuthContext, run: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    return this.transaction(async (tx) => {
      await setAuthenticatedContext(tx, user);
      return run(tx);
    });
  }

  provisionVerifiedUser(user: VerifiedUser): Promise<void> {
    return this.transaction(async (tx) => {
      await tx.query('SET LOCAL ROLE folio_runtime');
      await tx.query('SELECT folio_internal.provision_verified_user($1, $2, $3, $4)', [
        user.userId,
        user.email,
        user.displayName ?? null,
        user.grantInitialMembership?.role === 'admin' && user.grantInitialMembership.status === 'active',
      ]);
    });
  }
}

const shared = globalThis as typeof globalThis & { folioHostedDatabase?: HostedPostgresEngine };

export function getHostedPostgresEngine(connectionString: string): HostedPostgresEngine {
  return (shared.folioHostedDatabase ??= new HostedPostgresEngine(connectionString));
}
