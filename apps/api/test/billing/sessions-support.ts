// The world of the A-06-05 cash session tests: a two-branch clinic (the main branch and «فرع اعزاز»)
// whose branches take a whole-hour zone where it is 10:xx now (setup links are checked against the
// database's time, so the clock stays at it), the base USD with an SYP rate, expense categories
// (one archived), and members: two desks and a doctor in the main branch (one desk with a
// registered device), an accountant of the main branch only, a desk of the second branch, and a
// second clinic. A session left open on an earlier day is written as the superuser (the clock
// cannot move a day ahead of the sessions' limits). Helpers call the session routes and read the
// clinic's rows as the superuser.
import { randomUUID } from 'node:crypto';
import { MySession, Session, SessionDay, ZReport } from '@shifa/contracts';
import { auditEvent, cashSession, cashSessionCurrency, realtimeOutbox } from '@shifa/db';
import { insertSaleMovement, superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { FixedClock } from '@shifa/testing';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { registered } from '../queue/support.ts';
import { get, patch, post, put } from '../scheduling/support.ts';
import {
  activeMember,
  addBranch,
  type Clinic,
  type TeamWorld,
  type TeamWorldOptions,
  teamWorld,
} from '../team/support.ts';

const HOUR = 3_600_000;
const DAY_MS = 24 * HOUR;

export interface Member {
  cookie: string;
  userId: string;
  membershipId: string;
}

export interface SessionWorld {
  world: TeamWorld;
  clinic: Clinic;
  /** The main branch and «فرع اعزاز». */
  main: string;
  second: string;
  owner: Member;
  desk: Member;
  deskTwo: Member;
  doctor: Member;
  accountant: Member;
  deskOfSecond: Member;
  /** A desk of every branch. */
  deskAll: Member;
  foreign: Clinic;
  zone: string;
  /** Today and yesterday in the branches' zone. */
  today: string;
  yesterday: string;
  categories: { stationery: string; hospitality: string; archived: string };
}

export async function sessionWorld(
  seed: number,
  options: Pick<TeamWorldOptions, 'storage'> = {},
): Promise<SessionWorld> {
  const start = new Date();
  const offset = ((10 - start.getUTCHours() + 36) % 24) - 12;
  const zone =
    offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${String(Math.abs(offset))}`;
  const local = (ms: number) => new Date(ms + offset * HOUR).toISOString().slice(0, 10);
  const world = await teamWorld(new FixedClock(start), seed, {
    clinicType: 'multi_branch',
    ...options,
  });
  const clinic = await world.clinic();
  const second = await addBranch(clinic.clinicId, 'فرع اعزاز');
  const at = (role: 'receptionist' | 'doctor' | 'accountant', branchId: string) =>
    activeMember(world, clinic, [{ role, branchId }]);
  const desk = await at('receptionist', clinic.branchId);
  await registered(world.app, desk.cookie, 'مكتب الاستقبال 1');
  const members = {
    desk,
    deskTwo: await at('receptionist', clinic.branchId),
    doctor: await at('doctor', clinic.branchId),
    accountant: await at('accountant', clinic.branchId),
    deskOfSecond: await at('receptionist', second),
    deskAll: await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]),
  };
  const foreign = await world.clinic();
  for (const [branchId, cookie] of [
    [clinic.branchId, clinic.owner.cookie],
    [second, clinic.owner.cookie],
    [foreign.branchId, foreign.owner.cookie],
  ] as const) {
    const res = await patch(world.app, `/branches/${branchId}`, { timeZone: zone }, cookie);
    if (res.statusCode !== 200) throw new Error(`zone: ${String(res.statusCode)} ${res.body}`);
  }
  const rate = await post(
    world.app,
    '/billing/rates',
    { currency: 'SYP', scope: 'clinic', receive: '130' },
    clinic.owner.cookie,
  );
  if (rate.statusCode !== 201) throw new Error(`rate: ${String(rate.statusCode)} ${rate.body}`);
  const saved = await put(
    world.app,
    '/billing/settings',
    {
      expectVersion: 0,
      expenseCategories: [
        { label: 'قرطاسية', archived: false },
        { label: 'ضيافة', archived: false },
        { label: 'صيانة', archived: true },
      ],
    },
    clinic.owner.cookie,
  );
  if (saved.statusCode !== 200) throw new Error(`categories: ${saved.body}`);
  const cats = saved.json<{ expenseCategories: { id: string; label: string }[] }>()
    .expenseCategories;
  const idOf = (label: string) => cats.find((c) => c.label === label)?.id ?? '';
  // A category is created active; archiving it is a second save.
  const archived = await put(
    world.app,
    '/billing/settings',
    {
      expectVersion: 1,
      expenseCategories: cats.map((c) => ({
        id: c.id,
        label: c.label,
        archived: c.label === 'صيانة',
      })),
    },
    clinic.owner.cookie,
  );
  if (archived.statusCode !== 200) throw new Error(`archive: ${archived.body}`);
  const ownerUser = (await get(world.app, '/auth/session', clinic.owner.cookie)).json<{
    userId: string;
  }>().userId;
  return {
    world,
    clinic,
    main: clinic.branchId,
    second,
    owner: {
      cookie: clinic.owner.cookie,
      userId: ownerUser,
      membershipId: clinic.ownerMembershipId,
    },
    foreign,
    zone,
    today: local(start.getTime()),
    yesterday: local(start.getTime() - DAY_MS),
    categories: {
      stationery: idOf('قرطاسية'),
      hospitality: idOf('ضيافة'),
      archived: idOf('صيانة'),
    },
    ...members,
  };
}

/** Floats of the three currencies in minor units. */
export const floats = (syp: string, tr: string, usd: string) => [
  { currency: 'SYP', minor: syp },
  { currency: 'TRY', minor: tr },
  { currency: 'USD', minor: usd },
];

export const openOf = (
  w: SessionWorld,
  cookie: string,
  body: { branchId?: string; float?: { currency: string; minor: string }[] } = {},
) =>
  post(
    w.world.app,
    '/billing/sessions',
    { branchId: body.branchId ?? w.main, float: body.float ?? floats('0', '0', '0') },
    cookie,
  );

export function sessionOf(res: LightMyRequestResponse, status = 200): Session {
  if (res.statusCode !== status) throw new Error(`session: ${String(res.statusCode)} ${res.body}`);
  return Session.parse(res.json());
}

/** Opens a session and answers it (201). */
export async function opened(
  w: SessionWorld,
  m: Member,
  float = floats('0', '0', '0'),
  branchId = w.main,
): Promise<Session> {
  return sessionOf(await openOf(w, m.cookie, { branchId, float }), 201);
}

export const mineOf = async (w: SessionWorld, cookie: string, branchId = w.main) => {
  const res = await get(w.world.app, `/billing/sessions/mine?branchId=${branchId}`, cookie);
  if (res.statusCode !== 200) throw new Error(`mine: ${String(res.statusCode)} ${res.body}`);
  return MySession.parse(res.json());
};

export const movementOf = (
  w: SessionWorld,
  id: string,
  kind: 'expenses' | 'safe-deposits' | 'float-adjustments',
  body: Record<string, unknown>,
  cookie: string,
) => {
  const command = { commandId: randomUUID(), deviceTime: new Date().toISOString() };
  return post(w.world.app, `/billing/sessions/${id}/${kind}`, { ...command, ...body }, cookie);
};

/** A count by amount of each currency (minor units). */
export const amounts = (syp: string, tr: string, usd: string) => [
  { currency: 'SYP', amount: syp },
  { currency: 'TRY', amount: tr },
  { currency: 'USD', amount: usd },
];

export const countOf = (
  w: SessionWorld,
  id: string,
  counts: unknown[],
  cookie: string,
  commandId: string = randomUUID(),
) => post(w.world.app, `/billing/sessions/${id}/count`, { commandId, counts }, cookie);

export const approveOf = (w: SessionWorld, id: string, cookie: string, note = 'تمت المراجعة') =>
  post(w.world.app, `/billing/sessions/${id}/approve`, { note }, cookie);

export const recountOf = (w: SessionWorld, id: string, cookie: string, note = 'أعد العد') =>
  post(w.world.app, `/billing/sessions/${id}/recount`, { note }, cookie);

export const remindOf = (w: SessionWorld, id: string, cookie: string) =>
  post(w.world.app, `/billing/sessions/${id}/remind`, {}, cookie);

export const dayOf = (w: SessionWorld, cookie: string, branchId: string, date = w.today) =>
  get(w.world.app, `/billing/sessions?branchId=${branchId}&date=${date}`, cookie);

export function dayBody(res: LightMyRequestResponse): SessionDay {
  if (res.statusCode !== 200) throw new Error(`day: ${String(res.statusCode)} ${res.body}`);
  return SessionDay.parse(res.json());
}

export const zReportOf = (w: SessionWorld, id: string, cookie: string, width = '80') =>
  get(w.world.app, `/billing/sessions/${id}/z-report?width=${width}`, cookie);

export function zBody(res: LightMyRequestResponse): ZReport {
  if (res.statusCode !== 200) throw new Error(`z: ${String(res.statusCode)} ${res.body}`);
  return ZReport.parse(res.json());
}

interface SessionError {
  code: string;
  message: string;
  details?: { path: string; reason?: string }[];
  sessionId?: string;
  sessionIds?: string[];
}

export const errorOf = (res: LightMyRequestResponse) => res.json<{ error: SessionError }>().error;
export const reasonOf = (res: LightMyRequestResponse) => errorOf(res).details?.[0]?.reason;

/** The session's currency entry. */
export const cur = (s: Session, currency: string) =>
  s.perCurrency.find((c) => c.currency === currency);

const db = () => superuserDb(workerDatabaseName());

/** A sale or refund as A-06-06 will write it (positive minor units). */
export function sale(
  w: SessionWorld,
  s: Session,
  m: Member,
  kind: 'sale' | 'refund',
  currency: 'SYP' | 'TRY' | 'USD',
  amountMinor: bigint,
  nonCash = false,
): Promise<void> {
  return insertSaleMovement({
    tenantId: w.clinic.clinicId,
    sessionId: s.id,
    kind,
    currency,
    amountMinor,
    createdBy: m.userId,
    nonCash,
  });
}

/**
 * A session of `m` in `branchId` opened yesterday and never closed (the clock cannot move a day):
 * written as the superuser with a float per currency.
 */
export async function leftOpen(
  w: SessionWorld,
  m: Member,
  branchId: string,
  floatMinor = 100000n,
): Promise<string> {
  const id = randomUUID();
  await db()
    .insert(cashSession)
    .values({
      tenantId: w.clinic.clinicId,
      id,
      branchId,
      memberId: m.membershipId,
      branchDay: w.yesterday,
      openedAt: new Date(Date.now() - DAY_MS),
      openedBy: m.userId,
    });
  await db()
    .insert(cashSessionCurrency)
    .values(
      (['SYP', 'TRY', 'USD'] as const).map((currency) => ({
        tenantId: w.clinic.clinicId,
        sessionId: id,
        currency,
        floatMinor,
      })),
    );
  return id;
}

/** The clinic's `billing.session_*` and `billing.close_*` audit rows, oldest first. */
export function sessionAudit(tenantId: string) {
  return db()
    .select()
    .from(auditEvent)
    .where(
      and(
        eq(auditEvent.tenantId, tenantId),
        inArray(auditEvent.event, [
          'billing.session_opened',
          'billing.session_closed',
          'billing.close_approved',
          'billing.close_sent_back',
        ]),
      ),
    )
    .orderBy(asc(auditEvent.at));
}

/** The `billing.session` signals written for the clinic. */
export async function sessionSignals(tenantId: string) {
  const rows = await db()
    .select()
    .from(realtimeOutbox)
    .where(eq(realtimeOutbox.tenantId, tenantId));
  return rows.map((r) => r.payload).filter((p) => p['kind'] === 'billing.session');
}

/** Switches a sensitive key on for a member (the owner's team route). */
export async function grant(w: SessionWorld, m: Member, key: string): Promise<void> {
  const res = await patch(
    w.world.app,
    `/team/members/${m.membershipId}`,
    { permissions: [{ key, granted: true }] },
    w.owner.cookie,
  );
  if (res.statusCode !== 200) throw new Error(`grant: ${String(res.statusCode)} ${res.body}`);
}

export { get, post, put };
