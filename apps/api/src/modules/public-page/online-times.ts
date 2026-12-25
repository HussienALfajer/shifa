// Free time as a stranger reads it (spec A-11a criteria 9, 14, 15, 64): pure functions over A-04's
// free time under the doctor's online rules. A time is offered from the least notice on (three
// hours with approval, whatever the notice) and as many days ahead as the rule says, counted in
// the branch's zone; a number until its shift ends or fills. An answer never says who booked, why
// a time is missing, or that a shift is overbooked.
import {
  type NextFree,
  ONLINE_RULES,
  type PublicFreeDay,
  type PublicQueue,
  timeOf,
} from '@shifa/contracts';
import { expectedAt, type FreeTimeFacts, occurrenceKey, openQueue } from '../appointments/index.ts';
import { addDays, type ResolvedShift, wallClockOf } from '../scheduling/index.ts';

const HOUR = 3_600_000;

export interface OnlineLimits {
  daysAhead: number;
  noticeHours: number;
  approval: boolean;
}

/** The dates to look at, from today, and the first instant a time may start at. */
export interface Offer {
  today: string;
  until: string;
  from: Date;
  now: Date;
}

export function offerOf(rule: OnlineLimits, zone: string, now: Date): Offer {
  const today = wallClockOf(now, zone).date;
  const ahead = Math.max(rule.noticeHours, rule.approval ? ONLINE_RULES.approvalAheadHours : 0);
  return {
    today,
    until: addDays(today, rule.daysAhead),
    from: new Date(now.getTime() + ahead * HOUR),
    now,
  };
}

/** The number in the room of a shift today, or null. */
export type NumberNow = (shift: ResolvedShift) => number | null;

interface Times {
  offer: Offer;
  facts: FreeTimeFacts;
  numberNow: NumberNow;
}

const freeStarts = ({ facts, offer }: Times): Date[] =>
  facts.slots
    .filter((s) => s.free && s.start.getTime() >= offer.from.getTime() && s.date <= offer.until)
    .map((s) => s.start);

/** The queue shifts not ended within the offer's dates. */
const queueShifts = ({ facts, offer }: Times): ResolvedShift[] =>
  facts.shifts.filter(
    (s) => s.mode === 'queue' && s.date <= offer.until && s.end.getTime() > offer.now.getTime(),
  );

function queueView(times: Times, shift: ResolvedShift): PublicQueue {
  const { facts, offer, numberNow } = times;
  const key = occurrenceKey(shift.date, shift.startMinute);
  const open = openQueue(shift, facts.places, offer.now);
  const expected = expectedAt(shift, shift.capacity ?? 1, (facts.places.get(key) ?? 0) + 1);
  return {
    date: shift.date,
    shiftId: timeOf(shift.startMinute),
    now: shift.date === offer.today ? numberNow(shift) : null,
    nextNumber: open ? (facts.counters.get(key) ?? 0) + 1 : null,
    // A shift running late never promises an hour that has passed.
    expectedAt: open
      ? new Date(Math.max(expected.getTime(), offer.now.getTime())).toISOString()
      : null,
    openUntil: shift.end.toISOString(),
    full: open ? null : { opensAt: opensAfter(times, shift) },
  };
}

/** When the doctor next takes bookings after a full shift: a free time or an open queue. */
function opensAfter(times: Times, full: ResolvedShift): string | null {
  const later = [
    ...freeStarts(times),
    ...queueShifts(times)
      .filter((s) => openQueue(s, times.facts.places, times.offer.now))
      .map((s) => s.start),
  ].filter((at) => at.getTime() >= full.end.getTime());
  return later.sort((a, b) => a.getTime() - b.getTime())[0]?.toISOString() ?? null;
}

