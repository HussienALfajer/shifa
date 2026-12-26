// Spec A-11b criteria 15, 16, 20, 40, 46, 47, 59, 73, 75 (slice A-11b-04): the day of an appointment in the
// app: «الرئيسية», confirming, withdrawing a move, how near to be told, and arriving by the code of the
// day on the branch's screen, which the reception may take back until the call.
import { randomUUID } from 'node:crypto';
import {
  CheckInResult,
  MyAppointment,
  type MyAppointmentDetail,
  MyTurn,
  PatientAppSettings,
  PatientHome,
} from '@shifa/contracts';
import { messageReply, queueCall, turnAlert } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CheckInCodes } from '../../src/modules/identity/index.ts';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { reschedule } from '../appointments/lifecycle-support.ts';
import { booked as deskBooked } from '../appointments/support.ts';
import {
  at,
  booked,
  bookedFor,
  DAY,
  listOf,
  mineOf,
  moveOf,
  NEXT_DAY,
  type OnlineWorld,
  onlineWorld,
  slot,
} from '../online-booking/support.ts';
import { get, online, post, put } from '../public-page/support.ts';
import { backOf, called, carded, nextOf } from '../queue/call-support.ts';
import { cardOf, command, moveTo, today } from '../queue/support.ts';
import { type App, type AppWorld, db, ok, said, withApps, withOwnChart } from './support.ts';

let w: OnlineWorld & AppWorld;
beforeAll(async () => {
  w = withApps(await onlineWorld(2028_01_05));
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
});

const homeOf = async (app: App) => PatientHome.parse(await app.call('GET', '/patient/home'));
const turnOf = async (app: App, id: string) =>
  MyTurn.parse(await app.call('GET', `/patient/appointments/${id}/turn`));
const alertsRaw = (app: App, id: string, near: number | null, travelMinutes: number | null) =>
  app.raw('PUT', `/patient/appointments/${id}/alerts`, { near, travelMinutes });
type Seen = Pick<MyAppointmentDetail, 'id' | 'updatedAt'>;
const confirmRaw = (app: App, seen: Seen, commandId = randomUUID(), pressedAt?: Date) =>
  app.raw('POST', `/patient/appointments/${seen.id}/confirm`, {
    commandId,
    expectedUpdatedAt: seen.updatedAt,
    ...(pressedAt ? { pressedAt: pressedAt.toISOString() } : {}),
  });
const codeOf = (date = DAY, { clinicId: tenantId, branchId } = w.clinic) =>
  w.app.app.get(CheckInCodes).of({ tenantId, branchId, date });
const arriveRaw = (app: App, code: string, appointmentIds?: string[]) =>
  app.raw('POST', '/patient/check-in', {
    commandId: randomUUID(),
    code,
    ...(appointmentIds ? { appointmentIds } : {}),
  });
const arrive = async (...of: Parameters<typeof arriveRaw>) =>
  CheckInResult.parse(ok(await arriveRaw(...of)));
async function letIn(selfCheckIn: boolean): Promise<void> {
  const url = '/settings/patient-app';
  const { kinds, nearDefault, version } = PatientAppSettings.parse(
    ok(await get(w.app, url, w.owner)),
  );
  const body = { commandId: randomUUID(), kinds, nearDefault, selfCheckIn, expectVersion: version };
  ok(await put(w.app, url, body, w.owner));
}

