// What booking online holds of a doctor's time (spec A-11a criteria 14, 17, 60; ADR-0063; slice
// A-11a-04), read in the clinic's transaction: the times and numbers patients hold for some minutes,
// which bind other online patients only (reception sees them and books over them), and how many
// online bookings each shift has, for the doctor's limit. A hold names no person.
import type { OnlineHold } from '@shifa/contracts';
import { appointment, bookingHold, type Tx } from '@shifa/db';
import { and, asc, eq, gt, inArray, isNull, lt, ne } from 'drizzle-orm';
import { type ResolvedShift, typeRefs } from '../scheduling/index.ts';
import { occurrenceKey } from './appointment-store.ts';
import type { FreeTimeFacts } from './free-time-facts.ts';

export type HoldRow = typeof bookingHold.$inferSelect;

/** Left out of the count: a device's own hold, or the appointment that moves. */
export interface Apart {
  deviceHmac?: string | undefined;
  /** The number it holds already: those who took theirs later come after it. */
  before?: Pick<HoldRow, 'id' | 'heldAt'> | undefined;
  moving?: string | undefined;
  /** It keeps its time while the clinic decides: that time is not free to it. */
  keeps?: boolean;
}

/** The holds of these doctors that stand now and meet [from, to), soonest first. */
export async function liveHolds(
  tx: Tx,
  of: { memberIds: readonly string[]; from: Date; to: Date; now: Date },
): Promise<HoldRow[]> {
  if (of.memberIds.length === 0) return [];
  return tx
    .select()
    .from(bookingHold)
    .where(
      and(
        inArray(bookingHold.memberId, [...of.memberIds]),
        isNull(bookingHold.releasedAt),
        gt(bookingHold.until, of.now),
        lt(bookingHold.startsAt, of.to),
        gt(bookingHold.busyUntil, of.from),
      ),
    )
    .orderBy(asc(bookingHold.startsAt), asc(bookingHold.id));
}

/** The holds as reception sees them: a doctor and a time, in the branch asked. */
export async function holdMarks(
  tx: Tx,
  of: { memberIds: readonly string[]; branchId: string; from: Date; to: Date; now: Date },
): Promise<OnlineHold[]> {
  const rows = (await liveHolds(tx, of)).filter((h) => h.branchId === of.branchId);
  const types = await typeRefs(
    tx,
    rows.map((h) => h.typeId),
  );
  return rows.map((h) => {
    const minutes = types.get(h.typeId)?.durationMinutes;
    const end =
      minutes === undefined ? h.busyUntil : new Date(h.startsAt.getTime() + minutes * 60_000);
    return {
      doctorId: h.memberId,
      startsAt: h.startsAt.toISOString(),
      endsAt: h.queueNumber === null ? end.toISOString() : null,
      until: h.until.toISOString(),
    };
  });
}

/** What is taken online of a doctor's time in a branch: held now, or booked by patients. */
export interface OnlineTaken {
  holds: HoldRow[];
  booked: { startsAt: Date; queueDate: string | null; queueShiftStart: number | null }[];
}

export async function onlineTaken(
  tx: Tx,
  of: { memberId: string; branchId: string; shifts: readonly ResolvedShift[]; now: Date },
  apart: Apart = {},
): Promise<OnlineTaken> {
  const [first] = of.shifts;
  if (!first) return { holds: [], booked: [] };
  const from = first.start;
  const to = new Date(Math.max(...of.shifts.map((s) => s.end.getTime())));
  const holds = await liveHolds(tx, { memberIds: [of.memberId], from, to, now: of.now });
  const booked = await tx
    .select({
      startsAt: appointment.startsAt,
      queueDate: appointment.queueDate,
      queueShiftStart: appointment.queueShiftStart,
    })
    .from(appointment)
    .where(
      and(
        eq(appointment.memberId, of.memberId),
        eq(appointment.branchId, of.branchId),
        inArray(appointment.source, ['web', 'app']),
        ne(appointment.status, 'cancelled'),
        gt(appointment.endsAt, from),
        lt(appointment.startsAt, to),
        apart.moving === undefined ? undefined : ne(appointment.id, apart.moving),
      ),
    );
  return {
    holds: holds.filter(
      (h) =>
        (apart.deviceHmac === undefined || h.deviceHmac !== apart.deviceHmac) &&
        !(h.queueNumber !== null && apart.before && isLater(h, apart.before)),
    ),
    booked,
  };
}

const isLater = (a: Pick<HoldRow, 'id' | 'heldAt'>, b: Pick<HoldRow, 'id' | 'heldAt'>): boolean => {
  const apart = a.heldAt.getTime() - b.heldAt.getTime();
  return apart > 0 || (apart === 0 && a.id > b.id);
};

const inShift = (
  s: ResolvedShift,
  at: { startsAt: Date; queueDate: string | null; queueShiftStart: number | null },
): boolean =>
  s.mode === 'queue'
    ? at.queueDate === s.date && at.queueShiftStart === s.startMinute
    : at.queueDate === null &&
      at.startsAt.getTime() >= s.start.getTime() &&
      at.startsAt.getTime() < s.end.getTime();

/**
 * The free time that is left online: without the times others hold, each number held moving the next
 * one on, and nothing in a shift that has as many online bookings as its doctor takes.
 */
export function withoutTaken(
  facts: FreeTimeFacts,
  taken: OnlineTaken,
  of: { branchId: string; lengthMinutes: number; maxPerShift: number | null },
): FreeTimeFacts {
  const held = taken.holds.filter((h) => h.queueNumber === null);
  const numbers = taken.holds.filter((h) => h.queueNumber !== null && h.branchId === of.branchId);
  const here = taken.holds.filter((h) => h.branchId === of.branchId);
  const closed = new Set(
    facts.shifts
      .filter((s) => {
        const used = [...here, ...taken.booked].filter((at) => inShift(s, at)).length;
        return of.maxPerShift !== null && used >= of.maxPerShift;
      })
      .map((s) => occurrenceKey(s.date, s.startMinute)),
  );
  const length = of.lengthMinutes * 60_000;
  const places = new Map(facts.places);
  const counters = new Map(facts.counters);
  for (const shift of facts.shifts) {
    if (shift.mode !== 'queue') continue;
    const key = occurrenceKey(shift.date, shift.startMinute);
    const waiting = numbers.filter((h) => inShift(shift, h)).length;
    counters.set(key, (counters.get(key) ?? 0) + waiting);
    const used = (places.get(key) ?? 0) + waiting;
    places.set(key, closed.has(key) ? Math.max(used, shift.capacity ?? 0) : used);
  }
  const slots = facts.slots.map((s) => {
    const start = s.start.getTime();
    const free =
      s.free &&
      !closed.has(occurrenceKey(s.date, s.shiftStartMinute)) &&
      !held.some((h) => h.startsAt.getTime() < start + length && start < h.busyUntil.getTime());
    return free === s.free ? s : { ...s, free };
  });
  return { ...facts, slots, places, counters };
}
