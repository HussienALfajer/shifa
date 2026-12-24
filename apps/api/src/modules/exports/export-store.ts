// The rows of the clinic's full exports (slice A-12-04): every statement about `clinic_export` and
// `clinic_export_part`. A run is known by `run_id`: what it writes counts only while the row still
// names it, so a run that was stopped, deleted or replaced changes nothing any more.
import { CLINIC_EXPORT_RULES } from '@shifa/contracts';
import { clinicExport, clinicExportPart, membership, roleAssignment, type Tx } from '@shifa/db';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  min,
  ne,
  not,
  sql,
} from 'drizzle-orm';
import type { ExportPartKey } from '../files/index.ts';
import { addDays, damascusDay } from '../usage/index.ts';

export type ExportRow = typeof clinicExport.$inferSelect;
export type PartRow = typeof clinicExportPart.$inferSelect;
export type Run = Pick<ExportRow, 'id' | 'runId'>;

/** A run renews its lease a few times in this; past it, its process is gone. */
export const LEASE_MS = 60_000;
/** The owners' list goes back so far. */
const LOG_LINES = 50;
/** A notice nobody put away stops showing. */
const NOTICE_DAYS = 30;
const DAY_MS = 24 * 3_600_000;

const LIVE = ['waiting', 'running'] as const;
/** Nothing of them stays in the storage. */
const OVER = ['stopped', 'failed', 'deleted', 'expired'] as const;
export const leaseFrom = (now: Date): Date => new Date(now.getTime() + LEASE_MS);
export const readyUntil = (now: Date): Date =>
  new Date(now.getTime() + CLINIC_EXPORT_RULES.hours * 3_600_000);

/** What a row says now: the one whose process is gone has stopped, whether or not it was noted. */
export function stateNow(row: ExportRow, now: Date): ExportRow['state'] {
  if (row.leaseUntil !== null && row.leaseUntil <= now) return 'stopped';
  if (row.state === 'ready' && row.expiresAt !== null && row.expiresAt <= now) return 'expired';
  return row.state;
}

/** Of a stopped one: it may still begin again without a fresh proof. */
export const restartable = (row: ExportRow, now: Date): boolean =>
  now.getTime() < row.startedAt.getTime() + CLINIC_EXPORT_RULES.restartHours * 3_600_000;

/** The clinic's exports change one at a time until commit. */
export async function lockExports(tx: Tx, tenantId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`clinic-export:${tenantId}`}, 0))`,
  );
}

/** One export of the platform takes its turn at a time. */
export async function lockTurn(tx: Tx): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('clinic-export-turn', 0))`);
}

export async function findExport(tx: Tx, id: string): Promise<ExportRow | null> {
  const [row] = await tx.select().from(clinicExport).where(eq(clinicExport.id, id));
  return row ?? null;
}

export async function exportOfCommand(tx: Tx, commandId: string): Promise<ExportRow | null> {
  const [row] = await tx.select().from(clinicExport).where(eq(clinicExport.commandId, commandId));
  return row ?? null;
}

/** Newest first. */
export const latestExports = (tx: Tx): Promise<ExportRow[]> =>
  tx
    .select()
    .from(clinicExport)
    .orderBy(desc(clinicExport.startedAt), desc(clinicExport.id))
    .limit(LOG_LINES);

export const partsOf = (tx: Tx, ids: readonly string[]): Promise<PartRow[]> =>
  ids.length === 0
    ? Promise.resolve([])
    : tx
        .select()
        .from(clinicExportPart)
        .where(inArray(clinicExportPart.exportId, [...ids]))
        .orderBy(asc(clinicExportPart.exportId), asc(clinicExportPart.n));

/** The start of a day in Damascus; the clocks there have not changed since 2022. */
const startOf = (day: string): Date => new Date(`${day}T00:00:00+03:00`);

/** When another may start: null for now, else tomorrow, since today's was made (OD-273). */
export async function nextAllowedAt(tx: Tx, now: Date): Promise<Date | null> {
  const today = damascusDay(now);
  const [made] = await tx
    .select({ id: clinicExport.id })
    .from(clinicExport)
    .where(
      and(
        // One that stopped, failed or was given up was never ready, and does not count; one begun
        // again counts on that day.
        isNotNull(clinicExport.readyAt),
        gte(clinicExport.queuedAt, startOf(today)),
      ),
    )
    .limit(1);
  return made ? startOf(addDays(today, 1)) : null;
}

export async function insertExport(
  tx: Tx,
  values: typeof clinicExport.$inferInsert,
): Promise<ExportRow> {
  const [row] = await tx.insert(clinicExport).values(values).returning();
  if (!row) throw new Error('the export was not written');
  return row;
}

/** Those whose process is gone are noted as stopped, and what they left is to be removed. */
export async function noteStopped(tx: Tx, now: Date): Promise<void> {
  await tx
    .update(clinicExport)
    .set({ state: 'stopped', leaseUntil: null, step: null, purgeOwed: true })
    .where(and(inArray(clinicExport.state, [...LIVE]), lte(clinicExport.leaseUntil, now)));
}

