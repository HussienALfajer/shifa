// Spec A-09 criteria 13, 14, 32–34, 49 (contract: "WhatsApp state", "Risk text", "Link", "Linking
// QR", "Stop linking", "Unlink"): the owner accepts the risk and links the clinic's number by a
// scan; the phone's own logout, another number, a gateway that is down and a link nobody finishes.
import { randomUUID } from 'node:crypto';
import { WhatsAppQr, WhatsAppRisk, WhatsAppState, WhatsAppUnlinked } from '@shifa/contracts';
import { tenantOverride, whatsappOptIn, whatsappRiskAcceptance } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { outboxCursor, ownChannel } from '../realtime/support.ts';
import { activeMember, errorCode, tenantAuditRows } from '../team/support.ts';
import type { FakeSession } from './fake-waha/index.ts';
import {
  CLINIC_NUMBER,
  call,
  chatOf,
  linkBody,
  linkedClinic,
  type MessagingWorld,
  MINUTE,
  messagingWorld,
  OTHER_NUMBER,
  sessionOf,
  startLink,
  stateOf,
} from './support.ts';

let w: MessagingWorld;
const su = () => superuserDb(workerDatabaseName());
const url = '/messaging/whatsapp';

beforeAll(async () => {
  w = await messagingWorld(2026_12_24_02);
});
afterAll(async () => {
  await w.close();
});

const events = async (clinicId: string) =>
  (await tenantAuditRows(clinicId)).filter((r) => r.event.startsWith('whatsapp.'));

