// The change counter's reads (spec A-05 criterion 21; slice A-05-08): the clinic's counter and the
// highest number pruned, the changes of a branch's day (and every chart change) after a cursor,
// and the prune of changes older than `keepHours`. The cursor is `<date>.<branch>.<number>`: a
// device's store is one branch's one day, so a cursor of another day or branch answers 410.
// Numbers follow commit order (the commit-time triggers of the day's tables, migration
// a05_offline_changes_policies): a number read as the counter's value is visible with every
// smaller one, so the changes up to it are complete.
import { OFFLINE_RULES } from '@shifa/contracts';
import { offlineChange, offlineCounter, type Tx } from '@shifa/db';
import { and, asc, eq, gt, isNull, lt, lte, max, or, sql } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';

export interface Cursor {
  date: string;
  branchId: string;
  seq: number;
  /** What the branch said when the snapshot was taken (`voiceMark`, A-10-03): `.v…`; none: off. */
  voice?: string | null | undefined;
  /** The snapshot carried a billing block (A-06-08): `.b` at the end. */
  billing?: boolean | undefined;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const cursorTooOld = () => new ApiError(410, 'cursor_too_old');

export const formatCursor = (c: Cursor): string =>
  [
    c.date,
    c.branchId,
    String(c.seq),
    ...(c.voice ? [`v${c.voice}`] : []),
    ...(c.billing ? ['b'] : []),
  ].join('.');

/** The cursor's parts, or 410 for anything the server never wrote. */
export function parseCursor(value: string): Cursor {
  const [date = '', branchId = '', seq = '', ...flags] = value.split('.');
  const [, voice, billing] = /^(?:v([0-9a-f]{12}))?\.?(b)?$/.exec(flags.join('.')) ?? [];
  const cursor = {
    date,
    branchId,
    seq: Number(seq),
    voice: voice ?? null,
    billing: billing === 'b',
  };
  if (
    !DATE.test(date) ||
    !UUID.test(branchId) ||
    !/^\d{1,15}$/.test(seq) ||
    formatCursor(cursor) !== value
  ) {
    throw cursorTooOld();
  }
  return cursor;
}

/** The clinic's counter: the last number given and the highest pruned (0 and 0 before any). */
export async function counterOf(tx: Tx): Promise<{ value: number; prunedThrough: number }> {
  const [row] = await tx
    .select({ value: offlineCounter.value, prunedThrough: offlineCounter.prunedThrough })
    .from(offlineCounter);
  return row ?? { value: 0, prunedThrough: 0 };
}

export interface ChangeRow {
  seq: number;
  entity: (typeof offlineChange.$inferSelect)['entity'];
  entityId: string;
}

/**
 * The branch's changes of `date` and every chart change after `since` up to `upTo`, in number
 * order, at most `changesMax`; `last` is the cursor's next number (`upTo` unless cut short).
 */
export async function changesAfter(
  tx: Tx,
  branchId: string,
  date: string,
  since: number,
  upTo: number,
): Promise<{ rows: ChangeRow[]; last: number; more: boolean }> {
  const limit = OFFLINE_RULES.changesMax;
  const rows = await tx
    .select({
      seq: offlineChange.seq,
      entity: offlineChange.entity,
      entityId: offlineChange.entityId,
    })
    .from(offlineChange)
    .where(
      and(
        gt(offlineChange.seq, since),
        lte(offlineChange.seq, upTo),
        or(
          and(eq(offlineChange.branchId, branchId), eq(offlineChange.changeDate, date)),
          isNull(offlineChange.branchId),
        ),
      ),
    )
    .orderBy(asc(offlineChange.seq))
    .limit(limit + 1);
  if (rows.length <= limit) return { rows, last: upTo, more: false };
  const kept = rows.slice(0, limit);
  return { rows: kept, last: kept.at(-1)?.seq ?? since, more: true };
}

/**
 * Deletes the clinic's changes older than `keepHours` before `now` and moves `pruned_through` to
 * the highest number deleted (a cursor below it then answers 410). In its own short transaction:
 * the counter's row lock is held only for this.
 */
export async function pruneChanges(tx: Tx, now: Date): Promise<void> {
  const cutoff = new Date(now.getTime() - OFFLINE_RULES.keepHours * 3_600_000);
  const [gone] = await tx
    .select({ top: max(offlineChange.seq) })
    .from(offlineChange)
    .where(lt(offlineChange.createdAt, cutoff));
  const top = gone?.top ?? null;
  if (top === null) return;
  await tx.delete(offlineChange).where(lte(offlineChange.seq, top));
  await tx
    .update(offlineCounter)
    .set({ prunedThrough: sql`greatest(${offlineCounter.prunedThrough}, ${top})` });
}
