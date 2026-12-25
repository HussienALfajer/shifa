// Spec A-11b criteria 16 to 18, 28 to 30, 46, 58, 62, 63 (slice A-11b-04), with a fake push service: what the
// app itself tells of a turn and of a paper, once each, in the inbox first and then on the phones; a
// notification that names nobody and nothing; the phones of the account, their test and receipts.
import { randomUUID } from 'node:crypto';
import { type InboxItem, InboxList, InboxUnread, MyDeviceList, TestPush } from '@shifa/contracts';
import { patientDevice, patientInbox } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { visitFor } from '../clinical/prescriptions-support.ts';
import { APP_SINCE, released, sendRaw } from '../clinical/releases-support.ts';
import { signedNow } from '../clinical/signing-support.ts';
import { booked, type OnlineWorld, onlineWorld, slot } from '../online-booking/support.ts';
import { called, delayed, delayOf, nextOf, undoOf } from '../queue/call-support.ts';
import { arrived, cardOf, moveTo, slotAt, today } from '../queue/support.ts';
import {
  type FakePush,
  newsRun,
  reachable,
  type SentPush,
  saveDevice,
  startFakePush,
} from './push.ts';
import { type App, type AppWorld, db, LAILA, ok, said, withApps, withOwnChart } from './support.ts';

let push: FakePush;
let w: OnlineWorld & AppWorld;
beforeAll(async () => {
  push = await startFakePush();
  w = withApps(
    await onlineWorld(2028_01_06, {}, { whatsapp: push.options, patientAppSince: APP_SINCE }),
  );
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
  await push.close();
});

const inboxOf = async (app: App, query = '') =>
  InboxList.parse(await app.call('GET', `/patient/inbox${query}`));
const linesOf = async (app: App, event: InboxItem['event']) =>
  (await inboxOf(app)).items.filter((i) => i.event === event);
const pushesOf = (token: string, event: string): SentPush[] =>
  push.to(token).filter((m) => m.data.event === event);
const run = () => newsRun(w.app);
const queue = async () => cardOf(await today(w), w.dentist.membershipId).queueId;
const next = async () => called(await nextOf(w, w.dentist.cookie, await queue()));
const alerts = (app: App, id: string, near: number | null, travelMinutes: number | null) =>
  app.call('PUT', `/patient/appointments/${id}/alerts`, { near, travelMinutes });

describe('a paper (criteria 18, 29)', () => {
  it('is told once to whoever may open it, and says nothing of itself', async () => {
    const { app, chart, me } = await withOwnChart(w);
    const token = await reachable(app);
    const doctor = await w.doctor();
    const { visitId } = await visitFor(w, doctor, chart.id);
    await signedNow(w, doctor.cookie, visitId);
    const first = released(await sendRaw(w, doctor.cookie, visitId, 0));
    await run();
    await run();
    const [line, ...more] = await linesOf(app, 'paper_ready');
    expect(more).toEqual([]);
    expect(line).toMatchObject({ personId: me.id, subject: null, readAt: null, also: [] });
    expect(line?.target?.kind).toBe('paper');
    const [sent, ...again] = pushesOf(token, 'paper_ready');
    expect(again).toEqual([]);
    expect(sent?.data).toEqual({
      event: 'paper_ready',
      messageId: line?.id,
      paperId: line?.target?.id,
    });
    expect(sent?.android.notification?.tag).toBe(line?.id);
    const words = JSON.stringify(sent);
    for (const secret of [LAILA.given, LAILA.family, chart.id, me.id, line?.clinicName ?? '-']) {
      expect(words).not.toContain(secret);
    }
    // Changed, it is news again; opened before the sender looked, it is not.
    const second = released(
      await sendRaw(w, doctor.cookie, visitId, first.version, { todo: 'راحة أسبوعًا' }),
    );
    await run();
    expect(await linesOf(app, 'paper_ready')).toHaveLength(2);
    released(await sendRaw(w, doctor.cookie, visitId, second.version, { todo: 'راحة يومين' }));
    await app.call('GET', `/patient/papers/${line?.target?.id ?? ''}`);
    await run();
    expect(await linesOf(app, 'paper_ready')).toHaveLength(2);
  });

  it('is not told once it was hidden, nor to a closed file', async () => {
    const { app, chart } = await withOwnChart(w);
    const doctor = await w.doctor();
    const { visitId } = await visitFor(w, doctor, chart.id);
    await signedNow(w, doctor.cookie, visitId);
    released(await sendRaw(w, doctor.cookie, visitId, 0));
    await app.self({ ...LAILA, given: 'هناء' });
    await run();
    expect(await linesOf(app, 'paper_ready')).toEqual([]);
  });
});

