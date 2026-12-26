// Spec A-09 criteria 10, 11 (slice A-09-03; ADR-0038), with a fake push service and fake accounts, as
// the patient app comes with A-11: the inbox before any push, a push that says nothing of the
// appointment, its receipt that ends the ladder, WhatsApp when none comes, and at once for a phone
// that shows no notifications; a device the service forgot; a service that is away.
import { generateKeyPairSync } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { messageTask, type ShifaDb } from '@shifa/db';
import { fixtureId } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Background } from '../../src/modules/messaging/background.ts';
import {
  type AppDevice,
  type InboxMessage,
  inboxLineId,
  MessageEngine,
  type PatientAppPort,
  pushReceipt,
} from '../../src/modules/messaging/index.ts';
import { SHIFA_DB } from '../../src/platform/database.module.ts';
import {
  attemptsOf,
  change,
  type EngineWorld,
  engineWorld,
  later,
  MINUTE,
  messageOf,
  type Person,
  person,
  slotFor,
  su,
  tasksOf,
  textsTo,
  until,
} from './engine-support.ts';

interface FcmBody {
  message: {
    token: string;
    notification: { title: string; body: string };
    data: Record<string, string>;
    android: {
      collapse_key: string;
      ttl: string;
      priority: string;
      notification?: { tag: string };
    };
  };
}

let fcm: FastifyInstance;
let w: EngineWorld;
/** What the service got; and how it answers the next. */
const pushed: FcmBody[] = [];
let mode: 'ok' | 'gone' | 'fault' = 'ok';
let tokens = 0;

/** The accounts of the app, by the chart each is linked to; its id is the chart's here. */
const accounts = new Map<string, AppDevice[]>();
const inbox: { of: InboxMessage; pushedBefore: number }[] = [];
const carried: string[] = [];
const dead: string[] = [];
const patientApp: PatientAppPort = {
  devices: (_tx, charts) =>
    Promise.resolve(
      new Map(
        charts.flatMap(({ patientId }) => {
          const devices = accounts.get(patientId);
          return devices ? [[patientId, devices] as const] : [];
        }),
      ),
    ),
  inbox: (_tx, of) => {
    inbox.push({ of, pushedBefore: pushed.length });
    return Promise.resolve(true);
  },
  carried: (_tx, { id }) => {
    carried.push(id);
    return Promise.resolve();
  },
  dead: (_tx, id) => {
    dead.push(id);
    return Promise.resolve();
  },
};

beforeAll(async () => {
  fcm = Fastify();
  fcm.addContentTypeParser(
    'application/x-www-form-urlencoded',
    { parseAs: 'string' },
    (_req, body, done) => {
      done(null, body);
    },
  );
  fcm.post('/token', () => {
    tokens += 1;
    return { access_token: 'fake-access', expires_in: 3600 };
  });
  fcm.post<{ Body: FcmBody }>('/send', async (req, reply) => {
    if (req.headers.authorization !== 'Bearer fake-access') return reply.code(401).send({});
    pushed.push(req.body);
    if (mode === 'fault') return reply.code(503).send({ error: { status: 'UNAVAILABLE' } });
    if (mode === 'gone') {
      return reply.code(404).send({ error: { details: [{ errorCode: 'UNREGISTERED' }] } });
    }
    return { name: 'projects/x/messages/1' };
  });
  await fcm.listen({ port: 0, host: '127.0.0.1' });
  const base = `http://127.0.0.1:${String((fcm.server.address() as AddressInfo).port)}`;
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  w = await engineWorld(2026_12_24_35, {
    push: {
      projectId: 'shifa-test',
      clientEmail: 'push@shifa-test.example.com',
      privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    },
    pushOptions: { tokenUrl: `${base}/token`, sendUrl: `${base}/send`, timeoutMs: 1500 },
    patientApp,
  });
}, 180_000);
afterAll(async () => {
  await w.close();
  await fcm.close();
});
beforeEach(() => {
  mode = 'ok';
});

/** Someone with the app, who also wrote to the clinic unless `wrote` is false. */
async function withApp(silent = false, wrote = true): Promise<Person & { device: string }> {
  const p = await person(w, wrote);
  const device = `device-${p.id}`;
  const token = `token-${p.id}`;
  accounts.set(p.id, [
    { id: device, accountId: p.id, token, silent, hearsPrivate: true, only: null },
  ]);
  return { ...p, device };
}
/** The app says that the phone of `phoneE164` has the message. */
const received = (messageId: string, phoneE164: string) =>
  w.app.app
    .get<ShifaDb>(SHIFA_DB)
    .withTenant({ tenantId: w.linked.clinicId, userId: fixtureId('app') }, (tx) =>
      pushReceipt(tx, { messageId, phoneE164 }, w.clock.now()),
    );
