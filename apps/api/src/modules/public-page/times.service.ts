// The free times of a clinic's listed doctors (spec A-11a criteria 9, 15, 30, 31). Asked of the
// clinic itself, in its own scope, which reads no patient's name: the copy holds no time. What the
// clinic's page and a doctor's page show is computed once per clinic every few seconds, so a page
// many people open costs the clinic's own screens nothing; a booking's own list of a type's times
// is always read afresh.
import { Inject, Injectable } from '@nestjs/common';
import type { NextFree, PublicFreeDay } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { type RequestScope, TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import {
  type Apart,
  type FreeTimeFacts,
  freeTimeContext,
  freeTimeFacts,
  onlineTaken,
  withoutTaken,
} from '../appointments/index.ts';
import { TenantCache } from '../entitlements/index.ts';
import { numbersInRoom } from '../queue/index.ts';
import {
  addDays,
  type BookingType,
  bookingType,
  offeredTypes,
  type ResolvedShift,
  shiftsOf,
  typeListsRooms,
  wallClockOf,
} from '../scheduling/index.ts';
import type { CopyBranch, CopyDoctor, PublishedCopy } from './copy.ts';
import {
  freeDay,
  hasPlace,
  mergedFacts,
  type NumberNow,
  nearestOf,
  type Offer,
  offerOf,
} from './online-times.ts';
import { type Rule, ruleOf, rulesOf, takesOnline } from './rule-store.ts';

/** How long a clinic's computed times are answered again. */
const TIMES_MS = 15_000;
/** Days of a doctor's page: the nearest ones with a place. */
const NEAREST_DAYS = 3;

export interface DoctorTimes {
  /** Null while online booking is off there. */
  next: NextFree | null;
  days: PublicFreeDay[];
}
export interface ClinicTimes {
  /** By `memberId branchId`. */
  doctors: Map<string, DoctorTimes>;
  /** Until when each branch is open now; absent: closed. */
  openUntil: Map<string, Date>;
}

export const timesKey = (memberId: string, branchId: string) => `${memberId} ${branchId}`;

export interface TypeTimes {
  offer: Offer;
  facts: FreeTimeFacts;
  numberNow: NumberNow;
}

@Injectable()
export class PublicTimes {
  readonly #cache: TenantCache<ClinicTimes>;
  /** Which copy each clinic's times were computed for. */
  readonly #built = new Map<string, number>();

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {
    this.#cache = new TenantCache(clock, TIMES_MS);
  }

  /** Computed again for a copy built since: it may list other doctors. */
  ofClinic(scope: RequestScope, copy: PublishedCopy, builtAt: Date): Promise<ClinicTimes> {
    if (this.#built.get(scope.tenantId) !== builtAt.getTime()) {
      this.#cache.invalidate(scope.tenantId);
      this.#built.set(scope.tenantId, builtAt.getTime());
    }
    return this.#cache.get(scope.tenantId, () =>
      this.tenants.read(scope, (tx) => this.#clinicTimes(tx, scope, copy)),
    );
  }

  async #clinicTimes(tx: Tx, scope: RequestScope, copy: PublishedCopy): Promise<ClinicTimes> {
    const now = this.clock.now();
    const typesOf = await offeredTypes(tx);
    const listed = copy.doctors.filter((d) => !d.halted);
    const rules = await rulesOf(
      tx,
      listed.flatMap((d) => d.branches.map((b) => b.scheduleId)),
    );
    const doctors: ClinicTimes['doctors'] = new Map();
    const today = new Map<string, ResolvedShift[]>();
    for (const doctor of listed) {
      const offered = typesOf(doctor.memberId);
      for (const at of doctor.branches) {
        const place = copy.branches.find((b) => b.id === at.id);
        if (!place) continue;
        const date = wallClockOf(now, place.timeZone).date;
        const shifts = await shiftsOf(tx, doctor.memberId, at.id, place.timeZone, [date]);
        today.set(at.id, [...(today.get(at.id) ?? []), ...shifts]);
        const rule = ruleOf(rules.get(at.scheduleId), offered);
        const times = takesOnline(rule)
          ? await this.#nearest(tx, scope, doctor.memberId, place, rule, now)
          : { next: null, days: [] };
        doctors.set(timesKey(doctor.memberId, at.id), times);
      }
    }
    const openUntil = new Map<string, Date>();
    for (const [branchId, shifts] of today) {
      const until = openNow(shifts, now);
      if (until) openUntil.set(branchId, until);
    }
    return { doctors, openUntil };
  }

  async #nearest(
    tx: Tx,
    scope: RequestScope,
    memberId: string,
    place: CopyBranch,
    rule: Rule,
    now: Date,
  ): Promise<DoctorTimes> {
    const offer = offerOf(rule, place.timeZone, now);
    const types: BookingType[] = [];
    for (const id of rule.typeIds) {
      const type = await bookingType(tx, id, memberId, place.id);
      if (type?.offered) types.push(type);
    }
    const each: FreeTimeFacts[] = [];
    for (const type of await shortestPerRooms(tx, types)) {
      each.push(await factsOf(tx, { doctorId: memberId, place, type, offer, rule }));
    }
    const facts = mergedFacts(each);
    if (!facts) return { next: null, days: [] };
    const numberNow = await numbersNow(tx, scope, memberId, place.id, facts, offer);
    const times = { offer, facts, numberNow };
    const days: PublicFreeDay[] = [];
    for (const date of datesOf(offer)) {
      const day = freeDay(times, date);
      if (hasPlace(day)) days.push(day);
      if (days.length === NEAREST_DAYS) break;
    }
    return { next: nearestOf(times), days };
  }

  /**
   * One type's free time under the rule, from today to its last day, read now. `date`: that day
   * alone, for one who holds or books it (A-11a-04); `apart`: their own hold or the appointment
   * that moves, which is in nobody's way but others'.
   */
  async ofType(
    tx: Tx,
    scope: RequestScope,
    doctor: Pick<CopyDoctor, 'memberId'>,
    place: Pick<CopyBranch, 'id' | 'timeZone'>,
    typeId: string,
    rule: Rule,
    { date, apart }: { date?: string; apart?: Apart } = {},
  ): Promise<TypeTimes | null> {
    const type = await bookingType(tx, typeId, doctor.memberId, place.id);
    if (!type?.offered || !rule.typeIds.includes(typeId)) return null;
    const offer = offerOf(rule, place.timeZone, this.clock.now());
    const facts = await factsOf(tx, {
      doctorId: doctor.memberId,
      place,
      type,
      offer,
      rule,
      ...(date === undefined ? {} : { dates: [date] }),
      ...(apart === undefined ? {} : { apart }),
    });
    const numberNow = await numbersNow(tx, scope, doctor.memberId, place.id, facts, offer);
    return { offer, facts, numberNow };
  }
}

