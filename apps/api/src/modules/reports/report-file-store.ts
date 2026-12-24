// The rows of the reports asked for as files (slice A-12-03): every statement about `report_file`.
import {
  REPORT_FILE_LIMITS,
  type ReportFile,
  type ReportFilters,
  type ReportKey,
  type ReportQuery,
} from '@shifa/contracts';
import { reportFile, type Tx } from '@shifa/db';
import { and, asc, desc, eq, gt, gte, lte, min, or, sql } from 'drizzle-orm';

export type ReportFileRow = typeof reportFile.$inferSelect;

const HOUR_MS = 3_600_000;
/** Tried so many times, then `failed`. */
export const TRIES = 3;
/** The line of a file stays as long again once the file is gone, or was never made. */
export const lineUntil = (gone: Date): Date =>
  new Date(gone.getTime() + REPORT_FILE_LIMITS.hours * HOUR_MS);
export const fileUntil = lineUntil;

export const reportFileView = (row: ReportFileRow, now: Date): ReportFile => ({
  id: row.id,
  reportKey: row.reportKey as ReportKey,
  format: row.format,
  filters: row.filters as ReportFilters,
  // Gone for its maker when its time is over, whether or not a run has deleted it yet.
  state: row.state === 'ready' && row.expiresAt && row.expiresAt <= now ? 'expired' : row.state,
  rows: row.rows,
  bytes: row.bytes,
  createdAt: row.createdAt.toISOString(),
  expiresAt: row.expiresAt?.toISOString() ?? null,
});

/** The filters as they were used, asked for again: the same days, whatever day it is by then. */
export function queryOf(row: ReportFileRow): ReportQuery {
  const f = row.filters as ReportFilters;
  const list = (ids: readonly string[]) => (ids.length > 0 ? ids.join(',') : undefined);
  return {
    ...(f.from !== null && f.to !== null ? { period: 'custom', from: f.from, to: f.to } : {}),
    branchIds: list(f.branchIds),
    memberIds: list(f.memberIds),
    currency: f.currency,
    ...(f.groupBy === null ? {} : { groupBy: f.groupBy }),
    ...(f.basis === null ? {} : { basis: f.basis }),
  };
}