const pushesOf = (p: Person) => pushed.filter((x) => x.message.token === `token-${p.id}`);

describe('a person with the app', () => {
  it('has it in the inbox first, then a push that says nothing of the visit', async () => {
    const p = await withApp();
    const before = pushed.length;
    const card = await slotFor(w, p.id, 3, '10:10');
    await w.round();
    const { id } = await messageOf(p.id, 'booked');
    const kept = inbox.find((i) => i.of.patientId === p.id);
    expect(kept?.pushedBefore).toBe(before);
    expect(kept?.of).toMatchObject({
      id,
      event: 'booked',
      phoneE164: p.phone,
      appointmentId: card.id,
      subjectAt: new Date(card.start),
    });
    const [push] = pushesOf(p);
    // The line of this account's inbox, which the receipt names again.
    const line = inboxLineId(p.id, id);
    expect(push?.message.android).toMatchObject({
      priority: 'HIGH',
      collapse_key: `appt_${card.id}`,
      notification: { tag: line },
    });
    expect(push?.message.data).toEqual({
      event: 'booked',
      messageId: line,
      appointmentId: card.id,
    });
    const said = JSON.stringify(push);
    for (const secret of ['10:10', card.patient.displayName, card.doctor.name, p.phone.slice(1)]) {
      expect(said).not.toContain(secret);
    }
    expect(textsTo(w, p.phone)).toEqual([]);

    // A relative's phone has it: that stops nothing.
    expect(await received(id, '+963930000001')).toBe(false);
    // The app of the chart's own number received it: WhatsApp is not needed.
    expect(await received(id, p.phone)).toBe(true);
    await later(w, 5 * MINUTE);
    await w.drain();
    expect(await messageOf(p.id, 'booked')).toMatchObject({ state: 'delivered', channel: 'push' });
    expect(textsTo(w, p.phone)).toEqual([]);
    expect(tokens).toBe(1);
  });

  it('that sends no receipt gets it by WhatsApp after two minutes, once', async () => {
    const p = await withApp();
    await slotFor(w, p.id, 3, '10:20');
    await w.round();
    w.clock.advanceBy(MINUTE);
    await w.round();
    expect(textsTo(w, p.phone)).toEqual([]);
    w.clock.advanceBy(MINUTE + 1000);
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
    expect(pushesOf(p)).toHaveLength(1);
    const { id } = await messageOf(p.id, 'booked');
    expect((await attemptsOf(id)).map((a) => [a.channel, a.state])).toEqual([
      ['inbox', 'sent'],
      ['push', 'sent'],
      ['whatsapp', 'sent'],
    ]);
    // And the inbox says that WhatsApp carried it too.
    expect(carried).toContain(id);
  });

  it('whose phone shows no notifications gets it by WhatsApp at once', async () => {
    const p = await withApp(true);
    await slotFor(w, p.id, 3, '10:30');
    await w.round();
    await w.round();
    expect(pushesOf(p)).toHaveLength(1);
    expect(textsTo(w, p.phone)).toHaveLength(1);
  });

  it('waits for a reminder’s receipt until an hour before the appointment', async () => {
    const p = await withApp();
    await slotFor(w, p.id, 2, '13:00');
    await w.drain();
    await until(w, 1, '13:01');
    await w.drain();
    const sent = textsTo(w, p.phone).length;
    expect(pushesOf(p)).toHaveLength(2);
    // It is the day before now.
    await until(w, 1, '11:55');
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(sent);
    await until(w, 0, '12:01');
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(sent + 1);
  });
});

describe('the push service', () => {
  it('that forgot a device: the app is told, and WhatsApp follows', async () => {
    const p = await withApp();
    mode = 'gone';
    await slotFor(w, p.id, 4, '10:40');
    await w.round();
    expect(dead).toEqual([p.device]);
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
  });

  it('that is away costs one try, and nothing of it is in the log', async () => {
    const p = await withApp();
    mode = 'fault';
    await slotFor(w, p.id, 4, '10:50');
    await w.drain();
    expect(pushesOf(p)).toHaveLength(1);
    expect(textsTo(w, p.phone)).toHaveLength(1);
    const logs = w.app.logs.text();
    for (const secret of [`token-${p.id}`, 'fake-access', 'PRIVATE KEY']) {
      expect(logs).not.toContain(secret);
    }
  });
});