describe('linking the clinic’s number', () => {
  it('starts unlinked, shows the risk, takes a scan and tells the owner alone', async () => {
    const clinic = await w.clinic();
    const doctor = await activeMember(w, clinic, [{ role: 'doctor', branchId: clinic.branchId }]);
    const first = await call(w.app, 'GET', url, clinic.owner.cookie);
    expect(WhatsAppState.parse(first.json())).toMatchObject({
      state: 'not_linked',
      phoneMasked: null,
      optIns: { count: 0, ofActivePatients: 0, lastWeek: 0 },
      version: 0,
      allowed: ['link'],
    });
    const risk = await call(w.app, 'GET', `${url}/risk`, clinic.owner.cookie);
    expect(WhatsAppRisk.parse(risk.json())).toEqual({
      version: 1,
      points: ['may_be_banned', 'dedicated_number', 'keep_online', 'no_personal_use'],
    });

    const outbox = outboxCursor(clinic.clinicId);
    const body = linkBody();
    const started = await call(w.app, 'POST', `${url}/link`, clinic.owner.cookie, body);
    expect(started.statusCode).toBe(200);
    expect(WhatsAppState.parse(started.json())).toMatchObject({ state: 'scanning', allowed: [] });
    const [accepted] = await su()
      .select()
      .from(whatsappRiskAcceptance)
      .where(eq(whatsappRiskAcceptance.tenantId, clinic.clinicId));
    expect(accepted).toMatchObject({ riskVersion: 1, commandId: body.commandId });

    // The same command again starts nothing twice.
    const calls = w.clinics.calls.filter((c) => c.path === '/api/sessions').length;
    expect((await call(w.app, 'POST', `${url}/link`, clinic.owner.cookie, body)).statusCode).toBe(
      200,
    );
    expect(w.clinics.calls.filter((c) => c.path === '/api/sessions').length).toBe(calls);

    const qr = await call(w.app, 'GET', `${url}/qr`, clinic.owner.cookie);
    const shown = WhatsAppQr.parse(qr.json());
    expect(shown.value).toMatch(/^fake-qr-/);
    expect(new Date(shown.renewsAt ?? 0).getTime()).toBeGreaterThan(w.clock.now().getTime());

    await w.clinics.scan(sessionOf(clinic.clinicId), CLINIC_NUMBER);
    const linked = await stateOf(w, clinic);
    expect(linked).toMatchObject({
      state: 'linked',
      phoneMasked: '+963 ••• ••• 001',
      linkedBy: 'مالك تجريبي',
      allowed: ['unlink', 'link_other', 'test'],
      sentToday: 0,
      waiting: 0,
    });
    const after = await call(w.app, 'GET', `${url}/qr`, clinic.owner.cookie);
    expect(after.json()).toEqual({ value: null, renewsAt: null });

    const told = (await outbox.fresh()).filter((s) => s.payload['kind'] === 'messaging.whatsapp');
    expect(new Set(told.map((s) => s.channel))).toEqual(
      new Set([ownChannel(clinic.clinicId, clinic.ownerMembershipId)]),
    );
    expect(told.at(-1)?.payload).toEqual({ kind: 'messaging.whatsapp', version: linked.version });
    expect(told.some((s) => s.channel.includes(doctor.membershipId))).toBe(false);
    const audited = await events(clinic.clinicId);
    expect(audited.map((r) => r.event)).toEqual(['whatsapp.linking_started', 'whatsapp.linked']);
    expect(audited[0]?.actorId).not.toBeNull();
    expect(audited[1]?.actorId).toBeNull();
    expect(JSON.stringify(audited)).not.toContain(CLINIC_NUMBER.slice(1));
  });

  it('refuses an old risk text and a second link without «replace»: 409', async () => {
    const clinic = await linkedClinic(w);
    const old = { ...linkBody(), riskVersion: 9 };
    const changed = await call(w.app, 'POST', `${url}/link`, clinic.owner.cookie, old);
    expect([changed.statusCode, errorCode(changed)]).toEqual([409, 'risk_changed']);
    const again = await call(w.app, 'POST', `${url}/link`, clinic.owner.cookie, linkBody());
    expect([again.statusCode, errorCode(again)]).toEqual([409, 'already_linked']);
    expect((await stateOf(w, clinic)).state).toBe('linked');
  });

  it('links another number in place of the first', async () => {
    const clinic = await linkedClinic(w);
    expect((await startLink(w, clinic, true)).state).toBe('scanning');
    await w.clinics.scan(clinic.session, OTHER_NUMBER);
    expect((await stateOf(w, clinic)).phoneMasked).toBe('+963 ••• ••• 002');
  });

  it('is not linked by the number before it, still working while it is forgotten (audit L-4)', async () => {
    const clinic = await linkedClinic(w);
    const old = structuredClone(w.clinics.session(clinic.session));
    let at = 0;
    // The phone's connection comes back between the owner's press and the gateway's removal.
    w.clinics.beforeRemove = async (name) => {
      w.clock.advanceBy(1000);
      at = w.clock.now().getTime();
      await w.clinics.emitStatus(name);
      w.clock.advanceBy(1000);
    };
    try {
      expect((await startLink(w, clinic, true)).state).toBe('scanning');
    } finally {
      w.clinics.beforeRemove = null;
    }
    // And its event arrives once more after the new QR is there.
    const fresh = w.clinics.session(clinic.session);
    w.clinics.sessions.set(clinic.session, old);
    expect((await w.clinics.emitStatus(clinic.session, { at })).status).toBe(204);
    w.clinics.sessions.set(clinic.session, fresh);
    expect(await stateOf(w, clinic)).toMatchObject({ state: 'scanning', phoneMasked: null });
    expect((await events(clinic.clinicId)).map((r) => r.event)).toEqual([
      'whatsapp.linking_started',
      'whatsapp.linked',
      'whatsapp.linking_started',
    ]);
    await w.clinics.scan(clinic.session, OTHER_NUMBER);
    expect(await stateOf(w, clinic)).toMatchObject({
      state: 'linked',
      phoneMasked: '+963 ••• ••• 002',
    });
  });

  it('says that the QR is being prepared while the gateway forgets the number before', async () => {
    const clinic = await linkedClinic(w);
    const seen: unknown[] = [];
    w.clinics.beforeRemove = async () => {
      w.clinics.beforeRemove = null;
      const qr = await call(w.app, 'GET', `${url}/qr`, clinic.owner.cookie);
      seen.push(qr.statusCode, WhatsAppQr.parse(qr.json()).value);
      seen.push(WhatsAppQr.parse(qr.json()).renewsAt !== null);
      // The check of the sessions finds the old number working, and links nothing either.
      w.clock.advanceBy(6 * MINUTE);
      await w.health();
    };
    expect((await startLink(w, clinic, true)).state).toBe('scanning');
    expect(seen).toEqual([200, null, true]);
    // The five minutes of the QR begin with it.
    const qr = await call(w.app, 'GET', `${url}/qr`, clinic.owner.cookie);
    expect(WhatsAppQr.parse(qr.json()).value).toMatch(/^fake-qr-/);
  });

  it('stops the QR after five minutes unscanned, and one tap starts again', async () => {
    const clinic = await w.clinic();
    await startLink(w, clinic);
    w.clock.advanceBy(5 * MINUTE + 1000);
    const over = await call(w.app, 'GET', `${url}/qr`, clinic.owner.cookie);
    expect([over.statusCode, errorCode(over)]).toEqual([409, 'scan_expired']);
    // The gateway forgot the session: an old picture of the QR links nothing.
    expect(w.clinics.sessions.has(sessionOf(clinic.clinicId))).toBe(false);
    expect((await startLink(w, clinic)).state).toBe('scanning');
    expect((await call(w.app, 'GET', `${url}/qr`, clinic.owner.cookie)).statusCode).toBe(200);
  });

  it('stops a link that was not finished; a scan that comes after it keeps nothing', async () => {
    const clinic = await w.clinic();
    const session = sessionOf(clinic.clinicId);
    const { version } = await startLink(w, clinic);
    const stale = await call(w.app, 'DELETE', `${url}/link`, clinic.owner.cookie, {
      expectVersion: version + 1,
    });
    expect([stale.statusCode, errorCode(stale)]).toEqual([409, 'stale']);
    const res = await call(w.app, 'DELETE', `${url}/link`, clinic.owner.cookie, {
      expectVersion: version,
    });
    expect(WhatsAppState.parse(res.json()).state).toBe('not_linked');
    expect(w.clinics.sessions.has(session)).toBe(false);

    // The phone scanned while the owner stopped: the gateway still runs it. It is removed.
    w.clinics.sessions.set(session, { name: session, status: 'STOPPED', statuses: [], me: null });
    w.clinics.setStatus(session, 'SCAN_QR_CODE');
    await w.clinics.scan(session, CLINIC_NUMBER);
    await w.settled();
    expect(w.clinics.sessions.has(session)).toBe(false);
    expect((await stateOf(w, clinic)).state).toBe('not_linked');
  });

  it('unlinks: the gateway logs out, the owner’s version is asked for', async () => {
    const clinic = await linkedClinic(w);
    const { version } = await stateOf(w, clinic);
    const stale = await call(w.app, 'DELETE', url, clinic.owner.cookie, { expectVersion: 0 });
    expect([stale.statusCode, errorCode(stale)]).toEqual([409, 'stale']);
    const res = await call(w.app, 'DELETE', url, clinic.owner.cookie, { expectVersion: version });
    expect(WhatsAppUnlinked.parse(res.json())).toMatchObject({
      whatsapp: { state: 'not_linked', phoneMasked: null },
      movedToTasks: 0,
    });
    expect(w.clinics.sessions.has(clinic.session)).toBe(false);
    expect((await events(clinic.clinicId)).at(-1)).toMatchObject({
      event: 'whatsapp.unlinked',
      data: { by: 'owner' },
    });
  });

  it('shows an unlink from the phone, and links only when the owner says so', async () => {
    const clinic = await linkedClinic(w);
    await w.clinics.logOut(clinic.session);
    expect(await stateOf(w, clinic)).toMatchObject({
      state: 'unlinked_by_phone',
      phoneMasked: '+963 ••• ••• 001',
      allowed: ['link', 'unlink'],
    });
    expect((await events(clinic.clinicId)).at(-1)).toMatchObject({
      event: 'whatsapp.unlinked',
      data: { by: 'phone' },
    });
    await startLink(w, clinic);
    await w.clinics.scan(clinic.session, CLINIC_NUMBER);
    expect((await stateOf(w, clinic)).state).toBe('linked');
  });
});

