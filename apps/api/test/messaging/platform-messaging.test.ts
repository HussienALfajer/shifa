// Spec A-09 criteria 31, 46, 58, PLT-16, PLT-17 (contract rows "Clinic messaging", "Stop a clinic",
// "Platform number", "Stop all"): what the super admin sees is states, times and integers, never a
// clinic's number, a patient or a text; both stops reach the clinic's owner, ask for a reason and
// leave phone verification working. And what a support session sees of a clinic's own page.
import { randomUUID } from 'node:crypto';
import {
  ClinicMessaging,
  ClinicMessagingStopped,
  PlatformMessaging,
  WhatsAppQr,
} from '@shifa/contracts';
import { platformInbound, tenantOverride } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { platformAuditRows } from '../platform/support.ts';
import { outboxCursor } from '../realtime/support.ts';
import { supportTab, type World } from '../support-access/support.ts';
import { type Clinic, errorCode } from '../team/support.ts';
import {
  CLINIC_NUMBER,
  call,
  chatOf,
  linkBody,
  linkedClinic,
  linkPlatform,
  type MessagingWorld,
  type Method,
  messagingWorld,
  PLATFORM_NUMBER,
  PLATFORM_SESSION,
  startLink,
  stateOf,
} from './support.ts';

let w: MessagingWorld;
const REASON = 'شكوى من مرضى';

beforeAll(async () => {
  w = await messagingWorld(2026_12_24_07);
});
afterAll(async () => {
  await w.close();
});

const admin = (method: Method, url: string, body?: unknown) =>
  call(w.app, method, url, w.admin.cookie, body);
const stop = (clinic: Clinic, stopped: boolean, expectVersion: number, commandId = randomUUID()) =>
  admin('PUT', `/platform/clinics/${clinic.clinicId}/messaging/stop`, {
    commandId,
    expectVersion,
    stopped,
    reason: stopped ? REASON : null,
  });
const stopAll = (stopped: boolean) =>
  admin('PUT', '/platform/messaging/stop-all', {
    commandId: randomUUID(),
    stopped,
    reason: REASON,
  });
const overview = async () =>
  PlatformMessaging.parse((await admin('GET', '/platform/messaging')).json());
const clinicView = async (clinic: Clinic) =>
  ClinicMessaging.parse(
    (await admin('GET', `/platform/clinics/${clinic.clinicId}/messaging`)).json(),
  );

describe('a clinic’s messaging, for the super admin', () => {
  it('shows its state and counts, and no number, name or text', async () => {
    const clinic = await linkedClinic(w);
    const phone = w.phone();
    await w.clinics.inbound(clinic.session, { from: chatOf(phone), body: 'نص المريض' });
    w.clinics.lids.set('700100@lid', null);
    await w.clinics.inbound(clinic.session, { from: '700100@lid', body: 'نص مخفي' });
    await w.clinics.warn(clinic.session, 'FIRST_WARNING');
    const res = await admin('GET', `/platform/clinics/${clinic.clinicId}/messaging`);
    const seen = ClinicMessaging.parse(res.json());
    // A-09-03: the last 30 days, a day without messages too.
    expect(seen.days).toHaveLength(30);
    expect(seen.days.every((d) => d.sent === 0 && d.failed === 0)).toBe(true);
    expect(seen).toMatchObject({
      state: 'paused',
      warnings30d: 1,
      hiddenNumbers: 1,
      optIns: 1,
      stopped: false,
      stopReason: null,
      version: 0,
    });
    for (const secret of [CLINIC_NUMBER, phone]) expect(res.body).not.toContain(secret.slice(4));
    expect(res.body).not.toContain('نص');
    expect((await platformAuditRows()).at(-1)).toMatchObject({
      event: 'clinic.messaging_viewed',
      targetId: clinic.clinicId,
    });
  });

  it('answers 404 for no clinic', async () => {
    const id = randomUUID();
    expect((await admin('GET', `/platform/clinics/${id}/messaging`)).statusCode).toBe(404);
    const res = await admin('PUT', `/platform/clinics/${id}/messaging/stop`, {
      commandId: randomUUID(),
      expectVersion: 0,
      stopped: true,
      reason: REASON,
    });
    expect(res.statusCode).toBe(404);
  });

  it('is stopped with a reason its owner reads, and allowed again', async () => {
    const clinic = await linkedClinic(w);
    const phone = w.phone();
    await w.clinics.inbound(clinic.session, { from: chatOf(phone), body: 'مرحبا' });
    const none = await admin('PUT', `/platform/clinics/${clinic.clinicId}/messaging/stop`, {
      commandId: randomUUID(),
      expectVersion: 0,
      stopped: true,
      reason: null,
    });
    expect(none.statusCode).toBe(400);

    const outbox = outboxCursor(clinic.clinicId);
    await outbox.fresh();
    const commandId = randomUUID();
    const stopped = ClinicMessagingStopped.parse((await stop(clinic, true, 0, commandId)).json());
    expect(stopped).toMatchObject({
      messaging: { state: 'stopped_by_platform', stopped: true, stopReason: REASON, version: 1 },
      movedToTasks: 0,
    });
    expect((await stop(clinic, true, 0, commandId)).json()).toMatchObject({
      messaging: { version: 1 },
    });
    expect(errorCode(await stop(clinic, false, 0))).toBe('stale');
    expect(await stateOf(w, clinic)).toMatchObject({
      state: 'stopped_by_platform',
      cause: { kind: 'platform', note: REASON },
      allowed: ['unlink'],
    });
    expect((await outbox.fresh()).some((s) => s.payload['kind'] === 'messaging.whatsapp')).toBe(
      true,
    );

    // Nothing leaves: neither a trial nor the confirmation of a stop.
    const before = w.clinics.sent().length;
    const trial = await call(w.app, 'POST', '/messaging/whatsapp/test', clinic.owner.cookie, {
      commandId: randomUUID(),
    });
    expect(errorCode(trial)).toBe('not_linked');
    w.clock.advanceBy(1000);
    await w.clinics.inbound(clinic.session, { from: chatOf(phone), body: 'إيقاف' });
    await w.settled();
    expect(w.clinics.sent().length).toBe(before);
    const link = await call(
      w.app,
      'POST',
      '/messaging/whatsapp/link',
      clinic.owner.cookie,
      linkBody(true),
    );
    expect(errorCode(link)).toBe('stopped_by_platform');

    expect((await stop(clinic, false, 1)).statusCode).toBe(200);
    expect((await stateOf(w, clinic)).state).toBe('linked');
    // The reason is the clinic's to read, not the audit's to keep.
    const audited = (await platformAuditRows()).filter((r) => r.targetId === clinic.clinicId);
    expect(audited.map((r) => r.event)).toContain('clinic.messaging_stopped');
    expect(audited.map((r) => r.event)).toContain('clinic.messaging_allowed');
    expect(JSON.stringify(audited)).not.toContain(REASON);
  });
});

