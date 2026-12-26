// Spec A-09 criterion 19, ADR-0036 (contract row "Webhook"): who may tell the API something about
// WhatsApp. A forged, stale, replayed or misdirected event changes nothing and says nothing; a
// container never speaks for the other's session, nor for a clinic that did not link here.
import { whatsappOptIn, whatsappSeen } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Clinic } from '../team/support.ts';
import {
  chatOf,
  HOUR,
  linkedClinic,
  linkPlatform,
  type MessagingWorld,
  MINUTE,
  messagingWorld,
  PLATFORM_SESSION,
  sessionOf,
  stateOf,
  WEBHOOK_HOST,
} from './support.ts';

let w: MessagingWorld;
let clinic: Clinic & { session: string };

const su = () => superuserDb(workerDatabaseName());
const optIns = () => su().select().from(whatsappOptIn);

/** A message of a new person, signed as `hmacKey` says; the count of opt-ins it made. */
async function written(options: Parameters<MessagingWorld['clinics']['inbound']>[2] = {}) {
  const before = (await optIns()).length;
  const sent = await w.clinics.inbound(
    clinic.session,
    { from: chatOf(w.phone()), body: 'مرحبا' },
    options,
  );
  return { status: sent.status, made: (await optIns()).length - before, raw: sent.raw };
}

beforeAll(async () => {
  w = await messagingWorld(2026_12_24_01);
  clinic = await linkedClinic(w);
});

afterAll(async () => {
  await w.close();
});

