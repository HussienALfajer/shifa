// Helpers for the A-05-02 queue tests. The clock is the real time (the database's stamps follow
// it), and the test branch takes a zone without daylight saving in which it is 06:xx now, so its
// shifts of today (slots 09:00–13:00, a queue 17:00–21:00) can be booked first and then lived
// through by moving the clock forward, in steps under the clinic's idle sign-out that keep every
// session in use alive (the absolute limit is 12 h: a file stays within 10 h). Also the queue
// routes (today, search, list, arrive, no-show, devices) and the clinic's queue rows read as the
// superuser.
import { randomUUID } from 'node:crypto';
import {
  type QueueCard,
  type QueueEntry,
  QueueMoveResult,
  QueueToday,
  type QueueToday as QueueTodayBody,
} from '@shifa/contracts';
import { appointmentEvent, auditEvent, queueEntry, session } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { FixedClock } from '@shifa/testing';
import { and, asc, eq, like } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { damascusDay } from '../../src/modules/usage/index.ts';
import {
  booked,
  chartId,
  openPractitionerLimit,
  typeId,
  workEveryDay,
} from '../appointments/support.ts';
import { get, patch, post } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import {
  activeMember,
  type Clinic,
  type TeamWorld,
  type TeamWorldOptions,
  teamWorld,
} from '../team/support.ts';

export { get, post };

/** Zones without daylight saving, by their UTC offset in hours. */
const ZONES: Readonly<Record<number, string>> = {
  [-11]: 'Pacific/Pago_Pago',
  [-10]: 'Pacific/Honolulu',
  [-9]: 'Pacific/Gambier',
  [-8]: 'Pacific/Pitcairn',
  [-7]: 'America/Phoenix',
  [-6]: 'America/Regina',
  [-5]: 'America/Bogota',
  [-4]: 'America/La_Paz',
  [-3]: 'America/Argentina/Buenos_Aires',
  [-2]: 'America/Noronha',
  [-1]: 'Atlantic/Cape_Verde',
  0: 'Africa/Abidjan',
  1: 'Africa/Lagos',
  2: 'Africa/Maputo',
  3: 'Asia/Riyadh',
  4: 'Asia/Dubai',
  5: 'Asia/Tashkent',
  6: 'Asia/Dhaka',
  7: 'Asia/Bangkok',
  8: 'Asia/Singapore',
  9: 'Asia/Tokyo',
  10: 'Australia/Brisbane',
  11: 'Pacific/Guadalcanal',
  12: 'Pacific/Tarawa',
};

const START = new Date();
/**
 * The offset (hours) at which START is 06:xx local: the latest move (17:05, the evening queue)
 * then stays under the sessions' 12-hour absolute limit whatever minute the run starts at (from
 * 05:xx a run started in an hour's first five minutes lost every session at 17:05).
 */
const OFFSET = (() => {
  const offset = 6 - START.getUTCHours();
  return offset < -11 ? offset + 24 : offset;
})();
/** The test branch's zone. */
export const ZONE = ZONES[OFFSET] ?? 'Africa/Abidjan';
const pad = (n: number) => String(Math.abs(n)).padStart(2, '0');
const SUFFIX = `${OFFSET < 0 ? '-' : '+'}${pad(OFFSET)}:00`;

/** The wall clock of `date` and `time` in the test branch's zone as an ISO instant. */
export const at = (date: string, time: string): string =>
  new Date(`${date}T${time}:00${SUFFIX}`).toISOString();

/** Today in the test branch's zone. */
export const DAY = new Date(START.getTime() + OFFSET * 3_600_000).toISOString().slice(0, 10);
export const NEXT_DAY = addDays(DAY, 1);
/**
 * Today in Damascus as the run starts, by which the product counts what belongs to no branch: an
 * age, a doctor's statement month. From 18:00 to 21:00 UTC it is the day before DAY.
 */
export const DAMASCUS_DAY = damascusDay(START);

export interface Member {
  cookie: string;
  membershipId: string;
  userId: string;
}

export interface DayWorld {
  world: TeamWorld;
  clinic: Clinic;
  clock: FixedClock;
  owner: string;
  desk: Member;
  typeId: string;
  /** Sessions kept alive while the clock moves. */
  cookies: Set<string>;
  /** A new doctor working every day (slots 09:00–13:00 at `step`, a queue 17:00–21:00). */
  doctor: (step?: number) => Promise<Member>;
  /** A member with the role (a spare one first), kept alive. */
  member: (role: 'receptionist' | 'assistant' | 'accountant' | 'doctor') => Promise<Member>;
}

