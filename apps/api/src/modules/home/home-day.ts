// «اليوم» of the home page (spec A-13 criteria 1, 9, 23, 25, 32; slice A-13-02): the day's figures of
// each branch, their totals and the lines of «كل الفروع». Only counts leave here.
import type {
  HomeBilling,
  HomeBranch,
  HomeItem,
  HomeMain,
  HomeQueue,
  HomeSecond,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { openSessions, unpaidTodayRows } from '../billing/index.ts';
import type { DayFigures, QueueFigures } from '../queue/index.ts';
import { type HomeRole, type Reader, where } from './home-reader.ts';

/** By branch id. */
export type OfBranches<T> = ReadonlyMap<string, T>;

const BOARD: readonly HomeRole[] = ['receptionist', 'assistant', 'owner'];

export const minePlaces = (r: Reader) => where(r, ['doctor'], 'queue.call');
export const queuePlaces = (r: Reader) => where(r, BOARD, 'queue.view');
const billingPlaces = (r: Reader) => where(r, ['accountant'], 'billing.view');

/** The page's first button: the first of the member's roles in this order. */
export function mainOf(r: Reader): HomeMain {
  if (where(r, ['doctor']).length > 0) return 'my_queue';
  return where(r, BOARD).length > 0 ? 'queue' : 'billing';
}

export function secondOf(r: Reader): HomeSecond | null {
  if (where(r, ['assistant'], 'clinical.documents.print').length > 0) return 'papers';
  const reports =
    where(r, ['owner'], 'reports.finance').length + where(r, ['owner'], 'reports.activity').length;
  return reports > 0 ? 'reports' : null;
}

/** «المقبوض اليوم» may be asked for. */
export const receivedOf = (r: Reader): boolean =>
  where(r, ['owner', 'accountant'], 'reports.finance').length > 0;

export async function figuresOf(
  tx: Tx,
  r: Reader,
  queue: QueueFigures,
  which: 'mine' | 'queue',
): Promise<OfBranches<DayFigures>> {
  const own = which === 'mine';
  const found = new Map<string, DayFigures>();
  for (const { id } of own ? minePlaces(r) : queuePlaces(r)) {
    found.set(id, await queue.read(tx, r.who, { branchId: id, now: r.now, own }));
  }
  return found;
}

/**
 * One block over its branches; null without any. An average belongs to one branch. A doctor's own
 * figures name no absent patients (`noShow`): they are on reception's side of the day.
 */
export function totalOf(of: OfBranches<DayFigures>, which: 'mine' | 'queue'): HomeQueue | null {
  const all = [...of.values()];
  const [only] = all;
  if (!only) return null;
  const sum = (pick: (f: DayFigures) => number) => all.reduce((n, f) => n + pick(f), 0);
  const next = all.flatMap((f) => (f.nextAt ? [f.nextAt.getTime()] : []));
  return {
    waiting: sum((f) => f.waiting),
    inRoom: sum((f) => f.inRoom),
    toCome: sum((f) => f.toCome),
    done: sum((f) => f.done),
    noShow: which === 'mine' ? null : sum((f) => f.noShow),
    avgWaitMinutes: all.length === 1 ? only.avgWaitMinutes : null,
    nextAt: next.length === 0 ? null : new Date(Math.min(...next)).toISOString(),
    working: all.some((f) => f.working),
  };
}

/** The accountant's figures of each branch. */
export async function billingOf(tx: Tx, r: Reader): Promise<OfBranches<HomeBilling>> {
  const found = new Map<string, HomeBilling>();
  for (const place of billingPlaces(r)) {
    found.set(place.id, {
      unpaidToday: (await unpaidTodayRows(tx, r.who, place, r.clock))?.length ?? 0,
      openSessions: await openSessions(tx, place.id),
    });
  }
  return found;
}

export function totalBilling(of: OfBranches<HomeBilling>): HomeBilling | null {
  if (of.size === 0) return null;
  const all = [...of.values()];
  return {
    unpaidToday: all.reduce((n, b) => n + b.unpaidToday, 0),
    openSessions: all.reduce((n, b) => n + b.openSessions, 0),
  };
}

/** A line for each branch: its queue, a doctor's own there, or the accountant's money. */
export async function linesOf(
  tx: Tx,
  r: Reader,
  queue: QueueFigures,
  day: {
    queue: OfBranches<DayFigures>;
    mine: OfBranches<DayFigures>;
    billing: OfBranches<HomeBilling>;
    /** Null: they could not be read. */
    waiting: readonly HomeItem[] | null;
  },
): Promise<HomeBranch[]> {
  const lines: HomeBranch[] = [];
  for (const { id, name } of r.places) {
    const figures = day.queue.get(id) ?? day.mine.get(id);
    const shifts =
      figures ??
      (where(r, ['accountant'], 'queue.view').some((p) => p.id === id)
        ? await queue.read(tx, r.who, { branchId: id, now: r.now })
        : null);
    lines.push({
      branchId: id,
      name,
      working: shifts?.working ?? false,
      queue: figures ? { waiting: figures.waiting, done: figures.done } : null,
      billing: figures ? null : (day.billing.get(id) ?? null),
      items:
        day.waiting
          ?.flatMap((i) => i.branches)
          .reduce((n, b) => n + (b.branchId === id ? b.count : 0), 0) ?? null,
    });
  }
  return lines;
}
