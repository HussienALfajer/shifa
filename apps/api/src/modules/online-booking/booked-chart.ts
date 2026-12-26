// On which chart an online booking goes, and whether the person may book at all (spec A-11a criteria
// 20, 25, 26, 40; slice A-11a-04), in the clinic's transaction. Someone booked for before is booked
// on the chart they are linked to; anyone else gets a new chart. What the clinic knows of either is never said: a chart whose online booking was stopped is
// asked to call, as one that is archived.
import { randomUUID } from 'node:crypto';
import type { BookingLimitOwn } from '@shifa/contracts';
import { PATIENT_BOOKING_RULES } from '@shifa/contracts';
import {
  accountActiveBookings,
  appointment,
  chartLink,
  onlineBooking,
  onlineChart,
  type Tx,
} from '@shifa/db';
import { and, desc, eq, gt, gte, inArray, isNull, lt, ne, or, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { isInReach, type PatientReach, type RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { namesByMember, notAnAskedMove } from '../appointments/index.ts';
import type { BookedPerson } from '../patient-account/index.ts';
import {
  alikeOnline,
  isBlockedAlike,
  joinTreatingDoctor,
  linkedChart,
  linkPhoneKey,
  type OnlinePerson,
  openLink,
  opensAs,
  registerOnlineChart,
} from '../patients/index.ts';
import { phoneToCall } from '../public-page/index.ts';
import { dayBounds, wallClockOf } from '../scheduling/index.ts';
import { damascusDay } from '../usage/index.ts';

export interface Booker extends PatientReach {
  /** The account's proven number. */
  phone: string;
  /** The accounts that number opened before: a new holder's limit is not a new one. */
  earlier: readonly string[];
  person: BookedPerson;
}

/** The chart: one the person is linked to, or a new one to be made. */
export type ChartPlan =
  | { patientId: string }
  | { patientId: null; alike: Awaited<ReturnType<typeof alikeOnline>> };

const callClinic = async (tx: Tx, branchId: string): Promise<ApiError> =>
  ApiError.online('call_clinic', { clinicPhone: await phoneToCall(tx, branchId) });

const typedOf = ({ person, phone }: Booker): OnlinePerson => ({
  givenName: person.givenName,
  fatherName: person.fatherName,
  familyName: person.familyName,
  sex: person.sex,
  birth: { birthDate: person.birthDate, estimated: person.birthDateEstimated },
  phoneE164: phone,
});

/**
 * Whether the chart they were last linked to books online no more: a phone corrected there ends the
 * link, never what the clinic said.
 */
async function wasStopped(tx: Tx, who: Booker): Promise<boolean> {
  const [last] = await tx
    .select({ patientId: chartLink.patientId })
    .from(chartLink)
    .where(and(eq(chartLink.accountId, who.accountId), eq(chartLink.personId, who.person.id)))
    .orderBy(desc(chartLink.endedAt))
    .limit(1);
  const chart = last && (await linkedChart(tx, last.patientId));
  return chart?.blocked === true;
}

/** The chart the person is linked to, and the link. */
async function linkOf(tx: Tx, who: Booker) {
  const [link] = await tx
    .select({ id: chartLink.id, patientId: chartLink.patientId })
    .from(chartLink)
    .where(
      and(
        eq(chartLink.accountId, who.accountId),
        eq(chartLink.personId, who.person.id),
        isNull(chartLink.endedAt),
      ),
    );
  return link;
}

/**
 * 409 `call_clinic` when the clinic takes no online booking of them. Nothing is written. With `lock`
 * the linked chart is held: a member who joins it with another finds this booking, or this booking
 * finds the chart that was kept.
 */
export async function planChart(
  tx: Tx,
  who: Booker,
  branchId: string,
  { lock = false } = {},
): Promise<ChartPlan> {
  let link = await linkOf(tx, who);
  if (link && lock) {
    await linkedChart(tx, link.patientId, true);
    // Joined while this waited: the link says where.
    link = await linkOf(tx, who);
  }
  if (link) {
    const chart = await linkedChart(tx, link.patientId, lock);
    if (!chart?.active || chart.blocked) throw await callClinic(tx, branchId);
    // Its phone may be another's (a second phone, an adult's consent): a link that stood on the
    // number alone ended when the clinic changed it.
    return { patientId: chart.id };
  }
  if (await wasStopped(tx, who)) {
    throw await callClinic(tx, branchId);
  }
  const alike = await alikeOnline(tx, who.person.id, typedOf(who));
  if (isBlockedAlike(alike)) throw await callClinic(tx, branchId);
  return { patientId: null, alike };
}

/** 409 `call_clinic` for a move of an appointment on a chart that books online no more. */
export async function assertChartBooks(tx: Tx, patientId: string, branchId: string) {
  const chart = await linkedChart(tx, patientId);
  if (!chart?.active || chart.blocked) throw await callClinic(tx, branchId);
}

const ACTIVE = ['booked', 'confirmed', 'waiting', 'in_room'] as const;
const TO_COME = ['booked', 'confirmed'] as const;

interface DayOf {
  memberId: string;
  startsAt: Date;
  zone: string;
  /** The appointment being moved: it counts in none. */
  moving?: string;
}

/** Of the person: on their chart, or booked by this account for them on whichever chart. */
const ofPerson = (tx: Tx, of: { accountId: string; personId: string; patientId: string | null }) =>
  or(
    of.patientId === null ? undefined : eq(appointment.patientId, of.patientId),
    inArray(
      appointment.id,
      tx
        .select({ id: onlineBooking.appointmentId })
        .from(onlineBooking)
        .where(
          and(eq(onlineBooking.accountId, of.accountId), eq(onlineBooking.personId, of.personId)),
        ),
    ),
  );

/**
 * 409 `limit_reached` `same_day`: one active booking of a person with a doctor on a day. Of one that is
 * out of the session's reach, `call_clinic` alone.
 */
export async function assertDayFree(
  tx: Tx,
  who: { reach: PatientReach; personId: string; patientId: string | null },
  at: DayOf,
): Promise<void> {
  const day = dayBounds(wallClockOf(at.startsAt, at.zone).date, at.zone);
  const [row] = await tx
    .select()
    .from(appointment)
    .where(
      and(
        ofPerson(tx, { ...who, accountId: who.reach.accountId }),
        eq(appointment.memberId, at.memberId),
        gte(appointment.startsAt, day.start),
        lt(appointment.startsAt, day.end),
        inArray(appointment.status, [...ACTIVE]),
        at.moving === undefined ? undefined : ne(appointment.id, at.moving),
        at.moving === undefined
          ? undefined
          : or(isNull(appointment.moveOfId), ne(appointment.moveOfId, at.moving)),
      ),
    )
    .orderBy(appointment.startsAt)
    .limit(1);
  if (!row) return;
  const own = await ownOf(tx, who.reach, row);
  // That there is one is what this session may not read (ADR-0069): the clinic says it.
  if (own === null && !isInReach(who.reach, row.tenantId)) throw await callClinic(tx, row.branchId);
  throw ApiError.online('limit_reached', { bookingLimit: { kind: 'same_day', own } });
}

/** The booking in the way, for whom it is: null of one that the clinic made, or that is out of reach. */
async function ownOf(
  tx: Tx,
  reach: PatientReach,
  row: typeof appointment.$inferSelect,
): Promise<z.infer<typeof BookingLimitOwn> | null> {
  const appointmentId = row.moveOfId ?? row.id;
  const { accountId, sessionId } = onlineBooking;
  const [mine] = await tx
    .select({ sessionId })
    .from(onlineBooking)
    .where(and(eq(onlineBooking.appointmentId, appointmentId), eq(accountId, reach.accountId)));
  const isTheirs = isInReach(reach, row.tenantId) || mine?.sessionId === reach.sessionId;
  if (!mine || !isTheirs) return null;
  const names = await namesByMember(tx, [row.memberId]);
  return {
    appointmentId,
    startsAt: (row.queueExpectedAt ?? row.startsAt).toISOString(),
    number: row.queueNumber,
    doctorName: names.get(row.memberId) ?? '',
  };
}

const DAY = 86_400_000;
/** Bookings a number makes in a clinic in a day, those it cancelled included. */
export const MADE_PER_DAY = 15;

/**
 * 409 `limit_reached` when the person or the number has as many bookings as they may; `call_clinic` of a
 * clinic that is out of the session's reach, as `assertDayFree`.
 */
export async function assertWithinLimits(
  tx: Tx,
  booker: Booker,
  patientId: string | null,
  at: DayOf & { tenantId: string; branchId: string },
  now: Date,
): Promise<void> {
  const accountIds = [booker.accountId, ...booker.earlier];
  const who = { accountId: booker.accountId, personId: booker.person.id, patientId };
  await assertDayFree(tx, { ...who, reach: booker }, at);
  const inClinic = await tx.$count(
    appointment,
    and(
      ofPerson(tx, who),
      notAnAskedMove,
      inArray(appointment.status, [...TO_COME]),
      gt(appointment.endsAt, now),
    ),
  );
  if (inClinic >= PATIENT_BOOKING_RULES.personInClinic) {
    if (!isInReach(booker, at.tenantId)) throw await callClinic(tx, at.branchId);
    throw ApiError.online('limit_reached', { bookingLimit: { kind: 'clinic', own: null } });
  }
  const made = await tx.$count(
    onlineBooking,
    and(
      inArray(onlineBooking.accountId, accountIds),
      gt(onlineBooking.createdAt, new Date(now.getTime() - DAY)),
    ),
  );
  const active = await accountActiveBookings(tx, accountIds, now);
  if (made >= MADE_PER_DAY || active >= PATIENT_BOOKING_RULES.account) {
    throw ApiError.online('limit_reached', { bookingLimit: { kind: 'account', own: null } });
  }
}

/** Makes the chart of the plan when it is new, and links the person to it. The chart's id. */
export async function chartOfPlan(
  tx: Tx,
  scope: RequestScope,
  plan: ChartPlan,
  who: Booker,
  of: { branchId: string; doctorId: string; hashKey: Buffer; now: Date; requestId: string },
): Promise<string> {
  const { tenantId } = scope;
  if (plan.patientId !== null) {
    await joinTreatingDoctor(tx, scope, plan.patientId, of.doctorId, of.requestId);
    return plan.patientId;
  }
  const patientId = randomUUID();
  const { similarId } = await registerOnlineChart(tx, scope, {
    ...of,
    id: patientId,
    person: typedOf(who),
    alike: plan.alike,
  });
  await tx.insert(onlineChart).values({ tenantId, patientId, similarId });
  const { accountId, person } = who;
  // Another clinic's word says nothing here of whose the number is (ADR-0069).
  const isProven = isInReach(who, tenantId);
  await openLink(
    tx,
    { scope, requestId: of.requestId, now: of.now },
    {
      accountId,
      personId: person.id,
      patientId,
      // Without its key the link ends when the chart goes together with one the clinic had.
      phoneHmac: isProven ? linkPhoneKey(of.hashKey, who.phone) : null,
      relation: person.relation,
      // The chart says what they typed: it is their own, a child's, or another adult's.
      why: isProven ? opensAs(person, person, damascusDay(of.now)) : null,
      how: 'booking',
    },
  );
  return patientId;
}

/** One booking or change of an account at a time, so its limits hold; until the end of `tx`. */
export async function lockAccount(tx: Tx, accountId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended('shifa.account:' || ${accountId}, 0))`,
  );
}
