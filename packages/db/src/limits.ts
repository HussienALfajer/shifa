// How long the database may hold a request (OD-243). Without limits one locked table or a stalled
// server keeps every connection of a pool busy, and every clinic waits. The server's limits are set
// inside each transaction (`contextSetup()`), so they hold behind PgBouncer; the driver's cover a
// server that no longer answers at all. In order, so the more precise error comes first: a lock,
// a statement, the driver, then the browser's own limit (15 s, `@shifa/web-shell` `deadline.ts`).

/** Waiting for one lock (a row, a table, an advisory lock): SQLSTATE 55P03 after it. */
export const LOCK_TIMEOUT_MS = 3_000;
/** One statement, lock waits included: SQLSTATE 57014. A read with its own lower limit sets it. */
export const STATEMENT_TIMEOUT_MS = 8_000;
/** A transaction left open and idle (its process gone): the server ends it (ADR-0030). */
export const IDLE_IN_TRANSACTION_MS = 15_000;
/** The driver's wait for one answer; past it the connection is destroyed. */
export const QUERY_TIMEOUT_MS = 10_000;
/** A migration waiting for a lock: it fails and rolls back rather than queue every query behind it. */
export const MIGRATION_LOCK_TIMEOUT_MS = 5_000;

/** The database could not be reached or stopped answering; the work may be tried again. */
export class DatabaseUnavailableError extends Error {
  override name = 'DatabaseUnavailableError';
  constructor(cause: unknown) {
    super('the database is not reachable or stopped answering', { cause });
  }
}

/** What `pg` and `pg-pool` say, without any code, when the connection itself failed. */
const CONNECTION_FAILURES = [
  'Query read timeout',
  'timeout exceeded when trying to connect',
  'Connection terminated',
  'Client has encountered a connection error',
  'Client was closed',
];

/** `err` as a `DatabaseUnavailableError` when the connection failed, else `err` itself. */
export function namedFailure(err: unknown): unknown {
  if (!(err instanceof Error) || 'code' in err) return err;
  return CONNECTION_FAILURES.some((text) => err.message.startsWith(text))
    ? new DatabaseUnavailableError(err)
    : err;
}
