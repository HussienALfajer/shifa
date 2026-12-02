// The realtime relay's side of the outbox (A-05-05, ADR-0015): lease due signals across clinics,
// delete the published ones, re-time the failed ones. Each call is one statement on shifa_app's
// pool with every `app.*` setting cleared, through the SECURITY DEFINER functions of
// 20261202104957_a05_realtime_outbox_policies (owned by the NOLOGIN role shifa_realtime): no
// BYPASSRLS role and no second pool (ADR-0043). A payload holds ids, numbers and kinds only.
import { sql } from 'drizzle-orm';
import { type ShifaDb, withoutContext } from './client.ts';
import { assertUuid } from './context.ts';

export interface OutboxRow {
  /** uuidv7: ordered by time of writing. */
  id: string;
  channel: string;
  payload: Record<string, unknown>;
  createdAt: Date;
  /** Publish attempts including this one. */
  attempts: number;
}

const idArray = (ids: readonly string[]) => {
  for (const id of ids) assertUuid('outbox id', id);
  return `{${ids.join(',')}}`;
};

/** Up to `batch` due signals of every clinic, in id order, leased for `leaseMs`. */
export async function claimSignals(
  db: ShifaDb,
  batch: number,
  leaseMs: number,
): Promise<OutboxRow[]> {
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{
      id: string;
      channel: string;
      payload: Record<string, unknown>;
      created_at: Date | string;
      attempts: number;
    }>(sql`select id::text as id, channel, payload, created_at, attempts
             from realtime_outbox_claim(${batch}::integer, ${leaseMs}::integer)`),
  );
  return rows
    .map((r) => ({
      id: r.id,
      channel: r.channel,
      payload: r.payload,
      createdAt: new Date(r.created_at),
      attempts: r.attempts,
    }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Deletes signals once published (or dropped as too old); how many were deleted. */
export async function signalsDone(db: ShifaDb, ids: readonly string[]): Promise<number> {
  if (ids.length === 0) return 0;
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ n: number }>(sql`select realtime_outbox_done(${idArray(ids)}::uuid[]) as n`),
  );
  return rows[0]?.n ?? 0;
}

/** How many signals wait across clinics and the oldest one's age in seconds (metrics). */
export async function signalBacklog(
  db: ShifaDb,
): Promise<{ pending: number; oldestSeconds: number }> {
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ pending: number; oldest_seconds: number }>(
      sql`select pending, oldest_seconds from realtime_outbox_backlog()`,
    ),
  );
  return { pending: rows[0]?.pending ?? 0, oldestSeconds: rows[0]?.oldest_seconds ?? 0 };
}

/** Makes failed signals due again after their back-off (1 s doubling to 30 s). */
export async function retrySignals(db: ShifaDb, ids: readonly string[]): Promise<number> {
  if (ids.length === 0) return 0;
  const { rows } = await withoutContext(db, (tx) =>
    tx.execute<{ n: number }>(sql`select realtime_outbox_retry(${idArray(ids)}::uuid[]) as n`),
  );
  return rows[0]?.n ?? 0;
}