describe('the QR meanwhile', () => {
  it('is asked for again while the gateway prepares it', async () => {
    const clinic = await w.clinic();
    await startLink(w, clinic);
    const session = sessionOf(clinic.clinicId);
    const qr = async () => {
      const res = await call(w.app, 'GET', `${url}/qr`, clinic.owner.cookie);
      return { status: res.statusCode, ...WhatsAppQr.parse(res.json()) };
    };
    for (const status of ['STARTING', 'FAILED'] as const) {
      w.clinics.setStatus(session, status);
      const first = await qr();
      expect(first, status).toMatchObject({ status: 200, value: null });
      expect(first.renewsAt, status).not.toBeNull();
    }
    // The failed one was started again.
    expect((await qr()).value).toMatch(/^fake-qr-/);
  });

  it('a scan whose event is late is no expired one, even past five minutes', async () => {
    const clinic = await w.clinic();
    await startLink(w, clinic);
    const session = sessionOf(clinic.clinicId);
    w.clinics.setStatus(session, 'WORKING');
    w.clock.advanceBy(5 * MINUTE + 1000);
    const res = await call(w.app, 'GET', `${url}/qr`, clinic.owner.cookie);
    expect(res.json()).toEqual({ value: null, renewsAt: null });
    expect(w.clinics.sessions.has(session)).toBe(true);
  });
});