/** One member's requests one at a time until commit, so the limit of those on their way holds. */
export async function lockMaker(tx: Tx, userId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`report-files:${userId}`}, 0))`,
  );
}

export async function fileOfCommand(tx: Tx, commandId: string): Promise<ReportFileRow | null> {
  const [row] = await tx.select().from(reportFile).where(eq(reportFile.commandId, commandId));
  return row ?? null;
}

export function preparingOf(tx: Tx, userId: string): Promise<number> {
  return tx.$count(
    reportFile,
    and(eq(reportFile.createdBy, userId), eq(reportFile.state, 'preparing')),
  );
}

export async function insertReportFile(
  tx: Tx,
  values: typeof reportFile.$inferInsert,
): Promise<ReportFileRow> {
  const [row] = await tx.insert(reportFile).values(values).returning();
  if (!row) throw new Error('report file not written');
  return row;
}

/** A line whose day is over is gone, whether or not a run has removed it yet. */
const stands = (now: Date) => {
  const before = new Date(now.getTime() - REPORT_FILE_LIMITS.hours * HOUR_MS);
  return or(
    eq(reportFile.state, 'preparing'),
    and(eq(reportFile.state, 'failed'), gt(reportFile.createdAt, before)),
    gt(reportFile.expiresAt, before),
  );
};

/** The member's own, newest first. */
export const filesOf = (tx: Tx, userId: string, now: Date): Promise<ReportFileRow[]> =>
  tx
    .select()
    .from(reportFile)
    .where(and(eq(reportFile.createdBy, userId), stands(now)))
    .orderBy(desc(reportFile.createdAt), desc(reportFile.id));

export async function ownFile(
  tx: Tx,
  userId: string,
  id: string,
  now: Date,
): Promise<ReportFileRow | null> {
  const [row] = await tx
    .select()
    .from(reportFile)
    .where(and(eq(reportFile.id, id), eq(reportFile.createdBy, userId), stands(now)));
  return row ?? null;
}

/**
 * Takes the oldest file due, until `until`: another process leaves it alone meanwhile. One whose
 * last try never came back (the process ended in it) has failed: it is not tried for ever.
 */
export async function claimFile(
  tx: Tx,
  { at, until }: { at: Date; until: Date },
): Promise<ReportFileRow | null> {
  const isDue = and(eq(reportFile.state, 'preparing'), lte(reportFile.nextAttemptAt, at));
  await tx
    .update(reportFile)
    .set({ state: 'failed' })
    .where(and(isDue, gte(reportFile.attempts, TRIES)));
  const [due] = await tx
    .select({ id: reportFile.id, attempts: reportFile.attempts })
    .from(reportFile)
    .where(isDue)
    .orderBy(asc(reportFile.nextAttemptAt), asc(reportFile.id))
    .limit(1)
    .for('update', { skipLocked: true });
  if (!due) return null;
  const [row] = await tx
    .update(reportFile)
    .set({ attempts: due.attempts + 1, nextAttemptAt: until })
    .where(eq(reportFile.id, due.id))
    .returning();
  return row ?? null;
}

/** This try of it, while nobody else has taken or ended it. */
const thisTry = ({ id, attempts }: ReportFileRow) =>
  and(eq(reportFile.id, id), eq(reportFile.state, 'preparing'), eq(reportFile.attempts, attempts));

export async function fileReady(
  tx: Tx,
  row: ReportFileRow,
  { fileId, bytes, expiresAt }: { fileId: string; bytes: number; expiresAt: Date },
): Promise<boolean> {
  const done = await tx
    .update(reportFile)
    .set({ state: 'ready', fileId, bytes, expiresAt })
    .where(thisTry(row))
    .returning({ id: reportFile.id });
  return done.length === 1;
}

/** Tried again at `next`; `failed` after the last try. */
export async function putOff(tx: Tx, row: ReportFileRow, next: Date): Promise<void> {
  await tx
    .update(reportFile)
    .set(row.attempts >= TRIES ? { state: 'failed' } : { nextAttemptAt: next })
    .where(thisTry(row));
}

/** The files whose day is over, with their bytes still stored. */
export const filesOver = (tx: Tx, now: Date): Promise<ReportFileRow[]> =>
  tx
    .select()
    .from(reportFile)
    .where(and(eq(reportFile.state, 'ready'), lte(reportFile.expiresAt, now)));

export async function fileGone(tx: Tx, id: string): Promise<void> {
  await tx
    .update(reportFile)
    .set({ state: 'expired', fileId: null })
    .where(and(eq(reportFile.id, id), eq(reportFile.state, 'ready')));
}

/** The lines whose day is over too. */
export async function dropLines(tx: Tx, now: Date): Promise<void> {
  const before = new Date(now.getTime() - REPORT_FILE_LIMITS.hours * HOUR_MS);
  await tx
    .delete(reportFile)
    .where(
      or(
        and(eq(reportFile.state, 'failed'), lte(reportFile.createdAt, before)),
        and(eq(reportFile.state, 'expired'), lte(reportFile.expiresAt, before)),
      ),
    );
}

/** When the clinic's files next need something: a try, a file or a line to remove. */
export async function nextFileAt(tx: Tx): Promise<Date | null> {
  const rows = await tx
    .select({
      state: reportFile.state,
      attempt: min(reportFile.nextAttemptAt),
      expires: min(reportFile.expiresAt),
      created: min(reportFile.createdAt),
    })
    .from(reportFile)
    .groupBy(reportFile.state);
  const times = rows.flatMap((r) => {
    if (r.state === 'preparing') return r.attempt ?? [];
    if (r.state === 'ready') return r.expires ?? [];
    const gone = r.state === 'failed' ? r.created : r.expires;
    return gone ? lineUntil(gone) : [];
  });
  return times.length === 0 ? null : new Date(Math.min(...times.map((t) => t.getTime())));
}