/** One date: its times and numbers; `closed` when the doctor does not work there then. */
export function freeDay(times: Times, date: string): PublicFreeDay {
  const { facts, offer } = times;
  return {
    date,
    times: facts.slots
      .filter((s) => s.date === date && s.free && s.start.getTime() >= offer.from.getTime())
      .map((s) => s.start.toISOString()),
    queues: queueShifts(times)
      .filter((s) => s.date === date)
      .map((s) => queueView(times, s)),
    closed: !facts.shifts.some((s) => s.date === date),
  };
}

export const hasPlace = (day: PublicFreeDay): boolean =>
  day.times.length > 0 || day.queues.some((q) => q.full === null);

/** The first time or number from now; `full` when today's numbers are all taken (gap 1). */
export function nearestOf(times: Times): NextFree {
  const { offer, facts } = times;
  const [slot] = freeStarts(times);
  const queues = queueShifts(times);
  const open = queues.find((s) => openQueue(s, facts.places, offer.now));
  const slotToday = slot && facts.slots.some((s) => s.start === slot && s.date === offer.today);
  const fullToday = queues.find((s) => s.date === offer.today && s !== open);
  if (fullToday && open?.date !== offer.today && !slotToday) {
    return { kind: 'full', date: offer.today, opensAt: opensAfter(times, fullToday) };
  }
  if (open && (!slot || Math.max(open.start.getTime(), offer.now.getTime()) <= slot.getTime())) {
    return nextQueue(times, open);
  }
  if (slot) return nextSlot(times, slot);
  return { kind: 'none', searchedUntil: offer.until };
}

function nextQueue(times: Times, shift: ResolvedShift): NextFree {
  const view = queueView(times, shift);
  return {
    kind: 'queue',
    startsAt: shift.start.toISOString(),
    date: view.date,
    shiftId: view.shiftId,
    now: view.now,
    ...(view.nextNumber === null ? {} : { nextNumber: view.nextNumber }),
    ...(view.expectedAt === null ? {} : { expectedAt: view.expectedAt }),
    openUntil: view.openUntil,
  };
}

function nextSlot({ facts }: Times, slot: Date): NextFree {
  const date = facts.slots.find((s) => s.start === slot)?.date;
  return { kind: 'slot', startsAt: slot.toISOString(), ...(date ? { date } : {}) };
}

/** The nearest free times and open numbers, `max` at most: what is offered beside a taken one. */
export function nearestSome(times: Times, max: number): NextFree[] {
  const { facts, offer } = times;
  const slots = freeStarts(times).slice(0, max);
  const queues = queueShifts(times).filter((s) => openQueue(s, facts.places, offer.now));
  return [
    ...slots.map((s) => ({ at: s.getTime(), next: nextSlot(times, s) })),
    ...queues.map((s) => ({ at: s.start.getTime(), next: nextQueue(times, s) })),
  ]
    .sort((a, b) => a.at - b.at)
    .slice(0, max)
    .map((n) => n.next);
}

const RANK = { slot: 0, queue: 0, full: 1, none: 2 } as const;
/** When a doctor is next free, for the page's order; those with nothing come last. */
export function nearness(next: NextFree | null): number {
  if (!next) return Number.POSITIVE_INFINITY;
  if (RANK[next.kind] === 2) return Number.MAX_SAFE_INTEGER;
  const at = next.kind === 'queue' ? next.expectedAt : (next.startsAt ?? next.opensAt);
  return at ? Date.parse(at) : Number.MAX_SAFE_INTEGER;
}

/** Several types' free time as one: a start free for any of them, the numbers once. */
export function mergedFacts(each: readonly FreeTimeFacts[]): FreeTimeFacts | null {
  const [first, ...rest] = each;
  if (!first) return null;
  const slots = new Map(first.slots.filter((s) => s.free).map((s) => [s.start.getTime(), s]));
  for (const facts of rest) {
    for (const s of facts.slots) {
      if (s.free && !slots.has(s.start.getTime())) slots.set(s.start.getTime(), s);
    }
  }
  return {
    ...first,
    slots: [...slots.values()].sort((a, b) => a.start.getTime() - b.start.getTime()),
  };
}