/** Ready ones whose 72 hours are over. */
export async function noteExpired(tx: Tx, now: Date): Promise<ExportRow[]> {
  return tx
    .update(clinicExport)
    .set({ state: 'expired', endedAt: now, purgeOwed: true })
    .where(and(eq(clinicExport.state, 'ready'), lte(clinicExport.expiresAt, now)))
    .returning();
}

/** A run whose lease is over is one no more: its place in the line may be another's by now. */
const thisRun = ({ id, runId }: Run, now: Date) =>
  and(
    eq(clinicExport.id, id),
    eq(clinicExport.runId, runId),
    inArray(clinicExport.state, [...LIVE]),
    gt(clinicExport.leaseUntil, now),
  );

type Change = Partial<
  Pick<
    ExportRow,
    | 'state'
    | 'leaseUntil'
    | 'step'
    | 'progressPct'
    | 'done'
    | 'total'
    | 'readyAt'
    | 'expiresAt'
    | 'endedAt'
    | 'purgeOwed'
  >
>;

/** Writes `change` for the run; false when the export is no longer that run's. */
export async function changeRun(tx: Tx, run: Run, change: Change, now: Date): Promise<boolean> {
  const done = await tx
    .update(clinicExport)
    .set(change)
    .where(thisRun(run, now))
    .returning({ id: clinicExport.id });
  return done.length === 1;
}

/** A new run of a stopped export, from the beginning; the other owners are told again. */
export async function runAgain(tx: Tx, id: string, runId: string, now: Date): Promise<ExportRow> {
  const [row] = await tx
    .update(clinicExport)
    .set({
      state: 'waiting',
      runId,
      queuedAt: now,
      leaseUntil: leaseFrom(now),
      step: null,
      progressPct: 0,
      done: 0,
      total: 0,
      dismissedBy: [],
    })
    .where(and(eq(clinicExport.id, id), eq(clinicExport.state, 'stopped')))
    .returning();
  if (!row) throw new Error('the export is not stopped');
  return row;
}

/** `by` null: nobody asked (the starter's role ended). */
export async function noteDeleted(tx: Tx, id: string, by: string | null, now: Date) {
  const [row] = await tx
    .update(clinicExport)
    .set({
      state: 'deleted',
      leaseUntil: null,
      step: null,
      endedAt: now,
      endedBy: by,
      purgeOwed: true,
    })
    .where(
      and(
        eq(clinicExport.id, id),
        not(inArray(clinicExport.state, ['deleted', 'expired', 'failed'])),
      ),
    )
    .returning();
  return row ?? null;
}

/** Holds the row of a run that is still one until commit; false when it is over. */
async function holdRun(tx: Tx, run: Run, now: Date): Promise<boolean> {
  const held = await tx
    .select({ id: clinicExport.id })
    .from(clinicExport)
    .where(thisRun(run, now))
    .for('no key update');
  return held.length === 1;
}

/** A part's row before its first byte; false when the run is over. Asked twice, it is one row. */
export async function beginPart(
  tx: Tx,
  row: Run & Pick<ExportRow, 'tenantId'>,
  part: ExportPartKey,
  n: number,
  now: Date,
): Promise<boolean> {
  if (!(await holdRun(tx, row, now))) return false;
  const { id, tenantId } = row;
  await tx
    .insert(clinicExportPart)
    .values({ tenantId, exportId: id, n, createdAt: now, ...part })
    .onConflictDoNothing({ target: [clinicExportPart.tenantId, clinicExportPart.id] });
  return true;
}

/** The part is whole; false when its row is gone. */
export async function endPart(
  tx: Tx,
  id: string,
  done: { bytes: number; sha256: string },
): Promise<boolean> {
  const ended = await tx
    .update(clinicExportPart)
    .set(done)
    .where(eq(clinicExportPart.id, id))
    .returning({ id: clinicExportPart.id });
  return ended.length === 1;
}

/** What a run finds of the runs and tries before it; null when it is over itself. */
export const leftBefore = async (tx: Tx, run: Run, now: Date): Promise<PartRow[] | null> =>
  (await holdRun(tx, run, now)) ? partsOf(tx, [run.id]) : null;

/**
 * The parts of an export that is over or stopped, as long as it still is: one begun again since has
 * another run, whose parts are not these.
 */
export async function partsLeft(tx: Tx, { id, runId }: Run): Promise<PartRow[]> {
  const over = await tx
    .select({ id: clinicExport.id })
    .from(clinicExport)
    .where(
      and(
        eq(clinicExport.id, id),
        eq(clinicExport.runId, runId),
        inArray(clinicExport.state, [...OVER]),
      ),
    )
    .for('no key update');
  return over.length === 1 ? partsOf(tx, [id]) : [];
}

/** The exports whose bytes may still be stored though they are over or stopped. */
export const owedPurge = (tx: Tx): Promise<ExportRow[]> =>
  tx
    .select()
    .from(clinicExport)
    .where(and(eq(clinicExport.purgeOwed, true), inArray(clinicExport.state, [...OVER])));

/**
 * The bytes of these parts are gone: the line of a part that was ready stays without its key, one of
 * an export that never was ready goes.
 */
