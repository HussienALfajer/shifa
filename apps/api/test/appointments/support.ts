// Helpers for the A-04-04 tests: a clinic whose doctors work every day (slots 09:00–13:00 and a
// queue 17:00–21:00, Asia/Damascus), dates two days ahead so nothing is past, the calls of the
// free-time and booking routes, and the clinic's appointment rows, history and audit rows read as
// the superuser. Instants are written in Damascus time (UTC+3, no daylight saving).
import { randomUUID } from 'node:crypto';
import { appointment, appointmentEvent, auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { addDays, DEFAULT_TIME_ZONE, todayIn } from '../../src/modules/scheduling/index.ts';
import { registered } from '../patients/support.ts';
import { queue, setWeek, slot } from '../scheduling/schedule-support.ts';
import { createType, errorOf, get, post, put } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import { type Clinic, type TeamWorld, useMemberLink } from '../team/support.ts';

export { errorOf, get, post };

/** The wall clock of `date` and `time` in Damascus as an ISO instant. */
export const at = (date: string, time: string): string =>
  new Date(`${date}T${time}:00+03:00`).toISOString();

/** A date `days` after today in Damascus (2 by default: never past, whatever the hour). */
export const ahead = (clock: { now(): Date }, days = 2): string =>
  addDays(todayIn(DEFAULT_TIME_ZONE, clock), days);

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** Slots 09:00–13:00 and a queue of `capacity` 17:00–21:00 every day, from today. */
export async function workEveryDay(
  world: TeamWorld,
  cookie: string,
  memberId: string,
  branchId: string,
  { capacity = 30, overbookLimit = 2, stepMinutes = 15 } = {},
): Promise<void> {
  await setWeek(world.app, cookie, memberId, {
    branchId,
    stepMinutes,
    overbookLimit,
    shifts: EVERY_DAY.flatMap((d) => [
      slot(d, '09:00', '13:00'),
      queue(d, '17:00', '21:00', capacity),
    ]),
  });
}

export interface CardBody {
  id: string;
  branchId: string;
  doctor: { memberId: string; name: string };
  patient: { id: string; displayName: string; fileNumber: number };
  type: { id: string; name: string; durationMinutes: number; colour: string };
  room: { id: string; name: string } | null;
  start: string;
  end: string;
  queue: { number: number; expectedAt: string; shiftStart: string; shiftEnd: string } | null;
  status: 'booked' | 'confirmed' | 'cancelled';
  overbooked: boolean;
  source: 'phone' | 'in_person';
  updatedAt: string;
}

export interface FreeTimeBody {
  timeZone: string;
  days: {
    date: string;
    shifts: {
      shiftId: string;
      start: string;
      end: string;
      mode: 'slot' | 'queue';
      overbookUsed: number;
      overbookLimit: number;
    }[];
    slots: { start: string; shiftId: string; freeRoomIds: string[]; taken?: boolean }[];
    queues: {
      shiftId: string;
      date: string;
      start: string;
      end: string;
      capacity: number;
      taken: number;
      nextNumber: number;
      nextExpectedAt: string;
    }[];
  }[];
  nextFreeDate: string | null;
  earliest: string | null;
}

export interface BookingInput {
  patientId: string;
  branchId: string;
  doctorId: string;
  typeId: string;
  start?: string | null;
  queue?: { date: string; shiftId: string } | null;
  roomId?: string | null;
  note?: string | null;
  source?: 'phone' | 'in_person';
  overbook?: boolean;
  id?: string;
}

/** A create body with a fresh id (unless given). */
export function bookingBody(input: BookingInput): Record<string, unknown> {
  return {
    id: randomUUID(),
    start: null,
    queue: null,
    roomId: null,
    note: null,
    source: 'phone',
    overbook: false,
    ...input,
  };
}

export function book(
  app: TestApp,
  cookie: string,
  body: Record<string, unknown>,
): Promise<LightMyRequestResponse> {
  return post(app, '/appointments', body, cookie);
}

/** Books and returns the card (throws on anything but 201). */
export async function booked(app: TestApp, cookie: string, input: BookingInput): Promise<CardBody> {
  const res = await book(app, cookie, bookingBody(input));
  if (res.statusCode !== 201) throw new Error(`book: ${String(res.statusCode)} ${res.body}`);
  return res.json<CardBody>();
}

export interface FreeTimeInput {
  branchId: string;
  doctorId: string;
  typeId: string;
  from: string;
  to?: string;
  includeTaken?: boolean;
}

export function freeTimeOf(
  app: TestApp,
  cookie: string,
  q: FreeTimeInput,
): Promise<LightMyRequestResponse> {
  const params = new URLSearchParams({
    branchId: q.branchId,
    doctorId: q.doctorId,
    typeId: q.typeId,
    from: q.from,
    to: q.to ?? q.from,
    ...(q.includeTaken === undefined ? {} : { includeTaken: String(q.includeTaken) }),
  });
  return get(app, `/scheduling/free-time?${params.toString()}`, cookie);
}

export async function freeTime(
  app: TestApp,
  cookie: string,
  q: FreeTimeInput,
): Promise<FreeTimeBody> {
  const res = await freeTimeOf(app, cookie, q);
  if (res.statusCode !== 200) throw new Error(`free time: ${String(res.statusCode)} ${res.body}`);
  return res.json<FreeTimeBody>();
}

/** A chart registered by the owner. */
export async function chartId(world: TeamWorld, clinic: Clinic): Promise<string> {
  return (await registered(world, clinic.owner.cookie)).id;
}

/** A 20-minute type with a 5-minute buffer, for every doctor, with `roomIds` (none by default). */
export async function typeId(
  world: TeamWorld,
  cookie: string,
  extra: Record<string, unknown> = {},
): Promise<string> {
  return (await createType(world.app, cookie, { durationMinutes: 20, bufferMinutes: 5, ...extra }))
    .id;
}

const db = () => superuserDb(workerDatabaseName());

/** The clinic's appointments, oldest first. */
export function appointmentsOf(tenantId: string) {
  return db()
    .select()
    .from(appointment)
    .where(eq(appointment.tenantId, tenantId))
    .orderBy(asc(appointment.createdAt), asc(appointment.queueNumber));
}

/** One appointment's history. */
export function historyOf(tenantId: string, id: string) {
  return db()
    .select()
    .from(appointmentEvent)
    .where(and(eq(appointmentEvent.tenantId, tenantId), eq(appointmentEvent.appointmentId, id)))
    .orderBy(asc(appointmentEvent.at));
}

/** The clinic's `appointment.created` rows of one appointment. */
export function createdAudit(tenantId: string, id: string) {
  return db()
    .select()
    .from(auditEvent)
    .where(
      and(
        eq(auditEvent.tenantId, tenantId),
        eq(auditEvent.event, 'appointment.created'),
        eq(auditEvent.targetId, id),
      ),
    );
}

/** Cancels an appointment as the superuser, as the cancel route would (reason, who, when). */
export async function cancelDirectly(tenantId: string, id: string): Promise<void> {
  await db()
    .update(appointment)
    .set({
      status: 'cancelled',
      cancelReason: 'clinic',
      cancelledBy: randomUUID(),
      cancelledAt: new Date(),
    })
    .where(and(eq(appointment.tenantId, tenantId), eq(appointment.id, id)));
}

/** The super admin lifts the clinic's practitioner limit (the plan's 10), so a file adds many. */
export async function openPractitionerLimit(world: TeamWorld, clinicId: string): Promise<void> {
  const res = await put(
    world.app,
    `/platform/clinics/${clinicId}/overrides/limits.practitioners`,
    { value: 100, reason: 'أطباء كثيرون لاختبار الحجز' },
    world.admin.cookie,
  );
  if (res.statusCode !== 200) throw new Error(`limit: ${String(res.statusCode)} ${res.body}`);
}

/** Adds a member with a sensitive key switched as given, set up through their link. */
export async function memberWith(
  world: TeamWorld,
  clinic: Clinic,
  role: 'receptionist' | 'assistant' | 'doctor',
  permissions: { key: string; granted: boolean }[],
): Promise<{ cookie: string; membershipId: string }> {
  const res = await post(
    world.app,
    '/team/members',
    { name: 'موظف تجريبي', phone: world.phone(), roles: [{ role, branchId: null }], permissions },
    clinic.owner.cookie,
  );
  if (res.statusCode !== 201) throw new Error(`member: ${String(res.statusCode)} ${res.body}`);
  const body = res.json<{ member: { id: string }; link: { url: string } }>();
  const cookie = await useMemberLink(world.app, body.link.url);
  return { cookie, membershipId: body.member.id };
}
