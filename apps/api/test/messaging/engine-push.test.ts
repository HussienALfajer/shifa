// Spec A-09 criteria 10, 11 (slice A-09-03; ADR-0038), with a fake push service and fake accounts, as
// the patient app comes with A-11: the inbox before any push, a push that says nothing of the
// appointment, its receipt that ends the ladder, WhatsApp when none comes, and at once for a phone
// that shows no notifications; a device the service forgot; a service that is away.
import { generateKeyPairSync } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { ShifaDb } from '@shifa/db';
import { fixtureId } from '@shifa/db/testing';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type AppDevice,
  type InboxMessage,
  inboxLineId,
  type PatientAppPort,
  pushReceipt,
} from '../../src/modules/messaging/index.ts';
import { SHIFA_DB } from '../../src/platform/database.module.ts';
import {
  attemptsOf,
  type EngineWorld,
  engineWorld,
  later,
  MINUTE,
  messageOf,
  type Person,
  person,
  slotFor,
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

/** Someone with the app, who also wrote to the clinic. */
async function withApp(silent = false): Promise<Person & { device: string }> {
  const p = await person(w);
  const device = `device-${p.id}`;
  const token = `token-${p.id}`;
  accounts.set(p.id, [
    { id: device, accountId: p.id, token, silent, hearsPrivate: true, only: null },
  ]);
  return { ...p, device };
}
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

    const received = (phoneE164: string) =>
      w.app.app
        .get<ShifaDb>(SHIFA_DB)
        .withTenant({ tenantId: w.linked.clinicId, userId: fixtureId('app') }, (tx) =>
          pushReceipt(tx, { messageId: id, phoneE164 }, w.clock.now()),
        );
    // A relative's phone has it: that stops nothing.
    expect(await received('+963930000001')).toBe(false);
    // The app of the chart's own number received it: WhatsApp is not needed.
    expect(await received(p.phone)).toBe(true);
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