export async function partsGone(tx: Tx, ids: readonly string[], keep: boolean): Promise<void> {
  if (ids.length === 0) return;
  const these = inArray(clinicExportPart.id, [...ids]);
  if (keep) await tx.update(clinicExportPart).set({ wrappedKey: null }).where(these);
  else await tx.delete(clinicExportPart).where(these);
}

export async function purged(tx: Tx, id: string): Promise<void> {
  await tx
    .update(clinicExport)
    .set({ purgeOwed: false })
    .where(
      and(
        eq(clinicExport.id, id),
        not(inArray(clinicExport.state, [...LIVE])),
        sql`not exists (select 1 from ${clinicExportPart}
                         where ${clinicExportPart.exportId} = ${id}
                           and ${clinicExportPart.wrappedKey} is not null)`,
      ),
    );
}

/** The first link to a part: false when one was given before. */
export async function noteDownloaded(tx: Tx, partId: string, now: Date): Promise<boolean> {
  const first = await tx
    .update(clinicExportPart)
    .set({ downloadedAt: now })
    .where(and(eq(clinicExportPart.id, partId), isNull(clinicExportPart.downloadedAt)))
    .returning({ id: clinicExportPart.id });
  return first.length === 1;
}

export async function partWithExport(tx: Tx, partId: string) {
  const [found] = await tx
    .select({ part: clinicExportPart, row: clinicExport })
    .from(clinicExportPart)
    .innerJoin(
      clinicExport,
      and(
        eq(clinicExport.tenantId, clinicExportPart.tenantId),
        eq(clinicExport.id, clinicExportPart.exportId),
      ),
    )
    .where(eq(clinicExportPart.id, partId));
  return found ?? null;
}

/** Whether the person still owns the clinic. */
export async function stillOwner(tx: Tx, userId: string): Promise<boolean> {
  const [role] = await tx
    .select({ id: roleAssignment.id })
    .from(roleAssignment)
    .innerJoin(
      membership,
      and(
        eq(membership.tenantId, roleAssignment.tenantId),
        eq(membership.id, roleAssignment.membershipId),
      ),
    )
    .where(
      and(
        eq(membership.userId, userId),
        eq(membership.status, 'active'),
        eq(roleAssignment.role, 'owner'),
        isNull(roleAssignment.branchId),
      ),
    );
  return role !== undefined;
}

/** The members behind user ids: their id in the team and their name. */
export async function people(
  tx: Tx,
  userIds: readonly (string | null)[],
): Promise<Map<string, { memberId: string; name: string }>> {
  const ids = [...new Set(userIds.filter((id) => id !== null))];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ userId: membership.userId, memberId: membership.id, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.userId, ids));
  return new Map(
    rows.flatMap(({ userId, ...who }) => (userId === null ? [] : [[userId, who] as const])),
  );
}

/** What `userId` was not yet told of or did not put away: exports others started since they joined. */
export async function noticesFor(tx: Tx, userId: string, now: Date): Promise<ExportRow[]> {
  const rows = await tx
    .select({ row: clinicExport })
    .from(clinicExport)
    .innerJoin(membership, eq(membership.tenantId, clinicExport.tenantId))
    .where(
      and(
        eq(membership.userId, userId),
        ne(clinicExport.startedBy, userId),
        gt(clinicExport.startedAt, new Date(now.getTime() - NOTICE_DAYS * DAY_MS)),
        gt(clinicExport.startedAt, membership.createdAt),
        not(sql`${userId}::uuid = any(${clinicExport.dismissedBy})`),
      ),
    )
    .orderBy(desc(clinicExport.startedAt), desc(clinicExport.id));
  return rows.map(({ row }) => row);
}

export async function dismissNotice(tx: Tx, id: string, userId: string): Promise<boolean> {
  const found = await tx
    .update(clinicExport)
    .set({
      dismissedBy: sql`case when ${userId}::uuid = any(${clinicExport.dismissedBy})
                            then ${clinicExport.dismissedBy}
                            else array_append(${clinicExport.dismissedBy}, ${userId}::uuid) end`,
    })
    .where(and(eq(clinicExport.id, id), ne(clinicExport.startedBy, userId)))
    .returning({ id: clinicExport.id });
  return found.length === 1;
}

/** When the clinic's exports next need something; `retryAt` for bytes that could not be removed. */
export async function nextDueAt(tx: Tx, retryAt: Date): Promise<Date | null> {
  const [due] = await tx
    .select({
      lease: min(clinicExport.leaseUntil),
      over: sql`min(${clinicExport.expiresAt}) filter (where ${clinicExport.state} = 'ready')`.mapWith(
        clinicExport.expiresAt,
      ),
      owed: sql<boolean | null>`bool_or(${clinicExport.purgeOwed}
                                        and ${clinicExport.leaseUntil} is null)`,
    })
    .from(clinicExport);
  const times = [due?.lease, due?.over, due?.owed ? retryAt : null].filter(
    (t) => t instanceof Date,
  );
  return times.length === 0 ? null : new Date(Math.min(...times.map((t) => t.getTime())));
}