describe('a gateway that does not answer', () => {
  it('still unlinks; what the session says later is not kept, and it is removed', async () => {
    const clinic = await linkedClinic(w);
    const { version } = await stateOf(w, clinic);
    w.clinics.down = true;
    const res = await call(w.app, 'DELETE', url, clinic.owner.cookie, { expectVersion: version });
    w.clinics.down = false;
    expect(WhatsAppUnlinked.parse(res.json()).whatsapp.state).toBe('not_linked');
    expect(w.clinics.sessions.has(clinic.session)).toBe(true);

    const [stays, leaves] = [w.phone(), w.phone()];
    await w.clinics.inbound(clinic.session, { from: chatOf(stays), body: 'مرحبا' });
    await w.settled();
    expect(w.clinics.sessions.has(clinic.session)).toBe(false);
    // Someone who wants no messages is heard all the same.
    w.clinics.sessions.set(clinic.session, {
      name: clinic.session,
      status: 'WORKING',
      statuses: [],
      me: { id: chatOf(CLINIC_NUMBER) } as NonNullable<FakeSession['me']>,
    });
    await w.clinics.inbound(clinic.session, { from: chatOf(leaves), body: 'إيقاف' });
    await w.settled();
    expect(w.clinics.sessions.has(clinic.session)).toBe(false);
    const rows = await su()
      .select()
      .from(whatsappOptIn)
      .where(eq(whatsappOptIn.tenantId, clinic.clinicId));
    expect(rows).toMatchObject([{ phoneE164: leaves, state: 'stopped' }]);
    expect((await stateOf(w, clinic)).state).toBe('not_linked');
  });

  it('starts no link and gives up no linked number: 503', async () => {
    const fresh = await w.clinic();
    const linked = await linkedClinic(w);
    w.clinics.down = true;
    try {
      for (const [clinic, replace] of [
        [fresh, false],
        [linked, true],
      ] as const) {
        const res = await call(
          w.app,
          'POST',
          `${url}/link`,
          clinic.owner.cookie,
          linkBody(replace),
        );
        expect([res.statusCode, errorCode(res)]).toEqual([503, 'gateway_down']);
      }
    } finally {
      w.clinics.down = false;
    }
    expect((await stateOf(w, fresh)).state).toBe('not_linked');
    expect((await stateOf(w, linked)).state).toBe('linked');
  });
});

describe('who reaches it', () => {
  it('no clinic sees or stops another’s number', async () => {
    const one = await linkedClinic(w);
    const two = await w.clinic();
    expect((await stateOf(w, two)).state).toBe('not_linked');
    const { version } = await stateOf(w, one);
    const res = await call(w.app, 'DELETE', url, two.owner.cookie, { expectVersion: version });
    expect(errorCode(res)).toBe('stale');
    expect((await stateOf(w, one)).state).toBe('linked');
  });

  it('without the feature the state says so, and nothing can be linked (criterion 32)', async () => {
    const clinic = await linkedClinic(w);
    await su().insert(tenantOverride).values({
      tenantId: clinic.clinicId,
      key: 'messaging.whatsapp',
      value: false,
      reason: 'سبب تجريبي للاختبار',
      setBy: randomUUID(),
    });
    // The entitlement cache holds an answer for a minute at most.
    w.clock.advanceBy(2 * MINUTE);
    const lost = await stateOf(w, clinic);
    expect(lost).toMatchObject({ state: 'not_included', allowed: ['unlink'] });
    // It collects nobody meanwhile, except who wants no messages.
    const [stays, leaves] = [w.phone(), w.phone()];
    await w.clinics.inbound(clinic.session, { from: chatOf(stays), body: 'مرحبا' });
    await w.clinics.inbound(clinic.session, { from: chatOf(leaves), body: 'إيقاف' });
    const rows = await su()
      .select()
      .from(whatsappOptIn)
      .where(eq(whatsappOptIn.tenantId, clinic.clinicId));
    expect(rows).toMatchObject([{ phoneE164: leaves, state: 'stopped' }]);
    const link = await call(w.app, 'POST', `${url}/link`, clinic.owner.cookie, linkBody(true));
    expect([link.statusCode, errorCode(link)]).toEqual([403, 'feature_unavailable']);
    const card = await call(w.app, 'GET', '/messaging/opt-in', clinic.owner.cookie);
    expect(card.statusCode).not.toBe(200);
    // The number is still theirs to take back.
    const gone = await call(w.app, 'DELETE', url, clinic.owner.cookie, {
      expectVersion: lost.version,
    });
    expect(gone.statusCode, gone.body).toBe(200);
    expect(w.clinics.sessions.has(clinic.session)).toBe(false);
  });
});

describe('what the page never says', () => {
  it('neither a QR nor a number reaches a log line', async () => {
    const clinic = await w.clinic();
    await startLink(w, clinic);
    const qr = await call(w.app, 'GET', `${url}/qr`, clinic.owner.cookie);
    const value = qr.json<{ value: string }>().value;
    await w.clinics.scan(sessionOf(clinic.clinicId), CLINIC_NUMBER);
    expect(value).not.toBe('');
    const text = w.app.logs.text();
    expect(text).not.toContain(value);
    expect(text).not.toContain(CLINIC_NUMBER.slice(1));
  });
});