describe('POST /webhooks/whatsapp/:container', () => {
  it('acts on a signed, fresh event of its own session', async () => {
    expect(await written()).toMatchObject({ status: 204, made: 1 });
  });

  it('refuses a body signed by another key, by the other container’s, or by none: 401', async () => {
    for (const hmacKey of ['x'.repeat(40), `platform-hmac-${'k'.repeat(40)}`, null]) {
      expect(await written({ hmacKey })).toMatchObject({ status: 401, made: 0 });
    }
  });

  it('refuses a body changed after it was signed: 401', async () => {
    const { raw } = await written();
    const res = await w.app.app.inject({
      method: 'POST',
      url: '/webhooks/whatsapp/clinics',
      headers: {
        'content-type': 'application/json',
        host: WEBHOOK_HOST,
        'x-webhook-hmac': 'a'.repeat(128),
      },
      payload: raw,
    });
    expect(res.statusCode).toBe(401);
    expect(res.body).not.toContain('مرحبا');
  });

  it('refuses an event more than ten minutes old, or ahead: 401', async () => {
    const now = w.clock.now().getTime();
    expect(await written({ at: now - 10 * MINUTE - 1000 })).toMatchObject({ status: 401, made: 0 });
    expect(await written({ at: now + 10 * MINUTE + 1000 })).toMatchObject({ status: 401, made: 0 });
    expect(await written({ at: now - 9 * MINUTE })).toMatchObject({ status: 204, made: 1 });
  });

  it('hears a word written while the API was away for hours, once (audit M-2)', async () => {
    const now = w.clock.now().getTime();
    const [leaves, answers] = [w.phone(), w.phone()];
    const late = { at: now - 5 * HOUR };
    const sent = w.clinics.sent().length;
    const stop = await w.clinics.inbound(
      clinic.session,
      { from: chatOf(leaves), body: 'إيقاف', timestamp: Math.floor(late.at / 1000) },
      late,
    );
    expect(stop.status).toBe(204);
    const kept = async () => (await optIns()).filter((r) => r.phoneE164 === leaves);
    expect(await kept()).toMatchObject([
      { state: 'stopped', askedOffAt: new Date(Math.floor(late.at / 1000) * 1000) },
    ]);
    // The answer to a reminder too: whose it is, and whether it came in time, is asked later.
    const cancel = { from: chatOf(answers), body: 'إلغاء' };
    expect((await w.clinics.inbound(clinic.session, cancel, late)).status).toBe(204);
    // Captured and sent again, it does nothing.
    const seen = (await su().select().from(whatsappSeen)).length;
    expect((await w.clinics.deliver(stop.raw)).status).toBe(204);
    expect((await su().select().from(whatsappSeen)).length).toBe(seen);
    await w.settled();
    // Whoever asked for no messages gets none hours later, maybe at night.
    expect(w.clinics.sent()).toHaveLength(sent);
  });

  it('hears no word older than twelve hours, or ahead of the clock: 401', async () => {
    const now = w.clock.now().getTime();
    const word = () => ({ from: chatOf(w.phone()), body: 'إيقاف' });
    const before = (await optIns()).length;
    for (const at of [now - 12 * HOUR - 1000, now + 10 * MINUTE + 1000]) {
      expect((await w.clinics.inbound(clinic.session, word(), { at })).status).toBe(401);
    }
    const forged = { at: now - HOUR, hmacKey: 'x'.repeat(40) };
    expect((await w.clinics.inbound(clinic.session, word(), forged)).status).toBe(401);
    expect((await optIns()).length).toBe(before);
  });

  it('handles an event once, however often it comes', async () => {
    const first = await written();
    const rows = (await optIns()).length;
    const seen = (await su().select().from(whatsappSeen)).length;
    for (let i = 0; i < 3; i += 1) {
      expect((await w.clinics.deliver(first.raw)).status).toBe(204);
    }
    expect((await optIns()).length).toBe(rows);
    expect((await su().select().from(whatsappSeen)).length).toBe(seen);
  });

  it('refuses a session that is not this container’s, or no clinic’s here: 403', async () => {
    const other = await w.clinic();
    const message = { from: chatOf(w.phone()), body: 'مرحبا' };
    const before = (await optIns()).length;
    for (const session of [
      PLATFORM_SESSION,
      sessionOf(other.clinicId),
      sessionOf('00000000-0000-4000-8000-0000000000ff'),
      'clinic_x',
    ]) {
      expect((await w.clinics.inbound(session, message)).status, session).toBe(403);
    }
    expect((await w.platform.inbound(clinic.session, message)).status).toBe(403);
    expect((await optIns()).length).toBe(before);
  });

  it('has no webhook for another host or an unknown container: 404', async () => {
    const { raw } = await written();
    for (const [url, host] of [
      ['/webhooks/whatsapp/clinics', 'api.shifa.invalid'],
      ['/webhooks/whatsapp/other', WEBHOOK_HOST],
    ] as const) {
      const res = await w.app.app.inject({
        method: 'POST',
        url,
        headers: { 'content-type': 'application/json', host },
        payload: raw,
      });
      expect(res.statusCode, url).toBe(404);
    }
  });

  it('answers 204 to a signed body that is no event, and does nothing', async () => {
    const seen = (await su().select().from(whatsappSeen)).length;
    for (const raw of ['not json', '[]', '{"event":"message"}']) {
      expect((await w.clinics.deliver(raw)).status, raw).toBe(204);
    }
    expect((await su().select().from(whatsappSeen)).length).toBe(seen);
  });

  it('asks for a message again when the lid table does not answer: 503, then once', async () => {
    const phone = w.phone();
    w.clinics.lids.set('900100@lid', chatOf(phone));
    const before = (await optIns()).length;
    w.clinics.down = true;
    const first = await w.clinics.inbound(clinic.session, { from: '900100@lid', body: 'مرحبا' });
    expect(first.status).toBe(503);
    expect((await optIns()).length).toBe(before);
    w.clinics.down = false;
    expect((await w.clinics.deliver(first.raw)).status).toBe(204);
    expect((await optIns()).length).toBe(before + 1);
  });

  it('logs a refusal by container and check alone', async () => {
    const from = chatOf(w.phone());
    await w.clinics.inbound(clinic.session, { from, body: 'نص سري' }, { hmacKey: null });
    const line = w.app.logs
      .records()
      .filter((r) => r.msg === 'webhook refused')
      .at(-1);
    expect(line).toMatchObject({ container: 'clinics', check: 'signature' });
    const text = w.app.logs.text();
    expect(text).not.toContain('نص سري');
    expect(text).not.toContain(from.slice(0, 12));
  });
});

describe('the platform’s container', () => {
  it('speaks for the platform’s session alone', async () => {
    await linkPlatform(w);
    const message = { from: chatOf(w.phone()), body: 'مرحبا' };
    expect((await w.platform.inbound(PLATFORM_SESSION, message)).status).toBe(204);
    expect((await w.platform.inbound('platform2', message)).status).toBe(403);
    // A code lives ten minutes: no word of this number is worth hearing later.
    const late = { at: w.clock.now().getTime() - HOUR };
    const word = { from: chatOf(w.phone()), body: 'إيقاف' };
    expect((await w.platform.inbound(PLATFORM_SESSION, word, late)).status).toBe(401);
    expect((await stateOf(w, clinic)).state).toBe('linked');
  });
});