describe('before the day begins (06:xx)', () => {
  it('home holds today’s turns, the next, and what is new', async () => {
    const app = await w.phoneApp();
    const nothing = { turns: [], upcoming: [], newPapers: [], consentNeeded: [], unavailable: [] };
    expect(await homeOf(app)).toEqual({ ...nothing, total: 0, unread: 0 });
    const mine = await booked(w, app, slot('10:00'));
    const next = await booked(w, app, slot('10:00', NEXT_DAY), {
      personId: mine.person.id ?? '',
    });
    const home = await homeOf(app);
    expect(home.turns.map((t) => [t.appointment.id, t.turn?.state])).toEqual([
      [mine.id, 'before_arrival'],
    ]);
    expect(home.turns[0]?.turn).toMatchObject({
      yours: null,
      ahead: null,
      startsAt: at(DAY, '10:00'),
      arrival: null,
      calls: [],
      leaveAt: null,
      alerts: { near: 3, travelMinutes: null },
    });
    expect(home.upcoming.map((a) => a.id)).toEqual([next.id]);
    expect(home.total).toBe(2);
  });

  it('«تأكيد» once, of the time that was seen', async () => {
    const app = await w.phoneApp();
    const mine = await booked(w, app, slot('10:10'));
    expect(mine.allowed).toContain('confirm');
    const stale = { id: mine.id, updatedAt: at(DAY, '01:00') };
    expect(said(await confirmRaw(app, stale))).toEqual([409, 'stale']);
    const commandId = randomUUID();
    const first = MyAppointment.parse(ok(await confirmRaw(app, mine, commandId)));
    expect(first.confirmed).not.toBeNull();
    expect(first.allowed).not.toContain('confirm');
    expect(MyAppointment.parse(ok(await confirmRaw(app, mine, commandId))).confirmed).toEqual(
      first.confirmed,
    );
    // Moved, it waits to be confirmed again.
    const again = MyAppointment.parse(
      ok(await moveOf(app, await mineOf(app, mine.id), at(DAY, '10:20'))),
    );
    expect(again.confirmed).toBeNull();
    const stranger = await w.phoneApp();
    expect((await confirmRaw(stranger, again)).statusCode).toBe(404);
  });

  // Audit PUB-03: they wrote «إلغاء» to the clinic, then changed their mind here.
  const wrote = async (
    kind: 'cancel_request' | 'unclear',
    id: string,
    startsAt: string,
    when = w.clock.now(),
  ) => {
    const [reply] = await db()
      .insert(messageReply)
      .values({
        tenantId: w.clinic.clinicId,
        kind,
        branchId: w.clinic.branchId,
        appointmentId: id,
        subjectAt: new Date(startsAt),
        at: when,
      })
      .returning({ id: messageReply.id });
    if (!reply) throw new Error('no reply');
    return reply.id;
  };
  const outcomeOf = async (id: string) => {
    const [row] = await db().select().from(messageReply).where(eq(messageReply.id, id));
    return row && [row.outcome, row.handledBy];
  };
  const minutesAgo = (n: number) => new Date(w.clock.now().getTime() - n * 60_000);

  it('«تأكيد» answers the cancellation they had asked for by WhatsApp', async () => {
    const app = await w.phoneApp();
    const mine = await booked(w, app, slot('10:50'));
    const asks = () => wrote('cancel_request', mine.id, at(DAY, '10:50'));
    const first = await asks();
    const confirmed = MyAppointment.parse(ok(await confirmRaw(app, mine)));
    expect(confirmed.confirmed).not.toBeNull();
    expect(await outcomeOf(first)).toEqual(['confirmed', null]);
    // The desk that still has it on its screen cancels nothing.
    const late = await post(
      w.app,
      `/messaging/replies/${first}/keep`,
      { commandId: randomUUID() },
      w.owner,
    );
    expect(said(late)).toEqual([409, 'reply_handled']);
    // Asked again after it, and confirmed again.
    const second = await asks();
    ok(await confirmRaw(app, await mineOf(app, mine.id), randomUUID(), w.clock.now()));
    expect(await outcomeOf(second)).toEqual(['confirmed', null]);
  });

  // The phone had no internet when they pressed it, and they wrote to the clinic since.
  it('«تأكيد» that waited on the phone leaves a cancellation asked for after it', async () => {
    const app = await w.phoneApp();
    const mine = await booked(w, app, slot('12:50'));
    const before = await wrote('unclear', mine.id, at(DAY, '12:50'), minutesAgo(30));
    const after = await wrote('cancel_request', mine.id, at(DAY, '12:50'), minutesAgo(10));
    const commandId = randomUUID();
    const sent = await confirmRaw(app, mine, commandId, minutesAgo(20));
    expect(MyAppointment.parse(ok(sent)).confirmed).not.toBeNull();
    expect(await outcomeOf(before)).toEqual(['confirmed', null]);
    expect(await outcomeOf(after)).toEqual([null, null]);
    // Its answer was lost: sent again, it says no more; nor does one that names no time.
    const now = await mineOf(app, mine.id);
    ok(await confirmRaw(app, mine, commandId, minutesAgo(20)));
    ok(await confirmRaw(app, now, randomUUID(), minutesAgo(20)));
    ok(await confirmRaw(app, now));
    expect(await outcomeOf(after)).toEqual([null, null]);
    // A phone whose clock is ahead speaks for no time to come.
    const later = await wrote('unclear', mine.id, at(DAY, '12:50'), minutesAgo(-5));
    ok(await confirmRaw(app, now, randomUUID(), minutesAgo(-60)));
    expect(await outcomeOf(after)).toEqual(['confirmed', null]);
    expect(await outcomeOf(later)).toEqual([null, null]);
  });

  it('a move that waits is withdrawn, and the time stays', async () => {
    const app = await w.phoneApp();
    const mine = await booked(w, app, slot('10:30'));
    const url = `/patient/appointments/${mine.id}/move`;
    expect(said(await app.raw('DELETE', url))).toEqual([409, 'request_handled']);
    await online(w, w.dentist, { approval: true });
    try {
      const asked = MyAppointment.parse(ok(await moveOf(app, mine, at(DAY, '10:40'))));
      expect(asked.move).toMatchObject({ state: 'waiting', startsAt: at(DAY, '10:40') });
      const kept = MyAppointment.parse(await app.call('DELETE', url));
      expect(kept).toMatchObject({ move: null, startsAt: at(DAY, '10:30') });
      expect(said(await app.raw('DELETE', url))).toEqual([409, 'request_handled']);
    } finally {
      await online(w, w.dentist, { approval: false });
    }
    // The time asked for is free again.
    await booked(w, await w.phoneApp(), slot('10:40'));
  });

  it('how near and how far is kept, and is the next appointment’s choice too', async () => {
    const app = await w.phoneApp();
    const mine = await booked(w, app, slot('11:00'));
    const saved = MyTurn.parse(ok(await alertsRaw(app, mine.id, 5, 30)));
    expect(saved.alerts).toEqual({ near: 5, travelMinutes: 30 });
    // Ten minutes early, and half an hour away.
    expect(saved.leaveAt).toBe(at(DAY, '10:20'));
    expect((await turnOf(app, mine.id)).alerts).toEqual(saved.alerts);
    const whom = { personId: mine.person.id ?? '' };
    const later = await booked(w, app, slot('11:10', addDays(DAY, 2)), whom);
    expect(said(await alertsRaw(app, later.id, 5, null))).toEqual([409, 'not_today']);
    const second = await bookedFor(w, app, slot('11:10'), 3);
    expect((await turnOf(app, second.id)).alerts).toEqual(saved.alerts);
    ok(await alertsRaw(app, second.id, null, null));
    // One's own appointment keeps what was chosen for it.
    expect((await turnOf(app, mine.id)).alerts).toEqual(saved.alerts);
    expect((await alertsRaw(app, mine.id, 4, null)).statusCode).toBe(400);
    expect((await alertsRaw(await w.phoneApp(), mine.id, 2, null)).statusCode).toBe(404);
  });
});

