// Spec A-09 criterion 48 (contract row "Try on my phone"): one real message to the phone of the
// owner's own account, after that phone wrote like a patient's. It answers no other number, is sent
// at most once, and its ticks may come in any order, even before the send has answered.
import { randomUUID } from 'node:crypto';
import { WhatsAppTest } from '@shifa/contracts';
import { whatsappTest } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Clinic, errorCode } from '../team/support.ts';
import {
  CLINIC_NUMBER,
  call,
  chatOf,
  HOUR,
  later,
  linkedClinic,
  type MessagingWorld,
  MINUTE,
  messagingWorld,
  stateOf,
} from './support.ts';

let w: MessagingWorld;
const url = '/messaging/whatsapp/test';

beforeAll(async () => {
  w = await messagingWorld(2026_12_24_05);
});
afterAll(async () => {
  await w.close();
});

const start = (clinic: Clinic, commandId = randomUUID()) =>
  call(w.app, 'POST', url, clinic.owner.cookie, { commandId });

async function started(clinic: Clinic): Promise<WhatsAppTest> {
  const res = await start(clinic);
  if (res.statusCode !== 201) throw new Error(res.body);
  return WhatsAppTest.parse(res.json());
}

const read = async (clinic: Clinic, id: string) =>
  WhatsAppTest.parse((await call(w.app, 'GET', `${url}/${id}`, clinic.owner.cookie)).json());

async function writes(clinic: { session: string }, phone: string, body = 'اشتراك') {
  w.clock.advanceBy(1000);
  await w.clinics.inbound(clinic.session, { from: chatOf(phone), body });
}

const sentTo = (phone: string) =>
  w.clinics.sent().filter((c) => c.body['chatId'] === chatOf(phone));