describe('a push that waited behind others (audit L-2)', () => {
  /** What happens between the claim of a push and its turn. */
  async function held(meanwhile: () => Promise<unknown>) {
    const gate = Promise.withResolvers<undefined>();
    w.app.app.get(Background).run(`push-${w.linked.clinicId}`, () => gate.promise);
    await w.app.app.get(MessageEngine).run();
    await meanwhile();
    gate.resolve(undefined);
    await w.settled();
  }

  it('does not say that a booking stands which was cancelled meanwhile', async () => {
    const p = await withApp();
    const card = await slotFor(w, p.id, 5, '11:10');
    await held(() => change(w, card, { cancel: true }));
    expect(pushesOf(p)).toHaveLength(0);
    await w.round();
    expect(await messageOf(p.id, 'booked')).toMatchObject({ state: 'dropped', reason: 'changed' });
  });

  it('leaves a phone that is no longer linked alone, and WhatsApp follows', async () => {
    const p = await withApp();
    await slotFor(w, p.id, 5, '11:20');
    await held(() => Promise.resolve(accounts.delete(p.id)));
    expect(pushesOf(p)).toHaveLength(0);
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
  });

  it('leaves a phone alone that may hear of its own bookings only by now (ADR-0069)', async () => {
    const p = await withApp();
    await slotFor(w, p.id, 5, '11:00');
    const [device] = accounts.get(p.id) ?? [];
    if (!device) throw new Error('no device');
    await held(() => Promise.resolve(accounts.set(p.id, [{ ...device, only: [] }])));
    expect(pushesOf(p)).toHaveLength(0);
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
  });

  it('does not follow the next channel, once its own two minutes are over', async () => {
    const p = await withApp();
    await slotFor(w, p.id, 5, '11:30');
    await held(async () => {
      w.clock.advanceBy(2 * MINUTE + 1000);
      await w.app.app.get(MessageEngine).run();
    });
    expect(pushesOf(p)).toHaveLength(0);
    await w.drain();
    expect(textsTo(w, p.phone)).toHaveLength(1);
    const { id } = await messageOf(p.id, 'booked');
    const push = (await attemptsOf(id)).find((a) => a.channel === 'push');
    expect(push).toMatchObject({ state: 'failed', reason: 'failed' });
  });
});

describe('a receipt that comes late (audit L-3)', () => {
  /** News of a moved booking whose push nobody confirmed, for a phone that never wrote here. */
  async function asTask(time: string) {
    const p = await withApp(false, false);
    const card = await slotFor(w, p.id, 5, time);
    await change(w, card, { start: w.at(6, time) });
    await w.round();
    await later(w, 3 * MINUTE);
    await w.drain();
    expect(await tasksOf(p.id)).toEqual([['moved', 'no_opt_in', 'open']]);
    return { p, id: (await messageOf(p.id, 'moved')).id };
  }

  it('closes the task it had become: the phone has the message', async () => {
    const { p, id } = await asTask('11:40');
    expect(await received(id, '+963930000001')).toBe(false);
    expect(await tasksOf(p.id)).toEqual([['moved', 'no_opt_in', 'open']]);
    expect(await received(id, p.phone)).toBe(true);
    expect(await tasksOf(p.id)).toEqual([['moved', 'no_opt_in', 'closed']]);
    expect(await messageOf(p.id, 'moved')).toMatchObject({
      state: 'delivered',
      channel: 'push',
      reason: null,
    });
  });

  it('takes nothing from a member who already dealt with it', async () => {
    const { p, id } = await asTask('11:50');
    await su()
      .update(messageTask)
      .set({
        state: 'done',
        way: 'call',
        handledBy: w.desk.membershipId,
        handledAt: w.clock.now(),
      })
      .where(eq(messageTask.messageId, id));
    const before = await messageOf(p.id, 'moved');
    expect(await received(id, p.phone)).toBe(true);
    expect(await tasksOf(p.id)).toEqual([['moved', 'no_opt_in', 'done']]);
    expect(await messageOf(p.id, 'moved')).toEqual(before);
  });

  it('stops WhatsApp while the message waits for a gateway that is away', async () => {
    const p = await withApp(true);
    await slotFor(w, p.id, 5, '12:00');
    await w.round();
    w.clinics.down = true;
    await w.round();
    w.clinics.down = false;
    const { id, state } = await messageOf(p.id, 'booked');
    expect(state).toBe('waiting');
    expect(await received(id, p.phone)).toBe(true);
    await later(w, 6 * MINUTE);
    await w.drain();
    expect(await messageOf(p.id, 'booked')).toMatchObject({ state: 'delivered', channel: 'push' });
    expect(textsTo(w, p.phone)).toEqual([]);
  });
});
