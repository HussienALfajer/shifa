// «ينتظرك» of the home page (spec A-13 criteria 1–3, 27, 28, 31; slice A-13-02; the screen contract's
// "Waiting items"): each item counts the list it opens through the module that owns that list, over
// the branches where the member's role and key are. In the page's order; an empty one is left out.
import type { HomeItem, HomeItemKey, HomePlanAnswers } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { clinicRoles, type NeedsMovingService } from '../appointments/index.ts';
import { awaitingSessions, ownPastDay, staleRates } from '../billing/index.ts';
import { lateVisits, ownWaiting } from '../clinical/index.ts';
import { waitingAnswers } from '../dental-plans/index.ts';
import type { FollowUpRemindersService, TasksService } from '../messaging/index.ts';
import { waitingRequests } from '../online-booking/index.ts';
import { chartVisibility } from '../patients/index.ts';
import { overdueInstallments, waitingStatements } from '../reports/index.ts';
import { DEFAULT_TIME_ZONE, instantOf, todayIn } from '../scheduling/index.ts';
import { listed, type Place, type Reader, where } from './home-reader.ts';

export interface Lists {
  moving: NeedsMovingService;
  tasks: TasksService;
  followUps: FollowUpRemindersService;
}

interface Found {
  count: number;
  oldest: Date | null;
  parts?: HomeItem['parts'];
  /** By branch id; none for what belongs to the whole clinic. */
  branches?: ReadonlyMap<string, number>;
}

/** The first moment of a day in its zone. */
const startOf = (day: string, zone: string): Date => instantOf(day, '00:00', zone);

const earliest = (dates: readonly (Date | null)[]): Date | null => {
  const times = dates.flatMap((d) => (d ? [d.getTime()] : []));
  return times.length === 0 ? null : new Date(Math.min(...times));
};

/** The sum over `places`, and the oldest of them all. */
async function over(
  places: readonly Place[],
  read: (place: Place) => Promise<{ count: number; oldest: Date | null }>,
): Promise<Found> {
  const branches = new Map<string, number>();
  const dates: (Date | null)[] = [];
  for (const place of places) {
    const { count, oldest } = await read(place);
    if (count > 0) branches.set(place.id, count);
    dates.push(oldest);
  }
  return {
    count: [...branches.values()].reduce((n, c) => n + c, 0),
    oldest: earliest(dates),
    branches,
  };
}

/** How many rows each branch has. */
const byBranch = (rows: readonly { branchId: string }[]): Map<string, number> =>
  new Map([...Map.groupBy(rows, (r) => r.branchId)].map(([id, of]) => [id, of.length]));

const NONE: Found = { count: 0, oldest: null };

type Item = (tx: Tx, r: Reader, lists: Lists) => Promise<Found>;

/**
 * The nearest to come; when none is, the last one missed (as each branch's list begins). `past` is
 * the list's own word: a number in a shift that has begun is still to come.
 */
export function nearestOf(entries: readonly { at: Date; past: boolean }[]): Date | null {
  const times = (past: boolean) =>
    entries.filter((e) => e.past === past).map((e) => e.at.getTime());
  const ahead = times(false);
  if (ahead.length > 0) return new Date(Math.min(...ahead));
  const missed = times(true);
  return missed.length === 0 ? null : new Date(Math.max(...missed));
}

const moving =
  (places: (r: Reader) => Place[]): Item =>
  async (tx, r, lists) => {
    const dates: { at: Date; past: boolean }[] = [];
    const found = await over(places(r), async ({ id }) => {
      const entries = await lists.moving.entriesIn(tx, r.who, id);
      dates.push(...entries.map((e) => ({ at: e.row.startsAt, past: e.past })));
      return { count: entries.length, oldest: null };
    });
    return { ...found, oldest: nearestOf(dates) };
  };

const movers = (r: Reader) =>
  where(r, ['receptionist', 'assistant', 'owner'], 'appointments.manage');

