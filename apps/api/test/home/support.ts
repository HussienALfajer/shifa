// The world of the A-13-02 tests: one synthetic day of a clinic with two branches (the main one and
// «فرع اعزاز») in which something waits for every role, over A-06's payment world. The clock starts
// at 06:xx and stands at 09:20 once the day is made. Helpers ask `GET /home`, and the length of the
// list each of its items opens, by the route that list uses.
import { randomUUID } from 'node:crypto';
import {
  type FollowUpsReminded,
  Home,
  type HomeItem,
  type HomeItemKey,
  Session,
  WaitingSessions,
  WaitingStatements,
} from '@shifa/contracts';
import {
  appointment,
  cashSession,
  exchangeRate,
  session,
  visit,
  visitFollowUpPlan,
} from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq, isNull } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { booked, chartId, workEveryDay } from '../appointments/support.ts';
import { planOf, shiftPlanBack } from '../billing/credit-support.ts';
import { openedFor, parsed } from '../billing/invoices-support.ts';
import {
  issued,
  issuedFor,
  leftOpen,
  openSession,
  type PaymentWorld,
  paymentWorld,
} from '../billing/payments-support.ts';
import { added, addendumOf, aged, signedNow } from '../clinical/signing-support.ts';
import { noted, openOf, saveOf, section, visited } from '../clinical/support.ts';
import { called, nextOf } from '../queue/call-support.ts';
import {
  arrived,
  at,
  cardOf,
  DAY,
  type DayWorld,
  type Member,
  moveTo,
  registered,
  slotAt,
  today,
  ZONE,
} from '../queue/support.ts';
import { issuedOn, rateFrom, reportOf, rewritten } from '../reports/reports-support.ts';
import { joinedIn, LAST, PREV, worked } from '../reports/statements-support.ts';
import { addException, leave } from '../scheduling/exception-support.ts';
import { get, patch, post } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import { activeMember } from '../team/support.ts';

export const dayPlus = (days: number, day = DAY): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

const db = () => superuserDb(workerDatabaseName());

export function ok(res: LightMyRequestResponse, status = 200): unknown {
  if (res.statusCode !== status) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}

export const askHome = (app: TestApp, cookie: string, branchId?: string) =>
  get(app, branchId === undefined ? '/home' : `/home?branchId=${branchId}`, cookie);
export const homeOf = async (app: TestApp, cookie: string, branchId?: string): Promise<Home> =>
  Home.parse(ok(await askHome(app, cookie, branchId)));

export const itemOf = (home: Home, key: HomeItemKey): HomeItem | undefined =>
  home.waiting.find((i) => i.key === key);
/** Each item's count by its key. */
export const countsOf = (home: Home): Partial<Record<HomeItemKey, number>> =>
  Object.fromEntries(home.waiting.map((i) => [i.key, i.count]));

export const askWaitingSessions = (app: TestApp, cookie: string, branchId?: string) =>
  get(app, `/billing/sessions/waiting${branchId ? `?branchId=${branchId}` : ''}`, cookie);
export const waitingSessions = async (app: TestApp, cookie: string, branchId?: string) =>
  WaitingSessions.parse(ok(await askWaitingSessions(app, cookie, branchId))).sessions;
export const askWaitingStatements = (app: TestApp, cookie: string) =>
  get(app, '/commissions/statements/waiting', cookie);
export const waitingStatements = async (app: TestApp, cookie: string) =>
  WaitingStatements.parse(ok(await askWaitingStatements(app, cookie))).items;

/** How many rows the list an item opens has for the reader in one branch. */
export const LISTS: Record<
  HomeItemKey,
  (app: TestApp, cookie: string, branchId: string) => Promise<number>
