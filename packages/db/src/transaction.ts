// One transaction on one checked-out connection, reachable only while the callback runs.
import { DrizzleQueryError, type SQL, type SQLWrapper } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { Pool, PoolClient, QueryConfig, QueryResult, QueryResultRow } from 'pg';
import { namedFailure } from './limits.ts';
import { type DbObserver, statementFacts } from './observer.ts';
import { observerOf } from './pool.ts';

type DrizzleTx = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

/**
 * Raw SQL runs one statement per call and only as a `sql` template (never a string, so values
 * are always parameters). Drizzle's untyped `execute` returns a union with an array instead.
 */
export interface SingleStatementExecute {
  execute<TRow extends QueryResultRow = Record<string, unknown>>(
    query: SQLWrapper,
  ): Promise<QueryResult<TRow>>;
}

/** A Drizzle transaction handle; the only way application code reaches the database. */
export type Tx = Omit<DrizzleTx, 'execute'> & SingleStatementExecute;

/**
 * Drizzle can put query parameters (patient data) into DrizzleQueryError's message; we turn
 * that off and also rethrow the driver's error (SQLSTATE `code`, constraint) in its place.
 * PostgreSQL's own message can still echo a value: log `code`, never `message` or `detail`.
 */
export async function withoutQueryParams<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    if (err instanceof DrizzleQueryError && err.cause instanceof Error) throw err.cause;
    throw err;
  }
}

/**
 * What Drizzle sees as its client. Once the callback settles it refuses every query, so a `tx`
 * kept in a closure or request state cannot run inside the next tenant's transaction on the
 * same pooled connection. (Its class name must not contain "Pool": Drizzle checks for that.)
 */
class ScopedConnection {
  #client: PoolClient | undefined;
  #failure: Error | undefined;
  readonly #onFailure: (err: Error) => void;
  readonly #observer: DbObserver | undefined;
  constructor(client: PoolClient, onFailure: (err: Error) => void, observer?: DbObserver) {
    this.#client = client;
    this.#onFailure = onFailure;
    this.#observer = observer;
  }
  /**
   * Drizzle calls `query(config, values)` and awaits the promise form only. Once the connection
   * failed or stopped answering, every later query (Drizzle's rollback) fails at once.
   */
  async query(config: QueryConfig, values?: unknown[]): Promise<QueryResult> {
    if (!this.#client) {
      throw new Error('This tx handle was used after its withTenant() (or other wrapper) ended');
    }
    if (this.#failure) throw this.#failure;
    const began = performance.now();
    const seen = (rows?: number) => {
      this.#observer?.queried({
        ...statementFacts(config.text),
        ms: performance.now() - began,
        ...(rows === undefined ? {} : { rows }),
      });
    };
    try {
      const result = await this.#client.query(config, values);
      seen(result.rowCount ?? 0);
      return result;
    } catch (err) {
      seen();
      const named = namedFailure(err);
      if (named !== err && named instanceof Error) {
        this.#failure = named;
        this.#onFailure(named);
      }
      throw named;
    }
  }
  close(): void {
    this.#client = undefined;
  }
}

/** The login roles application code may use (ADR-0043, ADR-0063), and the factory for each. */
export type ApplicationRole = 'shifa_app' | 'shifa_auth' | 'shifa_platform' | 'shifa_patient';
const FACTORY: Record<ApplicationRole, string> = {
  shifa_app: 'createDb()',
  shifa_auth: 'createAuthDb()',
  shifa_platform: 'createPlatformDb()',
  shifa_patient: 'createPatientDb()',
};

const verified = new WeakMap<PoolClient, ApplicationRole>();

/**
 * Each pool connects as exactly its own role. FORCE RLS does not bind superusers, BYPASSRLS
 * roles or table owners: refuse them, and any role that is a member of another role (SET ROLE
 * could reach the owner or a superuser).
 */
async function assertApplicationRole(client: PoolClient, role: ApplicationRole): Promise<void> {
  if (verified.get(client) === role) return;
  const { rows } = await client.query<{ unsafe: boolean }>(
    `SELECT r.rolname <> $1 OR r.rolsuper OR r.rolbypassrls
            OR EXISTS (SELECT 1 FROM pg_class c WHERE c.relowner = r.oid)
            OR EXISTS (SELECT 1 FROM pg_auth_members m WHERE m.member = r.oid) AS unsafe
       FROM pg_roles r WHERE r.rolname = current_user`,
    [role],
  );
  if (rows[0]?.unsafe !== false) {
    throw new Error(
      `${FACTORY[role]} must connect as the application role ${role}: this role is another ` +
        'one, superuser, bypasses RLS, owns tables or is a member of another role',
    );
  }
  verified.set(client, role);
}

/**
 * Runs `setup` then `fn` in one transaction as `role`; the handle dies when it ends. `readOnly`
 * opens it `READ ONLY` (a support session, A-02-05): PostgreSQL refuses every write in it.
 * `snapshot` opens it `REPEATABLE READ`: one snapshot for every statement of a read.
 */
export async function runScoped<T>(
  pool: Pool,
  role: ApplicationRole,
  setup: SQL,
  fn: (tx: Tx) => Promise<T>,
  { readOnly = false, snapshot = false }: { readOnly?: boolean; snapshot?: boolean } = {},
): Promise<T> {
  const observer = observerOf(pool);
  const asked = performance.now();
  const client = await pool
    .connect()
    .catch((err: unknown) => {
      throw namedFailure(err);
    })
    .finally(() => {
      observer?.waited(performance.now() - asked);
    });
  let broken: unknown;
  const onError = (err: Error) => {
    broken ??= err;
  };
  client.on('error', onError);
  const scoped = new ScopedConnection(
    client,
    (err) => {
      broken ??= err;
    },
    observer,
  );
  try {
    await assertApplicationRole(client, role);
    const db = drizzle({ client: scoped as unknown as PoolClient, paramsInErrors: false });
    return await withoutQueryParams(() =>
      db.transaction(
        async (tx) => {
          await tx.execute(setup);
          return fn(tx as unknown as Tx);
        },
        readOnly || snapshot
          ? {
              ...(readOnly ? { accessMode: 'read only' as const } : {}),
              ...(snapshot ? { isolationLevel: 'repeatable read' as const } : {}),
            }
          : undefined,
      ),
    );
  } catch (err) {
    // Drizzle already rolled back; if the connection cannot even do that, destroy it. One that
    // failed is not asked: a server that stopped answering would hold the request again.
    const named = namedFailure(err);
    if (named !== err) broken ??= err;
    if (broken === undefined) {
      await client.query('ROLLBACK').catch((e: unknown) => {
        broken ??= e;
      });
    }
    throw named;
  } finally {
    scoped.close();
    client.off('error', onError);
    client.release(broken instanceof Error ? broken : undefined);
  }
}
