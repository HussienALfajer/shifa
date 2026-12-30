// The work of a mouth that is accounted for, and what a command of the chart does to it (spec B-02b
// criteria 1, 2, 7, 8; slice B-02-07). A row is one treatment carried out by one command, with the
// records it is made of; a record belongs to one row, so the same work is never charged twice. What
// was taken back is taken off first. Work done again goes back to its row while an invoice still
// charges that; anything else is new, and is charged as `carriedAs` says. Work corrected on the chart is
// new too when it is no longer what it was charged as, or the dentist says so. Pure: commands are decided
// one after the other before any of them is written.
import { type Mouth, unitsWith } from '@shifa/dental-chart';
import {
  type Carried,
  type ChargeAnswer,
  carriedAs,
  countFor,
  fitting,
  type Listed,
  type OpenItem,
  type Sorted,
  sortWork,
} from './charging.ts';
import type { Per } from './treatments.ts';
import { keysOf, placesOf, type Work, type WorkChange, worksIn } from './work.ts';

export interface DeskRow {
  readonly id: string;
  readonly itemId: string | null;
  /** What it is charged as, or would be. */
  readonly serviceId: string | null;
  /** What it is counted by; null: nobody knows yet. */
  readonly per: Per | null;
  readonly units: number;
  /** The records of the work, but not the planned ones it carried out. */
  readonly records: readonly string[];
  readonly planned: readonly string[];
  readonly undone: boolean;
  /** An issued invoice charges it, whatever becomes of the work. */
  readonly stands: boolean;
}
export interface Desk {
  readonly rows: readonly DeskRow[];
  /** The treatments of plans that can be done and those that are. */
  readonly items: readonly (OpenItem & { readonly done: boolean })[];
}
export type DeskAct =
  /** All of the row's work was taken back. */
  | { readonly kind: 'undone'; readonly row: DeskRow }
  /** `row`: as it is now, more or less of it, or done again. */
  | {
      readonly kind: 'changed';
      readonly was: DeskRow;
      readonly row: DeskRow;
      readonly works: readonly Work[];
    }
  | { readonly kind: 'done'; readonly row: DeskRow; readonly carried: Carried };

export interface DeskQuestion {
  /** The treatments whose count is not the planned one, or that were not told apart. */
  readonly sorted: Sorted;
}
export interface DeskAsked {
  readonly answers: readonly ChargeAnswer[] | undefined;
  readonly ask: boolean;
  readonly listed: readonly Listed[];
  readonly newId: () => string;
}