const ITEMS: Readonly<Record<HomeItemKey, Item>> = {
  own_drawer: async (tx, r) => {
    const { me } = r;
    if (me === null) return NONE;
    return over(where(r, ['receptionist', 'accountant'], 'billing.cash.session'), async (p) => {
      const oldest = await ownPastDay(tx, me, p, r.clock);
      return { count: oldest ? 1 : 0, oldest };
    });
  },
  // The doctor's in every branch, as their page lists them.
  unsigned: async (tx, r) => {
    if (where(r, ['doctor'], 'clinical.notes.write').length === 0) return NONE;
    const own = await ownWaiting(tx, r.who, r.now);
    if (!own) return NONE;
    const [overdue, addenda] = [own.overdue.length, own.addenda.length];
    return {
      count: overdue + addenda,
      oldest: own.overdue[0] ?? own.addenda[0] ?? null,
      parts: { overdue, addenda },
    };
  },
  // Not where the member has the branch's whole list: nothing is there twice.
  own_moving: moving((r) => {
    const whole = new Set(movers(r).map((p) => p.id));
    return where(r, ['doctor'], 'appointments.manage').filter((p) => !whole.has(p.id));
  }),
  drawers: async (tx, r) => {
    const places = listed(r, ['accountant', 'owner'], 'billing.cash.approve');
    const rows = await awaitingSessions(
      tx,
      places.map((p) => p.id),
    );
    return { count: rows.length, oldest: rows[0]?.countedAt ?? null, branches: byBranch(rows) };
  },
  rates_stale: async (tx, r) => {
    const places = where(r, ['accountant'], 'billing.rates.manage');
    const stale = await staleRates(tx, r.who.scope.tenantId, places, r.clock);
    const own = stale.flatMap(({ branchId }) => (branchId === null ? [] : [{ branchId }]));
    return {
      count: stale.length,
      oldest: null,
      parts: { currencies: [...new Set(stale.map((s) => s.currency))].sort() },
      branches: byBranch(own),
    };
  },
  requests: (tx, r) =>
    over(where(r, ['receptionist', 'owner'], 'booking.requests.decide'), ({ id }) =>
      waitingRequests(tx, id, r.now),
    ),
  moving: moving(movers),
  messages: (tx, r, lists) =>
    over(where(r, ['receptionist'], 'messages.send'), async ({ id }) => {
      const open = await lists.tasks.openIn(tx, r.who, id);
      return { count: open.length, oldest: open[0] ?? null };
    }),
  follow_ups: (tx, r, lists) =>
    over(where(r, ['receptionist'], 'messages.send'), async ({ id, timeZone }) => {
      const { rows } = await lists.followUps.unbookedIn(tx, r.who, id);
      return { count: rows.length, oldest: earliest(rows.map((f) => startOf(f.dueOn, timeZone))) };
    }),
  overdue: async (tx, r) => {
    const places = listed(r, ['accountant', 'owner'], 'billing.view');
    if (places.length === 0) return NONE;
    const zones = new Map(places.map((p) => [p.id, p.timeZone]));
    const parts = await overdueInstallments(tx, r.who, [...zones.keys()], r.clock);
    const dates = parts.map((p) => startOf(p.dueOn, zones.get(p.branchId) ?? DEFAULT_TIME_ZONE));
    return { count: parts.length, oldest: earliest(dates), branches: byBranch(parts) };
  },
  statements: async (tx, r) => {
    if (where(r, ['owner'], 'commissions.approve').length === 0) return NONE;
    const waiting = await waitingStatements(tx, todayIn(DEFAULT_TIME_ZONE, r.clock));
    const months = waiting.map((w) => startOf(`${w.month}-01`, DEFAULT_TIME_ZONE));
    return { count: waiting.length, oldest: earliest(months) };
  },
  late_visits: async (tx, r) => {
    if (where(r, ['owner'], 'clinical.setup.manage').length === 0) return NONE;
    const late = await lateVisits(tx, r.who.scope.tenantId, r.now);
    return { count: late.length, oldest: late[0] ?? null };
  },
};

export async function waitingOf(tx: Tx, r: Reader, lists: Lists): Promise<HomeItem[]> {
  const items: HomeItem[] = [];
  for (const [key, read] of Object.entries(ITEMS) as [HomeItemKey, Item][]) {
    const { count, oldest, parts, branches } = await read(tx, r, lists);
    if (count === 0) continue;
    items.push({
      key,
      count,
      oldestAt: oldest?.toISOString() ?? null,
      parts: parts ?? null,
      branches: r.places.flatMap(({ id }) => {
        const here = branches?.get(id) ?? 0;
        return here > 0 ? [{ branchId: id, count: here }] : [];
      }),
    });
  }
  return items;
}

/**
 * «ردود جديدة من التطبيق» (B-02a criterion 20): reception's and the owner's, over the list it opens.
 */
export async function planAnswersOf(tx: Tx, r: Reader): Promise<HomePlanAnswers | null> {
  const places = listed(r, ['owner', 'receptionist'], 'dental.plans.accept');
  const { visible } = await chartVisibility(tx, r.who.scope, clinicRoles(r.who.principal));
  const rows = await waitingAnswers(
    tx,
    places.map((p) => p.id),
    visible,
  );
  const oldest = earliest(rows.map((a) => a.at));
  if (oldest === null) return null;
  const back = rows.flatMap((a) => a.takesBack ?? []);
  const branches = byBranch(rows);
  return {
    count: rows.length,
    takesBack: back.length,
    // Of the list's order: the nearest of them is its first.
    nextBooked: back[0]?.startsAt ?? null,
    oldestAt: oldest.toISOString(),
    branches: r.places.flatMap(({ id }) => {
      const here = branches.get(id) ?? 0;
      return here > 0 ? [{ branchId: id, count: here }] : [];
    }),
  };
}