describe('the platform’s own number', () => {
  it('is linked once by a scan, shown masked, and unlinked', async () => {
    expect((await overview()).number).toMatchObject({ state: 'not_linked', phoneMasked: null });
    const none = await admin('GET', '/platform/messaging/qr');
    expect([none.statusCode, errorCode(none)]).toEqual([409, 'not_linked']);
    const started = await admin('POST', '/platform/messaging/link', { commandId: randomUUID() });
    expect(PlatformMessaging.parse(started.json()).number.state).toBe('scanning');
    const qr = WhatsAppQr.parse((await admin('GET', '/platform/messaging/qr')).json());
    expect(qr.value).toMatch(/^fake-qr-/);
    await w.platform.scan(PLATFORM_SESSION, PLATFORM_NUMBER);
    const res = await admin('GET', '/platform/messaging');
    expect(PlatformMessaging.parse(res.json()).number).toMatchObject({
      state: 'linked',
      phoneMasked: '+963 ••• ••• 009',
    });
    expect(res.body).not.toContain(PLATFORM_NUMBER.slice(4));
    const again = await admin('POST', '/platform/messaging/link', { commandId: randomUUID() });
    expect(errorCode(again)).toBe('already_linked');
    const gone = await admin('DELETE', '/platform/messaging/link');
    expect(PlatformMessaging.parse(gone.json()).number.state).toBe('not_linked');
    expect(w.platform.sessions.has(PLATFORM_SESSION)).toBe(false);
    const audited = (await platformAuditRows()).map((r) => r.event);
    expect(audited).toContain('platform.whatsapp_linking');
    expect(audited).toContain('platform.whatsapp_unlinked');
    expect(w.app.logs.text()).not.toContain(qr.value ?? '-');
  });

  it('is not linked by the number before it, still working while it is forgotten (audit L-4)', async () => {
    await linkPlatform(w);
    // Unlinked while the gateway was away: it still holds the number when the next link starts.
    w.platform.down = true;
    await admin('DELETE', '/platform/messaging/link');
    w.platform.down = false;
    w.platform.beforeRemove = async (name) => {
      w.clock.advanceBy(1000);
      await w.platform.emitStatus(name);
      w.clock.advanceBy(1000);
    };
    try {
      const started = await admin('POST', '/platform/messaging/link', { commandId: randomUUID() });
      expect(PlatformMessaging.parse(started.json()).number.state).toBe('scanning');
    } finally {
      w.platform.beforeRemove = null;
    }
    const qr = WhatsAppQr.parse((await admin('GET', '/platform/messaging/qr')).json());
    expect(qr.value).toMatch(/^fake-qr-/);
    await w.platform.scan(PLATFORM_SESSION, PLATFORM_NUMBER);
    expect((await overview()).number.state).toBe('linked');
    await admin('DELETE', '/platform/messaging/link');
  });

  it('reads nothing of a session unlinked while its gateway was away, and removes it', async () => {
    await linkPlatform(w);
    w.platform.down = true;
    await admin('DELETE', '/platform/messaging/link');
    w.platform.down = false;
    const read = () => superuserDb(workerDatabaseName()).select().from(platformInbound);
    const before = (await read()).length;
    const from = chatOf(w.phone());
    const sent = await w.platform.inbound(PLATFORM_SESSION, { from, body: 'مرحبا' });
    await w.settled();
    expect(sent.status).toBe(204);
    expect((await read()).length).toBe(before);
    expect(w.platform.sessions.has(PLATFORM_SESSION)).toBe(false);
  });

  it('answers 503 and starts nothing without its gateway', async () => {
    w.platform.down = true;
    const res = await admin('POST', '/platform/messaging/link', { commandId: randomUUID() });
    w.platform.down = false;
    expect([res.statusCode, errorCode(res)]).toEqual([503, 'gateway_down']);
    expect((await overview()).number.state).toBe('not_linked');
  });

  it('counts today’s hidden senders as an integer', async () => {
    await linkPlatform(w);
    w.platform.lids.set('700200@lid', null);
    await w.platform.inbound(PLATFORM_SESSION, { from: '700200@lid', body: 'مرحبا' });
    expect((await overview()).number.today).toEqual({ verified: 0, incomplete: 0, hidden: 1 });
    const [row] = await superuserDb(workerDatabaseName()).select().from(platformInbound);
    expect(row).toMatchObject({ hidden: true, senderHmac: null });
  });
});