const recordsOf = (works: readonly Work[]) => ({
  records: works.map((w) => w.record.id),
  planned: [...new Set(works.flatMap((w) => w.planned))],
});
const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/** What a command does to the work; `question`: nothing yet, the dentist is asked first. */
export function decideWork(
  desk: Desk,
  { done, undone, altered }: WorkChange,
  after: Pick<Mouth, 'records'>,
  { answers, ask, listed, newId }: DeskAsked,
):
  | { readonly desk: Desk; readonly acts: readonly DeskAct[] }
  | { readonly question: DeskQuestion } {
  const now = worksIn(after);
  const own = (row: DeskRow) => row.records.flatMap((id) => now.get(id) ?? []);
  const gone = new Set(undone);
  /** How many units a row has now, where the dentist said so. */
  const said = new Map<string, number>();
  /** The rows this command changes, with the work that is theirs after it. */
  const changed = new Map<string, Work[]>();
  for (const row of desk.rows) {
    if (row.undone || !row.records.some((id) => gone.has(id))) continue;
    changed.set(
      row.id,
      row.records.filter((id) => !gone.has(id)).flatMap((id) => now.get(id) ?? []),
    );
  }
  /** Corrected, and what it was charged as is not what was done. */
  const other = new Set<DeskRow>();
  for (const row of desk.rows) {
    if (row.undone || changed.has(row.id) || !row.records.some((id) => altered.includes(id))) {
      continue;
    }
    const now = correctedAs(row, own(row), { answers, ask, listed });
    if (now.as === 'other') {
      other.add(row);
      changed.set(row.id, []);
    } else if (now.count !== undefined) {
      changed.set(row.id, own(row));
      said.set(row.id, now.count);
    }
  }
  const waits = (row: DeskRow) => row.undone && row.stands;
  const join = (row: DeskRow, works: readonly Work[]) =>
    changed.set(row.id, [...(changed.get(row.id) ?? (row.undone ? [] : own(row))), ...works]);
  const rows = desk.rows.filter((r) => !other.has(r));
  /** Its own row again, or that of the bridge it is a unit of. */
  const rowOf = (work: Work): DeskRow | undefined => {
    const keys = keysOf(work);
    const beside = unitsWith(after.records, work.record).map((r) => r.id);
    return (
      rows.find(
        (r) =>
          (changed.has(r.id) || waits(r)) &&
          [...r.records, ...r.planned].some((id) => keys.includes(id)),
      ) ?? rows.find((r) => !r.undone && r.records.some((id) => beside.includes(id)))
    );
  };
  const fresh: Work[] = [...other].flatMap(own);
  for (const work of done) {
    const row = rowOf(work);
    if (row) join(row, [work]);
    else fresh.push(work);
  }
  const itemsBack = new Set(
    desk.rows.flatMap((r) => (changed.get(r.id)?.length === 0 ? (r.itemId ?? []) : [])),
  );
  const itemsTaken = new Set(
    desk.rows.flatMap((r) => ((changed.get(r.id)?.length ?? 0) > 0 ? (r.itemId ?? []) : [])),
  );
  const open = desk.items.filter((i) => (!i.done || itemsBack.has(i.id)) && !itemsTaken.has(i.id));
  const sorted = sortWork(placesOf(after, fresh), open);
  const carried = fresh.length === 0 ? [] : carriedAs(sorted, { answers, ask, listed });
  if (carried === null) return { question: { sorted } };
  const acts: DeskAct[] = [];
  const news: DeskAct[] = [];
  for (const one of carried) {
    const back =
      one.as === 'item' ? desk.rows.find((r) => waits(r) && r.itemId === one.item.id) : null;
    if (back) {
      join(back, one.works);
      said.set(back.id, one.count);
      continue;
    }
    const per =
      one.as === 'item'
        ? one.item.per
        : 'serviceId' in one
          ? (listed.find((s) => s.id === one.serviceId)?.treatment.per ?? null)
          : null;
    const row: DeskRow = {
      ...{ id: newId(), itemId: one.as === 'item' ? one.item.id : null, per, units: one.count },
      serviceId: 'serviceId' in one ? one.serviceId : null,
      ...{ ...recordsOf(one.works), undone: false, stands: false },
    };
    news.push({ kind: 'done', row, carried: one });
  }
  for (const was of desk.rows) {
    const works = changed.get(was.id);
    if (!works) continue;
    if (works.length === 0) {
      // Its records are those of the row that takes its place, whatever charges it still.
      const stands = was.stands && !other.has(was);
      acts.push({ kind: 'undone', row: { ...was, undone: true, stands } });
      continue;
    }
    const counted =
      was.per === null ? works.length : countFor({ per: was.per, count: was.units }, works);
    const next = { ...recordsOf(works), units: said.get(was.id) ?? counted, undone: false };
    if (!was.undone && sameIds(was.records, next.records) && was.units === next.units) {
      if (sameIds(was.planned, next.planned)) continue;
    }
    acts.push({ kind: 'changed', was, row: { ...was, ...next }, works });
  }
  acts.push(...news);
  return { desk: applied(desk, acts), acts };
}

/**
 * What a corrected work is now: a plan's treatment is that treatment still, the dentist may say how
 * many of it; any other is what it was charged as while that fits it and nothing else is said, or
 * asked: with several that fit, only the dentist knows which one it became.
 */
function correctedAs(
  { itemId, serviceId }: DeskRow,
  works: readonly Work[],
  { answers, ask, listed }: Omit<DeskAsked, 'newId'>,
): { readonly as: 'same'; readonly count?: number | undefined } | { readonly as: 'other' } {
  if (itemId !== null) {
    return { as: 'same', count: answers?.find((a) => a.planItemId === itemId)?.count };
  }
  const said = answers?.find((a) => a.planItemId === undefined);
  if (said && said.serviceId === serviceId) return { as: 'same', count: said.count };
  // Another treatment, no charge, or one of a plan's.
  if (answers && answers.length > 0) return { as: 'other' };
  const fits = fitting(listed, works).map((s) => s.id);
  const isKnown = serviceId !== null && listed.some((s) => s.id === serviceId);
  if (!isKnown) return { as: ask ? 'other' : 'same' };
  return { as: fits.includes(serviceId) && !(ask && fits.length > 1) ? 'same' : 'other' };
}

/** The desk after these acts: what the next command finds. */
function applied(desk: Desk, acts: readonly DeskAct[]): Desk {
  const rows = new Map(desk.rows.map((r) => [r.id, r]));
  for (const { row } of acts) {
    // One that nothing charges any more holds nothing.
    if (row.undone && !row.stands) rows.delete(row.id);
    else rows.set(row.id, row);
  }
  const back = new Set(acts.flatMap((a) => (a.kind === 'undone' ? (a.row.itemId ?? []) : [])));
  const taken = new Set(acts.flatMap((a) => (a.kind === 'undone' ? [] : (a.row.itemId ?? []))));
  return {
    rows: [...rows.values()],
    items: desk.items.map((i) => ({
      ...i,
      done: taken.has(i.id) || (i.done && !back.has(i.id)),
    })),
  };
}