> = {
  own_drawer: async (app, cookie, branchId) => {
    const { session } = ok(
      await get(app, `/billing/sessions/mine?branchId=${branchId}`, cookie),
    ) as { session: { state: string } | null };
    return session?.state === 'not_closed' ? 1 : 0;
  },
  unsigned: async (app, cookie) => {
    const body = ok(await get(app, '/clinical/visits/unsigned', cookie)) as {
      overdue: unknown[];
      newAddenda: unknown[];
    };
    return body.overdue.length + body.newAddenda.length;
  },
  own_moving: (app, cookie, branchId) => LISTS.moving(app, cookie, branchId),
  drawers: async (app, cookie, branchId) => (await waitingSessions(app, cookie, branchId)).length,
  rates_stale: async (app, cookie, branchId) => {
    const { rates } = ok(await get(app, `/billing/rates/now?branchId=${branchId}`, cookie)) as {
      rates: { state: string }[];
    };
    return rates.filter((r) => r.state !== 'fresh').length;
  },
  requests: async (app, cookie, branchId) => {
    const { items } = ok(await get(app, `/booking/requests?branchId=${branchId}`, cookie)) as {
      items: unknown[];
    };
    return items.length;
  },
  moving: async (app, cookie, branchId) => {
    const { items } = ok(
      await get(app, `/scheduling/needs-moving?branchId=${branchId}`, cookie),
    ) as { items: unknown[] };
    return items.length;
  },
  messages: async (app, cookie, branchId) => {
    const { items } = ok(
      await get(app, `/messaging/tasks?branchId=${branchId}&filter=all`, cookie),
    ) as { items: unknown[] };
    return items.length;
  },
  follow_ups: async (app, cookie, branchId) => {
    const { items } = ok(await get(app, `/messaging/follow-ups?branchId=${branchId}`, cookie)) as {
      items: unknown[];
    };
    return items.length;
  },
  overdue: async (app, cookie, branchId) =>
    (await reportOf({ app, cookie }, 'installments', { basis: 'overdue', branchIds: branchId }))
      .groups.length,
  statements: async (app, cookie) => (await waitingStatements(app, cookie)).length,
  late_visits: async (app, cookie) => {
    const { doctors } = ok(await get(app, '/clinical/visits/unsigned/by-doctor', cookie)) as {
      doctors: { count: number }[];
    };
    return doctors.reduce((n, d) => n + d.count, 0);
  },
};

export interface HomeWorld extends PaymentWorld {
  app: TestApp;
  /** Reception and a doctor of the second branch alone. */
  deskOfSecond: Member;
  secondDoctor: Member;
  /** Doctor and reception everywhere. */
  twoRoles: Member;
  /** A doctor of the main branch who is reception in the second. */
  both: Member;
  /** Reception everywhere and accounts in the second branch. */
  accounts: Member;
  /** An assistant, whose role a test takes away. */
  leaver: Member;
}

/** Another branch's zone is the main one's: their days are the same day. */
export const zoned = async (app: TestApp, cookie: string, branchId: string, timeZone = ZONE) =>
  ok(await patch(app, `/branches/${branchId}`, { timeZone }, cookie));

/** The doctor's slot of `date` in `branchId`, for a new chart. */
export const slotIn = async (
  day: DayWorld,
  branchId: string,
  doctorId: string,
  time: string,
  date = DAY,
) =>
  booked(day.world.app, day.owner, {
    patientId: await chartId(day.world, day.clinic),
    branchId,
    doctorId,
    typeId: day.typeId,
    start: at(date, time),
  });

/** A draft of the doctor's opened `hours` ago with something written. */
export async function draft(day: DayWorld, doctor: Member, hours: number): Promise<string> {
  const { id } = visited(
    await openOf(day, doctor.cookie, {
      patientId: await chartId(day.world, day.clinic),
      visitTypeId: day.typeId,
      branchId: day.clinic.branchId,
    }),
  );
  noted(await saveOf(day, doctor.cookie, id, [section('plan', 'راحة')]));
  if (hours > 0) await aged(id, hours);
  return id;
}

/** A visit of the doctor's in `branchId` that wants the patient back `days` from today. */
export async function planned(
  day: DayWorld,
  branchId: string,
  doctor: Member,
  days: number,
): Promise<string> {
  const visitId = randomUUID();
  const tenantId = day.clinic.clinicId;
  await db()
    .insert(visit)
    .values({
      tenantId,
      id: visitId,
      patientId: await chartId(day.world, day.clinic),
      doctorMemberId: doctor.membershipId,
      branchId,
      typeId: day.typeId,
      templateUrl: 'https://shifa.example/templates/synthetic',
      templateVersion: 1,
    });
  await db()
    .insert(visitFollowUpPlan)
    .values({
      tenantId,
      visitId,
      interval: 'other',
      dueOn: dayPlus(days),
      setBy: randomUUID(),
      setAt: day.clock.now(),
    });
  return visitId;
}

