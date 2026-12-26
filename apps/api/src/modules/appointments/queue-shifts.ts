// Which queue a doctor's hours of a day belong to (spec A-05 criterion 1; audit C-1, OD-319). A queue is
// named by the start of its shift, and today's hours may change while people wait in it: a leave cuts
// the shift in two, or it begins earlier. Hours of a shift whose queue somebody was written in go on
// in it, with its numbers, unless numbers of their own were given before: those stand as they were
// told to patients. Hours that only follow a shift (an extra one right after it) have their own queue.
// Reads only, in the caller's transaction (RLS).
import { queueOccurrence, type Tx } from '@shifa/db';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { shiftsOf, wallClockOf } from '../scheduling/index.ts';
import { type AppointmentRow, lastNumbers, occurrenceKey } from './appointment-store.ts';
import type { QueueOccurrenceRow } from './queue-facts.ts';

/** Hours a doctor is there without a break, by the minute they start at. */
export interface ShiftHours {
  shiftStart: number;
  start: Date;
  end: Date;
}

/** A doctor's shift occurrence in a branch: its date, its queue's start minute, instants and mode. */
export interface ShiftOccurrence extends ShiftHours {
  date: string;
  mode: 'slot' | 'queue';
  capacity: number | null;
  /** The hours it is made of, more than one around a leave; none for a booking outside them all. */
  hours: readonly ShiftHours[];
}

interface Doctor {
  memberId: string;
  branchId: string;
}

type Span = Pick<ShiftHours, 'start' | 'end'>;

/**
 * The queue written in before that each of `hours` goes on in, by `occurrenceKey`; hours that are not
 * there have their own. A queue holds the hours known when it was last written in, so hours it does
 * not meet are looked for by the shift they were cut from, as it was planned before any leave.
 */
export async function keptQueues(
  tx: Tx,
  { memberId, branchId }: Doctor,
  zone: string,
  hours: readonly (ShiftHours & { date: string })[],
): Promise<Map<string, QueueOccurrenceRow>> {
  const kept = new Map<string, QueueOccurrenceRow>();
  if (hours.length === 0) return kept;
  const dates = [...new Set(hours.map((h) => h.date))];
  const queues = await tx
    .select()
    .from(queueOccurrence)
    .where(
      and(
        eq(queueOccurrence.memberId, memberId),
        eq(queueOccurrence.branchId, branchId),
        inArray(queueOccurrence.queueDate, dates),
      ),
    )
    .orderBy(asc(queueOccurrence.shiftStart));
  const metBy = (date: string, { start, end }: Span) =>
    queues.find((q) => q.queueDate === date && q.startsAt < end && start < q.endsAt);
  const apart: (ShiftHours & { date: string })[] = [];
  for (const h of hours) {
    const ofDay = queues.filter((q) => q.queueDate === h.date);
    if (ofDay.length === 0 || ofDay.some((q) => q.shiftStart === h.shiftStart)) continue;
    const met = metBy(h.date, h);
    if (met) kept.set(occurrenceKey(h.date, h.shiftStart), met);
    else apart.push(h);
  }
  if (apart.length > 0) {
    const days = [...new Set(apart.map((h) => h.date))].sort();
    const planned = await shiftsOf(tx, memberId, branchId, zone, days, true);
    for (const h of apart) {
      const whole = planned.find((s) => s.date === h.date && s.start <= h.start && h.end <= s.end);
      const met = whole && metBy(h.date, whole);
      if (met) kept.set(occurrenceKey(h.date, h.shiftStart), met);
    }
  }
  if (kept.size === 0) return kept;
  const numbered = await lastNumbers(tx, memberId, branchId, dates);
  for (const key of numbered.keys()) kept.delete(key);
  return kept;
}

/** The doctor's occurrences in the branch on `date`, by start: hours of one queue are one. */
export async function shiftOccurrences(
  tx: Tx,
  doctor: Doctor,
  zone: string,
  date: string,
): Promise<ShiftOccurrence[]> {
  const shifts = await shiftsOf(tx, doctor.memberId, doctor.branchId, zone, [date]);
  const parts = shifts.map((s) => ({
    hours: { shiftStart: s.startMinute, start: s.start, end: s.end },
    mode: s.mode,
    capacity: s.capacity,
  }));
  const kept = await keptQueues(
    tx,
    doctor,
    zone,
    parts.map((p) => ({ ...p.hours, date })),
  );
  const out = new Map<number, ShiftOccurrence>();
  for (const { hours, mode, capacity } of parts) {
    const { start, end } = hours;
    const shiftStart =
      kept.get(occurrenceKey(date, hours.shiftStart))?.shiftStart ?? hours.shiftStart;
    const before = out.get(shiftStart);
    out.set(
      shiftStart,
      before
        ? { ...before, end, hours: [...before.hours, hours] }
        : { date, shiftStart, start, end, mode, capacity, hours: [hours] },
    );
  }
  return [...out.values()];
}

/**
 * The occurrence an appointment belongs to: a queue booking's own (its date and instants, in the
 * queue its hours belong to); a slot's, the doctor's shift that day holding its start (else the one
 * before it, else the queue it was in the hours of, else the slot itself, for a booking left outside
 * the hours).
 */
export async function occurrenceOfAppointment(
  tx: Tx,
  row: AppointmentRow,
  zone: string,
  shifts?: (date: string) => Promise<ShiftOccurrence[]>,
): Promise<ShiftOccurrence> {
  const listOf = shifts ?? ((date: string) => shiftOccurrences(tx, row, zone, date));
  const queueOf = async (h: ShiftHours & { date: string }) =>
    (await keptQueues(tx, row, zone, [h])).get(occurrenceKey(h.date, h.shiftStart));
  if (row.queueDate !== null && row.queueShiftStart !== null) {
    const own = {
      date: row.queueDate,
      shiftStart: row.queueShiftStart,
      start: row.startsAt,
      end: row.endsAt,
    };
    const listed = (await listOf(own.date)).find((o) =>
      [o, ...o.hours].some((h) => h.shiftStart === own.shiftStart),
    );
    const { shiftStart } = listed ?? (await queueOf(own)) ?? own;
    return { ...own, shiftStart, mode: 'queue', capacity: null, hours: [] };
  }
  const wall = wallClockOf(row.startsAt, zone);
  const list = await listOf(wall.date);
  const at = row.startsAt.getTime();
  const holding = list.find((s) => s.start.getTime() <= at && at < s.end.getTime());
  const before = list.filter((s) => s.start.getTime() <= at).at(-1);
  const found = holding ?? before;
  if (found) return found;
  const own = {
    date: wall.date,
    shiftStart: Number(wall.time.slice(0, 2)) * 60 + Number(wall.time.slice(3, 5)),
    start: row.startsAt,
    end: row.endsAt,
  };
  const queue = await queueOf(own);
  const { shiftStart, start, end } = queue
    ? { shiftStart: queue.shiftStart, start: queue.startsAt, end: queue.endsAt }
    : own;
  return { date: own.date, shiftStart, start, end, mode: 'slot', capacity: null, hours: [] };
}
