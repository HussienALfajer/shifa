// What may be booked online of a doctor's time (spec A-11a criteria 14, 17, 45, 59, 64; slice
// A-11a-04): the doctor and branch as the clinic's page lists them, the rule as it holds now, and one
// time or number among the free ones. Everything a hold, a booking and a move check, in one place.
import { HOLD_RULES, type NextFree, timeOf } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import type { RequestScope } from '../../access/index.ts';
import type { Apart } from '../appointments/index.ts';
import {
  type CopyBranch,
  type CopyDoctor,
  type FoundClinic,
  freeDay,
  nearestSome,
  type OnlineOffer,
  onlineOfferOf,
  type PublicTimes,
  takesOnline,
} from '../public-page/index.ts';
import { type ResolvedShift, wallClockOf } from '../scheduling/index.ts';

export interface OnlinePlace {
  doctor: CopyDoctor;
  place: CopyBranch;
}

/** The doctor in the branch while the page shows them and takes bookings of them; else null. */
export function onlinePlace(
  found: FoundClinic | null,
  of: { memberId: string; branchId: string },
): OnlinePlace | null {
  if (found?.copy.state !== 'published') return null;
  const doctor = found.copy.doctors.find((d) => d.memberId === of.memberId);
  const place = found.copy.branches.find((b) => b.id === of.branchId);
  const works = doctor?.branches.some((b) => b.id === of.branchId) === true;
  return doctor && place && works && !doctor.halted ? { doctor, place } : null;
}

/** A time, or a number of a queue shift. */
export type Wanted = { startsAt: Date } | { date: string; shiftId: string };

/** What is free of what was wanted. */
export interface Free {
  startsAt: Date;
  busyUntil: Date;
  day: string;
  queue: { date: string; shift: ResolvedShift; shiftId: string; number: number } | null;
}

export interface OnlineChoice extends OnlineOffer {
  type: OnlineOffer['offered'][number];
  zone: string;
  /** Null when it is not free any more. */
  free: Free | null;
  /** Whether a new choice of it is in the days and the notice the rule gives. */
  inOffer: boolean;
  /** The nearest free times, read only when needed. */
  nearest: () => Promise<NextFree[]>;
}

/** Null when online booking is off for them, or the type is no longer among what is offered. */
export async function onlineChoice(
  tx: Tx,
  scope: RequestScope,
  times: PublicTimes,
  of: {
    at: OnlinePlace;
    typeId: string;
    wanted: Wanted;
    apart?: Apart;
  },
): Promise<OnlineChoice | null> {
  const { doctor, place } = of.at;
  const offer = await onlineOfferOf(tx, doctor, place.id);
  const type = offer.offered.find((t) => t.id === of.typeId);
  if (!takesOnline(offer.rule) || !type || !offer.rule.typeIds.includes(type.id)) return null;
  const date =
    'startsAt' in of.wanted ? wallClockOf(of.wanted.startsAt, place.timeZone).date : of.wanted.date;
  const read = (one?: string) =>
    times.ofType(tx, scope, doctor, place, type.id, offer.rule, {
      ...(one === undefined ? {} : { date: one }),
      ...(of.apart === undefined ? {} : { apart: of.apart }),
    });
  const day = await read(date);
  if (!day) return null;
  const { from, now, today, until } = day.offer;
  let free: Free | null = null;
  if ('startsAt' in of.wanted) {
    const start = of.wanted.startsAt.getTime();
    const slot = day.facts.slots.find((s) => s.start.getTime() === start);
    if (slot?.free && start > now.getTime()) {
      const minutes = type.durationMinutes + type.bufferMinutes;
      const busyUntil = new Date(start + minutes * 60_000);
      free = { startsAt: slot.start, busyUntil, day: slot.date, queue: null };
    }
  } else {
    const { shiftId } = of.wanted;
    const view = freeDay(day, date).queues.find((q) => q.shiftId === shiftId);
    const shift = day.facts.shifts.find(
      (s) => s.date === date && s.mode === 'queue' && timeOf(s.startMinute) === shiftId,
    );
    if (shift && view?.nextNumber && view.expectedAt !== null) {
      free = {
        startsAt: new Date(view.expectedAt),
        busyUntil: shift.end,
        day: date,
        queue: { date, shift, shiftId, number: view.nextNumber },
      };
    }
  }
  return {
    ...offer,
    type,
    zone: place.timeZone,
    free,
    inOffer:
      free !== null &&
      date >= today &&
      date <= until &&
      (free.queue !== null || free.startsAt.getTime() >= from.getTime()),
    nearest: async () => {
      const all = await read();
      return all ? nearestSome(all, HOLD_RULES.nearestMax) : [];
    },
  };
}