/** Moves the clock forward to `time` of `date` (DAY), touching every kept session on the way. */
export async function moveTo(w: DayWorld, time: string, date = DAY): Promise<void> {
  const target = new Date(at(date, time)).getTime();
  if (target < w.clock.now().getTime()) throw new Error(`the clock is already past ${time}`);
  const STEP = 10 * 60_000;
  for (;;) {
    const left = target - w.clock.now().getTime();
    w.clock.advanceBy(Math.min(STEP, left));
    for (const cookie of w.cookies) {
      const res = await get(w.world.app, '/auth/session', cookie);
      if (res.statusCode !== 200) throw new Error(`session lost: ${String(res.statusCode)}`);
    }
    if (left <= STEP) return;
  }
}

/** Past the sessions' 12 hours: the clock jumps, and every session begins anew there. */
export async function jumpTo(w: DayWorld, time: string, date = DAY): Promise<void> {
  const now = new Date(at(date, time));
  w.clock.advanceBy(now.getTime() - w.clock.now().getTime());
  const expiresAt = new Date(now.getTime() + 12 * 3_600_000);
  await superuserDb(workerDatabaseName())
    .update(session)
    .set({ createdAt: now, lastActiveAt: now, expiresAt });
}

type Role = 'receptionist' | 'assistant' | 'accountant' | 'doctor';

/** Members and clinics made before the clock moves (see `dayWorld`). */
const SPARE: readonly Role[] = ['doctor', 'doctor', 'doctor', 'accountant'];
const SPARE_CLINICS = 2;

/**
 * A clinic of the tests. Setup links are checked against the database's time with one hour of
 * slack (A-01 policies), so members and clinics cannot be created once the clock has moved hours
 * ahead of it: the spare members and clinics are made first and handed out by `member`, `doctor`
 * and `world.clinic()` (each owner kept alive), new ones only once the spares are used up.
 */
export async function dayWorld(
  seed: number,
  options: Pick<
    TeamWorldOptions,
    | 'realtime'
    | 'storage'
    | 'pdf'
    | 'forwardLogs'
    | 'clinicalContent'
    | 'patientAppSince'
    | 'patientApp'
    | 'whatsapp'
  > = {},
): Promise<DayWorld> {
  const clock = new FixedClock(START < new Date() ? new Date() : START);
  const base = await teamWorld(clock, seed, options);
  const clinic = await base.clinic();
  const owner = clinic.owner.cookie;
  const zone = await patch(base.app, `/branches/${clinic.branchId}`, { timeZone: ZONE }, owner);
  if (zone.statusCode !== 200) throw new Error(`zone: ${String(zone.statusCode)} ${zone.body}`);
  await openPractitionerLimit(base, clinic.clinicId);
  const cookies = new Set<string>([owner]);
  await withDevice(base.app, owner);
  const create = async (role: Role) => {
    const m = await activeMember(base, clinic, [{ role, branchId: null }]);
    cookies.add(m.cookie);
    // OD-180: a reception session writes from a registered device; a doctor's own queue needs none.
    if (role === 'receptionist' || role === 'assistant') await withDevice(base.app, m.cookie);
    return m;
  };
  const spares: { role: Role; member: Member }[] = [];
  for (const role of SPARE) spares.push({ role, member: await create(role) });
  const spareClinics: Clinic[] = [];
  for (let i = 0; i < SPARE_CLINICS; i += 1) {
    const c = await base.clinic();
    cookies.add(c.owner.cookie);
    await withDevice(base.app, c.owner.cookie);
    spareClinics.push(c);
  }
  const member = async (role: Role) => {
    const i = spares.findIndex((s) => s.role === role);
    const spare = i >= 0 ? spares.splice(i, 1)[0] : undefined;
    return spare ? spare.member : create(role);
  };
  const world: TeamWorld = {
    ...base,
    clinic: async () => spareClinics.shift() ?? base.clinic(),
  };
  const desk = await create('receptionist');
  const type = await typeId(world, owner, { durationMinutes: 10, bufferMinutes: 0 });
  return {
    world,
    clinic,
    clock,
    owner,
    desk,
    typeId: type,
    cookies,
    member,
    doctor: async (step = 10) => {
      const d = await member('doctor');
      await workEveryDay(world, owner, d.membershipId, clinic.branchId, { stepMinutes: step });
      return d;
    },
  };
}

/** Binds a fresh reception device to the session (OD-180: reception writes need one). */
async function withDevice(app: TestApp, cookie: string): Promise<void> {
  await registered(app, cookie, `test-${randomUUID().slice(0, 8)}`);
}