describe('the phones of an account (criteria 30, 43, 62, 63)', () => {
  it('a test reaches this phone; switched off or unknown it says so', async () => {
    const app = await w.phoneApp();
    const test = () => app.raw('POST', '/patient/devices/current/test');
    expect(said(await test())).toEqual([409, 'push_off']);
    const token = await reachable(app);
    const { messageId } = TestPush.parse(ok(await test()));
    expect(push.to(token).map((m) => m.data)).toEqual([{ event: 'test', messageId }]);
    expect((await saveDevice(app, { pushToken: token, channel: 'none' })).reachable).toBe(false);
    expect(said(await test())).toEqual([409, 'push_off']);
    await saveDevice(app, { pushToken: token });
    push.gone.add(token);
    expect(said(await test())).toEqual([409, 'push_off']);
    const [row] = await db()
      .select()
      .from(patientDevice)
      .where(eq(patientDevice.accountId, app.accountId));
    expect(row?.pushToken).toBeNull();
  });

  it('an address belongs to the last who gave it, and is never answered', async () => {
    const [one, two] = [await w.phoneApp(), await w.phoneApp()];
    const token = await reachable(one);
    const saved = await two.raw('PUT', '/patient/devices/current', {
      ...{ pushToken: token, permission: 'granted', channel: 'high', battery: 'free' },
      ...{ brand: null, model: null, sdk: null, appVersion: '1.0.0' },
      ...{ liveTurn: true, leaveNow: true },
    });
    expect(saved.statusCode).toBe(200);
    expect(saved.body).not.toContain(token);
    expect(said(await one.raw('POST', '/patient/devices/current/test'))).toEqual([409, 'push_off']);
    ok(await two.raw('POST', '/patient/devices/current/test'));
  });

  it('another phone is seen and ended from here, and this one’s receipts are kept', async () => {
    const app = await w.phoneApp();
    await reachable(app, { model: 'Spark 10' });
    const second = await w.phoneApp(app.phone);
    const devices = MyDeviceList.parse(await app.call('GET', '/patient/devices')).items;
    expect(devices).toHaveLength(2);
    expect(devices.find((d) => d.current)?.model).toBe('Spark 10');
    const other = devices.find((d) => !d.current);
    const left = await app.call('DELETE', `/patient/devices/${other?.id ?? ''}`);
    expect(MyDeviceList.parse(left).items).toHaveLength(1);
    expect((await second.raw('GET', '/patient/session')).statusCode).toBe(401);
    const stranger = await w.phoneApp();
    const theirs = MyDeviceList.parse(await stranger.call('GET', '/patient/devices')).items[0];
    expect((await app.raw('DELETE', `/patient/devices/${theirs?.id ?? ''}`)).statusCode).toBe(404);
    // An id of nobody's is passed over.
    const receipts = await app.raw('POST', '/patient/devices/receipts', {
      messageIds: [randomUUID()],
    });
    expect(receipts.statusCode).toBe(204);
    expect((await saveDevice(app)).lastReceiptAt).not.toBeNull();
  });
});

describe('the inbox (criterion 28)', () => {
  it('is read line by line or whole, by its account alone, for twelve months', async () => {
    const [app, other] = [await w.phoneApp(), await w.phoneApp()];
    const now = w.clock.now().getTime();
    const DAYS = 86_400_000;
    const line = (accountId: string, daysAgo: number) => ({
      accountId,
      sourceId: randomUUID(),
      event: 'booked',
      at: new Date(now - daysAgo * DAYS),
    });
    const all = Array.from({ length: 33 }, (_, i) => line(app.accountId, i + 1));
    await db()
      .insert(patientInbox)
      .values([...all, line(app.accountId, 400), line(other.accountId, 1)]);
    const first = await inboxOf(app);
    expect([first.items.length, first.unread]).toEqual([30, 33]);
    const rest = await inboxOf(app, `?cursor=${encodeURIComponent(first.nextCursor ?? '')}`);
    expect([rest.items.length, rest.nextCursor]).toEqual([3, null]);
    const ids = [...first.items, ...rest.items].map((i) => i.id);
    expect(new Set(ids).size).toBe(33);
    const theirs = (await inboxOf(other)).items[0]?.id ?? '';
    const read = async (body: Record<string, unknown>) =>
      InboxUnread.parse(await app.call('POST', '/patient/inbox/read', body)).unread;
    expect(await read({ ids: [ids[0], theirs] })).toBe(32);
    expect((await inboxOf(other)).unread).toBe(1);
    expect(await read({ all: true })).toBe(0);
    expect((await inboxOf(other)).unread).toBe(1);
    expect((await app.raw('GET', '/patient/inbox?cursor=x')).statusCode).toBe(400);
  });
});