/** Every date of the offer, today first: 61 at most, twice what a member's read asks. */
export function datesOf({ today, until }: Offer): string[] {
  const dates: string[] = [];
  for (let date = today; date <= until; date = addDays(date, 1)) dates.push(date);
  return dates;
}

/** What is free online: reception's free time, less what others hold and full shifts (A-11a-04). */
async function factsOf(
  tx: Tx,
  of: {
    doctorId: string;
    place: Pick<CopyBranch, 'id' | 'timeZone'>;
    type: BookingType;
    offer: Offer;
    rule: Pick<Rule, 'maxPerShift'>;
    dates?: string[];
    apart?: Apart;
  },
): Promise<FreeTimeFacts> {
  const { doctorId, place, type, offer } = of;
  const ctx = await freeTimeContext({
    tx,
    doctorId,
    branchId: place.id,
    zone: place.timeZone,
    type,
    now: offer.now,
    ...(of.apart?.moving === undefined || of.apart.keeps ? {} : { moving: of.apart.moving }),
  });
  const facts = await freeTimeFacts(ctx, of.dates ?? datesOf(offer));
  const taken = await onlineTaken(
    tx,
    { memberId: doctorId, branchId: place.id, shifts: facts.shifts, now: offer.now },
    of.apart,
  );
  return withoutTaken(facts, taken, {
    branchId: place.id,
    lengthMinutes: type.durationMinutes + type.bufferMinutes,
    maxPerShift: of.rule.maxPerShift,
  });
}

/**
 * The types whose free time can differ: of those that use the same rooms, a longer one is free
 * only where the shortest is.
 */
async function shortestPerRooms(tx: Tx, types: readonly BookingType[]): Promise<BookingType[]> {
  const length = (t: BookingType) => t.durationMinutes + t.bufferMinutes;
  const shortest = new Map<string, BookingType>();
  for (const type of [...types].sort((a, b) => length(a) - length(b))) {
    const rooms = [...type.roomIds].sort().join(' ');
    // Rooms in other branches only: such a type is never free here, and hides no other.
    const none = rooms === '' && (await typeListsRooms(tx, type.id)) ? 'elsewhere' : 'none';
    const key = rooms || none;
    if (!shortest.has(key)) shortest.set(key, type);
  }
  return [...shortest.values()];
}

async function numbersNow(
  tx: Tx,
  { tenantId }: RequestScope,
  memberId: string,
  branchId: string,
  facts: FreeTimeFacts,
  offer: Offer,
): Promise<NumberNow> {
  const keyOf = (s: ResolvedShift) => ({
    memberId,
    branchId,
    date: s.date,
    shiftStart: s.startMinute,
  });
  const queues = facts.shifts.filter((s) => s.mode === 'queue' && s.date === offer.today);
  const inRoom = await numbersInRoom(tx, tenantId, queues.map(keyOf));
  return (shift) => inRoom(keyOf(shift));
}

/** When the doctors at work now have all finished, joined shifts as one; null when closed. */
export function openNow(shifts: readonly ResolvedShift[], now: Date): Date | null {
  let until: number | null = null;
  for (const s of [...shifts].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    const from = until ?? now.getTime();
    if (s.start.getTime() <= from && s.end.getTime() > from) until = s.end.getTime();
  }
  return until === null ? null : new Date(until);
}