describe('«سجّل وصولي» (criteria 20, 47, 73)', () => {
  it('says why not: off, a wrong code, nothing today, waiting, too early', async () => {
    const app = await w.phoneApp();
    await booked(w, app, slot('11:20'));
    expect(said(await arriveRaw(app, codeOf()))).toEqual([409, 'check_in_off']);
    await letIn(true);
    // Yesterday's, another branch's, and one of nowhere are all the same.
    const other = await w.world.clinic();
    for (const code of [codeOf(addDays(DAY, -1)), codeOf(DAY, other), '2222']) {
      expect(said(await arriveRaw(app, code))).toEqual([409, 'code_invalid']);
    }
    const early = await arriveRaw(app, codeOf());
    expect(said(early)).toEqual([409, 'too_early']);
    expect(early.json<{ error: { opensAt: string } }>().error.opensAt).toBe(at(DAY, '09:20'));

    const tomorrow = await w.phoneApp();
    await booked(w, tomorrow, slot('11:20', NEXT_DAY));
    expect(said(await arriveRaw(tomorrow, codeOf()))).toEqual([409, 'nothing_today']);

    const asking = await w.phoneApp();
    await online(w, w.dentist, { approval: true });
    await booked(w, asking, slot('11:30'));
    await online(w, w.dentist, { approval: false });
    expect(said(await arriveRaw(asking, codeOf()))).toEqual([409, 'approval_waiting']);
  });

  it('stops after ten wrong codes in an hour, and a right one does not count', async () => {
    const app = await w.phoneApp();
    await booked(w, app, slot('11:40', NEXT_DAY));
    expect(said(await arriveRaw(app, codeOf()))).toEqual([409, 'nothing_today']);
    for (let i = 0; i < 10; i += 1) {
      expect(said(await arriveRaw(app, '2222'))).toEqual([409, 'code_invalid']);
    }
    const res = await arriveRaw(app, codeOf());
    expect(res.statusCode).toBe(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('marks arrived with a number, twice the same, and asks who of a family came', async () => {
    const app = await w.phoneApp();
    const mine = await booked(w, app, slot('09:00'));
    const family = await w.phoneApp();
    const one = await booked(w, family, slot('09:10'));
    const two = await bookedFor(w, family, slot('09:20'), 4);
    const undone = await w.phoneApp();
    const taken = await booked(w, undone, slot('09:30'));
    await moveTo(w, '07:40');
    const { allowed } = await mineOf(app, mine.id);
    expect(allowed).toContain('check_in');
    // As scanned.
    const first = await arrive(app, `SHIFA-${codeOf()}`);
    expect(first).toEqual({
      arrived: [{ appointmentId: mine.id, at: w.clock.now().toISOString(), number: 1 }],
      choose: [],
    });
    expect(await arrive(app, codeOf().toLowerCase())).toEqual(first);
    const turn = await turnOf(app, mine.id);
    expect(turn).toMatchObject({ state: 'waiting', yours: 1, ahead: 0, arrival: 'patient' });
    expect(turn.allowed).not.toContain('check_in');

    const asked = await arrive(family, codeOf());
    expect(asked.arrived).toEqual([]);
    expect(asked.choose.map((a) => a.id).sort()).toEqual([one.id, two.id].sort());
    const came = await arrive(family, codeOf(), [two.id]);
    expect(came.arrived.map((a) => [a.appointmentId, a.number])).toEqual([[two.id, 2]]);
    // Somebody else's is not theirs to say.
    expect(said(await arriveRaw(family, codeOf(), [mine.id]))).toEqual([409, 'nothing_today']);
    expect((await turnOf(family, one.id)).state).toBe('before_arrival');

    // The reception: «ليس هنا», until the call.
    ok(await arriveRaw(undone, codeOf()));
    const undo = async (id: string) => {
      const { version } = cardOf(await today(w), w.dentist.membershipId);
      const body = command(w.clock, { expectVersion: version });
      return post(w.app, `/appointments/${id}/undo-arrival`, body, w.desk.cookie);
    };
    expect((await undo(taken.id)).statusCode).toBe(200);
    const back = await turnOf(undone, taken.id);
    expect(back).toMatchObject({ state: 'before_arrival', arrival: 'undone' });
    expect(back.allowed).not.toContain('check_in');
    expect(said(await arriveRaw(undone, codeOf()))).toEqual([409, 'reception_only']);

    const { queueId } = cardOf(await today(w), w.dentist.membershipId);
    const { call } = called(await nextOf(w, w.dentist.cookie, queueId));
    expect(call?.ticketNumber).toBe(1);
    expect(said(await undo(mine.id))).toEqual([409, 'already_called']);
    const now = await turnOf(app, mine.id);
    expect(now).toMatchObject({ state: 'called', now: 1, yours: 1 });
    expect(now.room).not.toBe('');
    expect(now.calls).toHaveLength(1);
    const calls = await db().$count(queueCall, eq(queueCall.appointmentId, mine.id));
    expect(calls).toBe(1);
    // Five minutes on, «تفضّل» is over by itself.
    await moveTo(w, '07:46');
    expect((await turnOf(app, mine.id)).state).toBe('in_room');

    // Called and put back among those who wait: they are here, whatever they recorded.
    const { call: second } = called(await nextOf(w, w.dentist.cookie, queueId));
    expect(second?.ticketNumber).toBe(2);
    carded(await backOf(w, w.dentist.cookie, two.id));
    expect(said(await undo(two.id))).toEqual([409, 'already_called']);
  });

  it('an arrival taken back is of its day: moved, the patient records the next one', async () => {
    const app = await w.phoneApp();
    const mine = await booked(w, app, slot('09:40'));
    ok(await alertsRaw(app, mine.id, 5, 30));
    // Self check-in is open for the time it moves to, too.
    await moveTo(w, '07:51');
    ok(await arriveRaw(app, codeOf()));
    const { version } = cardOf(await today(w), w.dentist.membershipId);
    const undo = command(w.clock, { expectVersion: version });
    ok(await post(w.app, `/appointments/${mine.id}/undo-arrival`, undo, w.desk.cookie));
    const told = { nearTold: 5, leaveToldAt: w.clock.now() };
    const its = eq(turnAlert.appointmentId, mine.id);
    const [before] = await db().update(turnAlert).set(told).where(its).returning();
    const { updatedAt } = await mineOf(app, mine.id);
    const [doctorId, typeId] = [w.dentist.membershipId, w.typeId];
    const to = { doctorId, typeId, start: at(DAY, '09:50'), expectedUpdatedAt: updatedAt };
    ok(await reschedule(w.app, w.desk.cookie, mine.id, to));
    const [after] = await db().select().from(turnAlert).where(its);
    expect(after).toMatchObject({ near: 5, nearTold: null, leaveToldAt: null });
    expect((after?.until.getTime() ?? 0) - (before?.until.getTime() ?? 0)).toBe(10 * 60_000);
    const turn = await turnOf(app, mine.id);
    expect(turn).toMatchObject({ state: 'before_arrival', arrival: null });
    expect((await arrive(app, codeOf())).arrived).toHaveLength(1);
    expect((await turnOf(app, mine.id)).state).toBe('waiting');
  });
});

describe('an appointment the reception booked', () => {
  it('is the linked person’s too, cancelled in the app and not moved', async () => {
    const { app, chart, me } = await withOwnChart(w);
    await deskBooked(w.app, w.desk.cookie, {
      patientId: chart.id,
      branchId: w.clinic.branchId,
      doctorId: w.dentist.membershipId,
      typeId: w.typeId,
      start: at(DAY, '12:30'),
    });
    const { upcoming } = await listOf(app);
    expect(upcoming.map((a) => [a.person.id, a.startsAt])).toEqual([[me.id, at(DAY, '12:30')]]);
    expect(upcoming[0]?.allowed).toEqual(expect.arrayContaining(['cancel', 'call', 'follow']));
    expect(upcoming[0]?.allowed).not.toContain('move');
  });
});