describe('every clinic at once', () => {
  let clinic: Clinic & { session: string };
  beforeEach(async () => {
    clinic = await linkedClinic(w);
  });

  it('lists the clinics that need someone: paused and unlinked, not one that works', async () => {
    const paused = await linkedClinic(w);
    const gone = await linkedClinic(w);
    // Paused too, but its plan has no messaging any more: nobody has to look.
    const without = await linkedClinic(w);
    await w.clinics.warn(without.session, 'CAPPED');
    await superuserDb(workerDatabaseName()).insert(tenantOverride).values({
      tenantId: without.clinicId,
      key: 'messaging.whatsapp',
      value: false,
      reason: 'سبب تجريبي للاختبار',
      setBy: randomUUID(),
    });
    // The entitlement cache holds an answer for a minute at most.
    w.clock.advanceBy(2 * 60_000);
    await w.clinics.warn(paused.session, 'CAPPED');
    await w.clinics.logOut(gone.session);
    const { attention, clinics } = await overview();
    const states = new Map(attention.map((a) => [a.clinicId, a.state]));
    expect(states.get(paused.clinicId)).toBe('paused');
    expect(states.get(gone.clinicId)).toBe('unlinked_by_phone');
    expect(states.has(clinic.clinicId)).toBe(false);
    expect(states.has(without.clinicId)).toBe(false);
    expect((await clinicView(without)).state).toBe('not_included');
    expect(clinics.linked).toBeGreaterThanOrEqual(2);
    expect(clinics).toMatchObject({ sentToday: 0, failedToday: 0 });
  });

  it('stops all sending and allows it again; a warned clinic stays paused', async () => {
    const warned = await linkedClinic(w);
    await w.clinics.warn(warned.session, 'FIRST_WARNING');
    const stopped = PlatformMessaging.parse((await stopAll(true)).json());
    expect(stopped.stoppedAll).toMatchObject({ stopped: true, reason: REASON });
    expect(await stateOf(w, clinic)).toMatchObject({
      state: 'stopped_by_platform',
      cause: { kind: 'platform_all', note: REASON },
    });
    expect((await clinicView(clinic)).state).toBe('stopped_by_platform');
    // A phone is still proven (criterion 46).
    expect((await admin('POST', '/me/phone/verification')).statusCode).toBe(201);

    expect(PlatformMessaging.parse((await stopAll(false)).json()).stoppedAll.stopped).toBe(false);
    expect((await stateOf(w, clinic)).state).toBe('linked');
    expect((await stateOf(w, warned)).state).toBe('paused');
    await w.settled();
  });
});

describe('a support session', () => {
  it('reads the state without a number, and never the QR nor a trial', async () => {
    const clinic = await linkedClinic(w);
    const world = { ...w, clinicId: clinic.clinicId, owner: clinic.owner.cookie };
    const { tab } = await supportTab(world as unknown as World);
    const seen = await call(w.app, 'GET', '/messaging/whatsapp', tab);
    expect(seen.json()).toMatchObject({ state: 'linked', phoneMasked: null, allowed: [] });
    await startLink(w, clinic, true);
    for (const url of [
      '/messaging/whatsapp/qr',
      `/messaging/whatsapp/test/${randomUUID()}`,
      '/messaging/opt-in',
    ]) {
      expect((await call(w.app, 'GET', url, tab)).statusCode, url).toBe(403);
    }
    const link = await call(w.app, 'POST', '/messaging/whatsapp/link', tab, linkBody(true));
    expect(errorCode(link)).toBe('support_read_only');
  });
});