/** The booking becomes one a patient asked for online, waiting since `since`. */
export const asked = (id: string, since: Date, day: DayWorld) =>
  rewritten((tx) =>
    tx
      .update(appointment)
      .set({
        approval: 'waiting',
        source: 'web',
        decideBy: new Date(day.clock.now().getTime() + 20 * 3_600_000),
        createdAt: since,
      })
      .where(eq(appointment.id, id)),
  );

/** A drawer of `m` in `branchId` counted empty, so its difference waits for a decision. */
export async function short(w: PaymentWorld, m: Member, branchId: string): Promise<Session> {
  const open = await openSession(w, m, branchId);
  return Session.parse(
    ok(
      await post(
        w.day.world.app,
        `/billing/sessions/${open.id}/count`,
        {
          commandId: randomUUID(),
          counts: ['SYP', 'TRY', 'USD'].map((currency) => ({ currency, amount: '0' })),
        },
        m.cookie,
      ),
    ),
  );
}

/** The drawer was opened yesterday and is still open. */
export const openedYesterday = (sessionId: string, day: DayWorld) =>
  rewritten((tx) =>
    tx
      .update(cashSession)
      .set({
        branchDay: dayPlus(-1),
        openedAt: new Date(day.clock.now().getTime() - 24 * 3_600_000),
      })
      .where(eq(cashSession.id, sessionId)),
  );

/** The clinic's rates of `currency` were entered yesterday. */
export const rateOfYesterday = (tenantId: string, currency: 'SYP' | 'TRY') =>
  rewritten((tx) =>
    tx
      .update(exchangeRate)
      .set({ effectiveAt: new Date(at(dayPlus(-1), '10:00')) })
      .where(
        and(
          eq(exchangeRate.tenantId, tenantId),
          eq(exchangeRate.currency, currency),
          isNull(exchangeRate.branchId),
        ),
      ),
  );

