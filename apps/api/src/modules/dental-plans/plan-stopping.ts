// A plan stopped, or some of its treatments taken off it (spec B-02a criterion 10; B-02b criterion 17),
// as the dentist's stop and the one that reduces invoices both write it: what they are of is theirs.
import { NotFoundException } from '@nestjs/common';
import type { Tx } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
import { conflict } from './plan-checks.ts';
import { reconciled } from './plan-lines.ts';
import type { PlanNow } from './plan-state.ts';
import { changeItems, changePlan } from './plans-store.ts';

interface Stopping {
  readonly tx: Tx;
  readonly at: Date;
  readonly userId: string;
  readonly reason: string;
}
type Told = Readonly<Record<string, string | number | boolean | readonly string[]>>;

/** 404 for one that is not of the plan, 409 `item_done` with those done, `stale` for one off it. */
export function assertStoppable({ kept: { items } }: PlanNow, ids: readonly string[]): void {
  const asked = ids.map((id) => {
    const item = items.find((i) => i.id === id && i.droppedAt === null);
    if (!item) throw new NotFoundException();
    return item;
  });
  const done = asked.filter((i) => i.doneOn !== null).map((i) => i.id);
  if (done.length > 0) throw conflict('item_done', { itemIds: done });
  if (asked.some((i) => i.cancelledAt !== null)) throw new ApiError(409, 'stale');
}

/** For its audit row. */
export async function stopWhole(
  { tx, at, userId, reason }: Stopping,
  { kept: { row, offer, draft } }: PlanNow,
): Promise<Told> {
  await changePlan(
    tx,
    row,
    at,
    {
      ...{ stoppedAt: at, stoppedBy: userId, stopReason: reason },
      draft: offer ? null : draft,
    },
    { answers: true },
  );
  return { version: row.version + 1, whole: true };
}

export async function takeOff(
  { tx, at, userId, reason }: Stopping,
  { kept: { row, items, draft } }: PlanNow,
  ids: readonly string[],
): Promise<Told> {
  const gone = { cancelledAt: at, cancelledBy: userId, cancelReason: reason };
  await changeItems(tx, row.id, ids, gone);
  const after = items.map((i) => (ids.includes(i.id) ? { ...i, ...gone } : i));
  await changePlan(tx, row, at, { draft: reconciled(draft, items, after) }, { answers: true });
  return {
    ...{ version: row.version + 1, whole: false, treatments: ids.length },
    treatmentIds: ids.slice(0, AUDITED),
  };
}
/** The most ids an audit row names: it holds 1 kB. */
export const AUDITED = 15;