/**
 * A member with the role and no device bound to their session (OD-180's refusals), kept alive.
 * Made before the clock moves far (setup links: see `dayWorld`).
 */
export async function bareMember(w: DayWorld, role: Role): Promise<Member> {
  const m = await activeMember(w.world, w.clinic, [{ role, branchId: null }]);
  w.cookies.add(m.cookie);
  return m;
}

/** Books a slot of `doctorId` at `time` of `date` (DAY) for a new chart; its id. */
export async function slotAt(w: DayWorld, doctorId: string, time: string, date = DAY) {
  return booked(w.world.app, w.owner, {
    patientId: await chartId(w.world, w.clinic),
    branchId: w.clinic.branchId,
    doctorId,
    typeId: w.typeId,
    start: at(date, time),
  });
}

/** Books the next number of `doctorId`'s 17:00 queue of `date` (DAY) for a new chart. */
export async function queueBooking(w: DayWorld, doctorId: string, date = DAY) {
  return booked(w.world.app, w.owner, {
    patientId: await chartId(w.world, w.clinic),
    branchId: w.clinic.branchId,
    doctorId,
    typeId: w.typeId,
    queue: { date, shiftId: '17:00' },
  });
}

/** A queue write's body: a fresh command id and the clock's time as the device's. */
export const command = (clock: FixedClock, extra: Record<string, unknown> = {}) => ({
  commandId: randomUUID(),
  deviceTime: clock.now().toISOString(),
  ...extra,
});

export const arriveOf = (app: TestApp, cookie: string, id: string, body: Record<string, unknown>) =>
  post(app, `/appointments/${id}/arrive`, body, cookie);

export const noShowOf = (app: TestApp, cookie: string, id: string, body: Record<string, unknown>) =>
  post(app, `/appointments/${id}/no-show`, body, cookie);

/** The answer of a queue write that must succeed (200), checked against its contract. */
export function moved(res: LightMyRequestResponse): { entry: QueueEntry; card: QueueCard } {
  if (res.statusCode !== 200) throw new Error(`queue write: ${String(res.statusCode)} ${res.body}`);
  return QueueMoveResult.parse(res.json());
}

export async function arrived(w: DayWorld, id: string, cookie = w.desk.cookie) {
  return moved(await arriveOf(w.world.app, cookie, id, command(w.clock)));
}

export const todayOf = (app: TestApp, cookie: string, branchId: string) =>
  get(app, `/queue/today?branchId=${branchId}`, cookie);

/** `GET /queue/today` (200 expected), checked against its contract. */
export async function today(w: DayWorld, cookie = w.desk.cookie): Promise<QueueTodayBody> {
  const res = await todayOf(w.world.app, cookie, w.clinic.branchId);
  if (res.statusCode !== 200) throw new Error(`today: ${String(res.statusCode)} ${res.body}`);
  return QueueToday.parse(res.json());
}

/** The card of `doctorId` in today's answer. */
export function cardOf(body: QueueTodayBody, doctorId: string): QueueCard {
  const card = body.cards.find((c) => c.doctor.memberId === doctorId);
  if (!card) throw new Error('no card for the doctor');
  return card;
}

export const registerOf = (app: TestApp, cookie: string, body: Record<string, unknown>) =>
  post(app, '/devices', body, cookie);

export async function registered(app: TestApp, cookie: string, label: string) {
  const res = await registerOf(app, cookie, { label });
  if (res.statusCode !== 201) throw new Error(`device: ${String(res.statusCode)} ${res.body}`);
  return res.json<{ deviceId: string; label: string }>();
}

export const errorOf = (res: LightMyRequestResponse) =>
  res.json<{
    error: { code: string; status?: string; details?: unknown; stale?: unknown; fields?: unknown };
  }>().error;

const db = () => superuserDb(workerDatabaseName());

/** The clinic's queue audit rows (`queue.*`), oldest first. */
export function queueAudit(tenantId: string) {
  return db()
    .select()
    .from(auditEvent)
    .where(and(eq(auditEvent.tenantId, tenantId), like(auditEvent.event, 'queue.%')))
    .orderBy(asc(auditEvent.at));
}

/** One appointment's history rows. */
export function eventsOf(tenantId: string, id: string) {
  return db()
    .select()
    .from(appointmentEvent)
    .where(and(eq(appointmentEvent.tenantId, tenantId), eq(appointmentEvent.appointmentId, id)))
    .orderBy(asc(appointmentEvent.at));
}

/** The clinic's queue entries. */
export function entriesOf(tenantId: string) {
  return db().select().from(queueEntry).where(eq(queueEntry.tenantId, tenantId));
}

export { activeMember, type Clinic };