describe('a turn (criteria 16, 17, 46)', () => {
  it('near once for a distance, the call with where to go, and its end without a word', async () => {
    const app = await w.phoneApp();
    const token = await reachable(app);
    const quiet = await w.phoneApp(app.phone);
    const without = await reachable(quiet, { liveTurn: false, leaveNow: false });
    const mine = await booked(w, app, slot('09:30'));
    const far = await w.phoneApp();
    const farToken = await reachable(far);
    const leaving = await booked(w, far, slot('12:00'));
    await alerts(far, leaving.id, null, 60);
    for (const time of ['09:00', '09:10', '09:20']) {
      const { id } = await slotAt(w, w.dentist.membershipId, time);
      if (time === '09:00') await moveTo(w, '08:30');
      await arrived(w, id);
    }
    await arrived(w, mine.id);
    await alerts(app, mine.id, 2, null);
    push.sent.length = 0;
    await run();
    // The phones with the live turn look again; three are ahead, so nothing is said.
    expect(push.to(token).map((m) => m.data)).toEqual([{ event: 'turn', appointmentId: mine.id }]);
    expect(push.to(token)[0]?.notification).toBeUndefined();
    expect(push.to(without)).toEqual([]);

    // Before the shift begins nobody is near.
    await next();
    await run();
    const near = await linesOf(app, 'turn_near');
    expect(near).toMatchObject([
      { subject: { ahead: 2, number: 4 }, target: { kind: 'appointment', id: mine.id } },
    ]);
    expect(pushesOf(without, 'turn_near').map((m) => m.data)).toEqual([
      { event: 'turn_near', messageId: near[0]?.id, appointmentId: mine.id },
    ]);
    await next();
    await run();
    await run();
    expect(await linesOf(app, 'turn_near')).toHaveLength(1);

    // Undone before anybody was told: nothing is said.
    await next();
    const { call } = await next();
    expect(call?.ticketNumber).toBe(4);
    ok(await undoOf(w, w.dentist.cookie, call?.callId ?? ''));
    await run();
    expect(await linesOf(app, 'turn_called')).toEqual([]);
    // A phone that showed the call takes it away.
    expect(pushesOf(without, 'turn_over')).toHaveLength(1);
    await next();
    await run();
    const [told, ...more] = await linesOf(app, 'turn_called');
    expect(more).toEqual([]);
    expect(told?.subject?.number).toBe(4);
    expect(told?.subject?.destination).toEqual(expect.any(String));
    expect(pushesOf(token, 'turn_called').map((m) => m.data)).toEqual([
      { event: 'turn_called', messageId: told?.id, appointmentId: mine.id },
    ]);
    const words = JSON.stringify(pushesOf(token, 'turn_called'));
    expect(words).not.toContain(told?.subject?.destination ?? '-');
    // Over: the phones take the notification away, and the inbox has no line of it.
    await next();
    await run();
    const over = pushesOf(without, 'turn_over');
    expect(over).toHaveLength(2);
    expect(over[1]?.data).toEqual({ event: 'turn_over', appointmentId: mine.id });
    expect(over[1]?.notification).toBeUndefined();
    expect((await inboxOf(app)).items.map((i) => i.event)).not.toContain('turn_over');

    // «متى أنطلق؟»: an hour away for 12:00, and the doctor is twenty minutes late.
    delayed(await delayOf(w, w.dentist.cookie, await queue(), { minutes: 20 }));
    await moveTo(w, '10:55');
    await run();
    expect(await linesOf(far, 'leave_now')).toEqual([]);
    await moveTo(w, '11:11');
    await run();
    await moveTo(w, '11:15');
    await run();
    expect(await linesOf(far, 'leave_now')).toMatchObject([{ target: { id: leaving.id } }]);
    expect(pushesOf(farToken, 'leave_now')).toHaveLength(1);
  });
});