export async function homeWorld(seed: number): Promise<HomeWorld> {
  const w = await paymentWorld(seed);
  const { day, second, branchId, owner, doctor, otherDoctor } = w;
  const { world, clinic } = day;
  const { app } = world;
  await zoned(app, owner, second);
  const secondDoctor = await day.member('doctor');
  await workEveryDay(world, owner, secondDoctor.membershipId, second, { stepMinutes: 10 });
  const of = async (branch: string) => {
    const m = await activeMember(world, clinic, [{ role: 'receptionist', branchId: branch }]);
    day.cookies.add(m.cookie);
    await registered(app, m.cookie, `desk-${randomUUID().slice(0, 8)}`);
    return m;
  };
  const deskOfSecond = await of(second);
  const spare = await of(branchId);
  // Before the clock moves: a link is made by the database's clock.
  const withRoles = async (...roles: Parameters<typeof activeMember>[2]) => {
    const m = await activeMember(world, clinic, roles);
    day.cookies.add(m.cookie);
    return m;
  };
  const twoRoles = await withRoles(
    { role: 'doctor', branchId: null },
    { role: 'receptionist', branchId: null },
  );
  const both = await withRoles(
    { role: 'doctor', branchId },
    { role: 'receptionist', branchId: second },
  );
  const accounts = await withRoles(
    { role: 'receptionist', branchId: null },
    { role: 'accountant', branchId: second },
  );
  const leaver = await withRoles({ role: 'assistant', branchId });

  // The money: a debt and a draft of today, an instalment past its day, two ended months.
  await issued(w, '11:00', [{ serviceId: w.services.implant }]);
  await openedFor(w, '11:10');
  await issuedFor(w, await chartId(world, clinic), [{ serviceId: w.services.implant }], {
    branchId: second,
    doctor: secondDoctor,
  });
  const late = await issued(w, '11:20', [{ serviceId: w.services.implant }]);
  const plan = parsed(
    await planOf(w, late.invoice, {
      downPayment: '1000',
      installments: [
        { dueDate: dayPlus(1), amount: '2000' },
        { dueDate: dayPlus(31), amount: '2000' },
      ],
    }),
  );
  await shiftPlanBack(plan.id, 10);
  await issuedOn(plan.id, dayPlus(-20));
  for (const [m, month, time] of [
    [doctor, LAST, '11:30'],
    [otherDoctor, PREV, '11:30'],
  ] as const) {
    await joinedIn(m, PREV);
    await worked(w, time, {
      doctor: m,
      lines: [{ serviceId: w.services.implant }],
      paid: [{ on: `${month}-10`, currency: 'USD', amount: '5000' }],
    });
  }

  // The appointments: of today, of a doctor away tomorrow, and asked for online.
  const [a, b, c] = [
    await slotAt(day, doctor.membershipId, '09:00'),
    await slotAt(day, doctor.membershipId, '09:10'),
    await slotAt(day, doctor.membershipId, '09:30'),
  ];
  await slotAt(day, otherDoctor.membershipId, '09:50');
  await slotIn(day, second, secondDoctor.membershipId, '10:00');
  for (const [branch, m] of [
    [branchId, doctor],
    [second, secondDoctor],
  ] as const) {
    await slotIn(day, branch, m.membershipId, '09:00', dayPlus(1));
    await addException(app, owner, leave(branch, m.membershipId, dayPlus(1)));
  }
  const hoursAgo = (hours: number) => new Date(day.clock.now().getTime() - hours * 3_600_000);
  for (const [branch, m, time, hours] of [
    [branchId, otherDoctor, '10:30', 3],
    [branchId, otherDoctor, '10:50', 5],
    [second, secondDoctor, '10:30', 7],
  ] as const) {
    const { id } = await slotIn(day, branch, m.membershipId, time, dayPlus(2));
    await asked(id, hoursAgo(hours), day);
  }

  // The notes: two drafts left behind, and an addendum of a colleague's.
  await draft(day, doctor, 30);
  await draft(day, otherDoctor, 50);
  const signed = await draft(day, doctor, 0);
  await signedNow(day, doctor.cookie, signed);
  added(await addendumOf(day, otherDoctor.cookie, signed));

  // Patients their doctors want back, one of them reminded where no WhatsApp number is linked.
  const back = await planned(day, branchId, doctor, -2);
  await planned(day, branchId, doctor, 1);
  await planned(day, second, secondDoctor, 0);
  const reminded = ok(
    await post(
      app,
      '/messaging/follow-ups/remind',
      { commandId: randomUUID(), visitIds: [back] },
      w.desk.cookie,
    ),
  ) as FollowUpsReminded;
  if (reminded.manual !== 1) throw new Error(`reminded: ${JSON.stringify(reminded)}`);

  // The drawers: two whose difference waits, one of the desk's and one of accounts left open.
  await short(w, spare, branchId);
  await short(w, deskOfSecond, second);
  await openedYesterday(w.session.id, day);
  await leftOpen(w, w.accountant);

  // The morning: one done, one in the room, one waiting; the others have not come.
  await moveTo(day, '08:55');
  for (const { id } of [a, b, c]) await arrived(day, id);
  await moveTo(day, '09:10');
  const { queueId } = cardOf(await today(day), doctor.membershipId);
  called(await nextOf(day, w.desk.cookie, queueId));
  await moveTo(day, '09:20');
  called(await nextOf(day, w.desk.cookie, queueId));

  await rateOfYesterday(clinic.clinicId, 'SYP');
  await rateFrom(clinic.clinicId, 'TRY', '41', dayPlus(-1), { branchId: second });
  return { ...w, app, deskOfSecond, secondDoctor, twoRoles, both, accounts, leaver };
}

/** The person's sessions are in `branchId`, or in «كل الفروع». */
export const sessionIn = (m: { userId: string }, branchId: string | null) =>
  db().update(session).set({ activeBranchId: branchId }).where(eq(session.userId, m.userId));

/** The owner as a member of the clinic. */
export async function ownerOf(app: TestApp, cookie: string): Promise<{ userId: string }> {
  return ok(await get(app, '/auth/session', cookie)) as { userId: string };
}