describe('the owner’s trial', () => {
  it('waits for the owner’s own phone, then sends once and follows its ticks', async () => {
    const clinic = await linkedClinic(w);
    const trial = await started(clinic);
    expect(trial).toMatchObject({
      state: 'waiting_opt_in',
      phone: CLINIC_NUMBER,
      keyword: 'اشتراك',
      phoneMasked: `+963 ••• ••• ${clinic.ownerPhone.slice(-3)}`,
    });
    // A booking's message as a patient reads it, of a made-up patient (A-09-03).
    for (const word of ['رسالة تجربة', 'عيادة الشفاء التخصصية', 'تم حجز موعد ريم']) {
      expect(trial.text).toContain(word);
    }
    expect(trial.text).not.toMatch(/[{}]/);

    // Someone else's message is a patient's, not the owner's.
    const stranger = w.phone();
    await writes(clinic, stranger);
    await w.settled();
    expect((await read(clinic, trial.id)).state).toBe('waiting_opt_in');
    expect(sentTo(stranger)).toEqual([]);

    await writes(clinic, clinic.ownerPhone);
    await w.settled();
    expect((await read(clinic, trial.id)).state).toBe('sent');
    const [message, ...more] = sentTo(clinic.ownerPhone);
    expect(more).toEqual([]);
    expect(message?.body['text']).toBe(trial.text);

    const id = message?.messageId ?? '';
    await w.clinics.ack(clinic.session, id, 3);
    expect((await read(clinic, trial.id)).state).toBe('delivered');
    // An earlier tick that comes late takes nothing back.
    await w.clinics.ack(clinic.session, id, 1);
    await w.clinics.ack(clinic.session, id, -1);
    expect((await read(clinic, trial.id)).state).toBe('delivered');
    // Not counted among patients' messages.
    expect((await stateOf(w, clinic)).sentToday).toBe(0);
  });

  it('goes at once when the phone wrote before; the same command sends nothing again', async () => {
    const clinic = await linkedClinic(w);
    await writes(clinic, clinic.ownerPhone);
    const commandId = randomUUID();
    const first = await start(clinic, commandId);
    expect(first.json()).toMatchObject({ state: 'sending' });
    await w.settled();
    const again = await start(clinic, commandId);
    expect(again.json()).toMatchObject({ id: first.json<{ id: string }>().id, state: 'sent' });
    await w.settled();
    expect(sentTo(clinic.ownerPhone).length).toBe(1);
  });

  it('asks for a tick again while the send has not answered, and then knows it', async () => {
    const clinic = await linkedClinic(w);
    await writes(clinic, clinic.ownerPhone);
    w.clinics.sendMode = 'hang';
    const trial = await started(clinic);
    await expect.poll(() => sentTo(clinic.ownerPhone).length).toBe(1);
    const early = await w.clinics.ack(clinic.session, `true_${chatOf(clinic.ownerPhone)}_EARLY`, 2);
    expect(early.status).toBe(503);
    w.clinics.releaseHung();
    w.clinics.sendMode = 'ok';
    await w.settled();
    const id = sentTo(clinic.ownerPhone)[0]?.messageId ?? '';
    expect((await w.clinics.ack(clinic.session, id, 2)).status).toBe(204);
    expect((await read(clinic, trial.id)).state).toBe('delivered');
  });

  it('is never sent again when nobody knows what happened to it', async () => {
    const clinic = await linkedClinic(w);
    await writes(clinic, clinic.ownerPhone);
    w.clinics.sendMode = 'hang';
    const trial = await started(clinic);
    await w.settled();
    w.clinics.releaseHung();
    w.clinics.sendMode = 'ok';
    expect((await read(clinic, trial.id)).state).toBe('failed');
    await writes(clinic, clinic.ownerPhone, 'مرحبا');
    await w.settled();
    expect(sentTo(clinic.ownerPhone).length).toBe(1);
  });

  it('a refusal by WhatsApp fails it and pauses the clinic', async () => {
    const clinic = await linkedClinic(w);
    await writes(clinic, clinic.ownerPhone);
    w.clinics.sendMode = 'error463';
    const trial = await started(clinic);
    await w.settled();
    w.clinics.sendMode = 'ok';
    expect((await read(clinic, trial.id)).state).toBe('failed');
    expect((await stateOf(w, clinic)).state).toBe('paused');
    const res = await start(clinic);
    expect([res.statusCode, errorCode(res)]).toEqual([409, 'not_linked']);
  });

  it('starts five times an hour at most: 429 with when to ask again', async () => {
    const clinic = await linkedClinic(w);
    for (let i = 0; i < 5; i += 1) expect((await start(clinic)).statusCode).toBe(201);
    const over = await start(clinic);
    expect([over.statusCode, errorCode(over)]).toEqual([429, 'rate_limited']);
    const { until } = over.json<{ error: { until: string } }>().error;
    expect(new Date(until).getTime()).toBe(w.clock.now().getTime() + HOUR);
  });

  it('is its owner’s alone, and needs a linked number', async () => {
    const clinic = await linkedClinic(w);
    const trial = await started(clinic);
    const other = await linkedClinic(w);
    expect((await call(w.app, 'GET', `${url}/${trial.id}`, other.owner.cookie)).statusCode).toBe(
      404,
    );
    const unlinked = await w.clinic();
    expect(errorCode(await start(unlinked))).toBe('not_linked');
    const rows = await superuserDb(workerDatabaseName()).select().from(whatsappTest);
    expect(rows.some((r) => r.tenantId === unlinked.clinicId)).toBe(false);
  });

  // Last: no clinic can be created once the test clock is an hour from the database's.
  it('is over after an hour without the owner’s message', async () => {
    const clinic = await linkedClinic(w);
    const trial = await started(clinic);
    await later(w, HOUR + MINUTE);
    expect((await read(clinic, trial.id)).state).toBe('failed');
    await writes(clinic, clinic.ownerPhone);
    await w.settled();
    expect(sentTo(clinic.ownerPhone)).toEqual([]);
  });
});
