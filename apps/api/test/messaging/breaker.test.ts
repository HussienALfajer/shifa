// Spec A-09 criteria 14, 19, 46, ADR-0036 (contract row "Resume"): a refusal by WhatsApp or its
// standing warning stops the clinic's sending for 24 hours, then until its owner resumes. The
// backlog items of S5's reviews: a warning that still stands after a resume does not pause again,
// events are ordered by the gateway's time, and one clinic's pause is its own.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Clinic, errorCode, tenantAuditRows } from '../team/support.ts';
import {
  call,
  chatOf,
  HOUR,
  later,
  linkedClinic,
  type MessagingWorld,
  MINUTE,
  messagingWorld,
  startLink,
  stateOf,
} from './support.ts';

let w: MessagingWorld;
const url = '/messaging/whatsapp';

beforeAll(async () => {
  w = await messagingWorld(2026_12_24_03);
});
afterAll(async () => {
  await w.close();
});

async function resume(clinic: Clinic, expectVersion?: number) {
  const version = expectVersion ?? (await stateOf(w, clinic)).version;
  const body = { commandId: randomUUID(), expectVersion: version };
  return call(w.app, 'POST', `${url}/resume`, clinic.owner.cookie, body);
}

/** One message of the clinic refused: the confirmation of a patient's opt-out. */
async function refusedSend(session: string, mode: 'error463' | 'error475' | 'fault') {
  const from = chatOf(w.phone());
  await w.clinics.inbound(session, { from, body: 'مرحبا' });
  w.clinics.sendMode = mode;
  await w.clinics.inbound(session, { from, body: 'إيقاف' });
  await w.settled();
  w.clinics.sendMode = 'ok';
}

describe('a refusal or a warning', () => {
  it.each([
    ['error463', 'restricted'],
    ['error475', 'capped'],
  ] as const)('%s pauses the clinic for 24 hours: %s', async (mode, kind) => {
    const clinic = await linkedClinic(w);
    await refusedSend(clinic.session, mode);
    const state = await stateOf(w, clinic);
    expect(state).toMatchObject({ state: 'paused', cause: { kind, note: null } });
    expect(state.allowed).toEqual(['unlink', 'link_other']);
    expect(new Date(state.pausedUntil ?? 0).getTime()).toBe(w.clock.now().getTime() + 24 * HOUR);
    const paused = (await tenantAuditRows(clinic.clinicId)).at(-1);
    expect(paused).toMatchObject({
      event: 'whatsapp.paused',
      data: { cause: kind },
      actorId: null,
    });
  });

  it('a fault of the gateway that only mentions the digits pauses nothing', async () => {
    const clinic = await linkedClinic(w);
    await refusedSend(clinic.session, 'fault');
    expect((await stateOf(w, clinic)).state).toBe('linked');
  });

  it('a refusal in a tick, and the reach-out lock, pause like a refused send', async () => {
    const one = await linkedClinic(w);
    await w.clinics.ack(one.session, `true_${chatOf(w.phone())}_AB12`, -1, { error: 463 });
    expect((await stateOf(w, one)).cause?.kind).toBe('restricted');
    const two = await linkedClinic(w);
    await w.clinics.lock(two.session, true);
    expect((await stateOf(w, two)).cause?.kind).toBe('warned');
  });

  it('is one clinic’s own', async () => {
    const one = await linkedClinic(w);
    const two = await linkedClinic(w);
    await w.clinics.warn(one.session, 'FIRST_WARNING');
    expect((await stateOf(w, one)).state).toBe('paused');
    expect((await stateOf(w, two)).state).toBe('linked');
  });
});

describe('a pause', () => {
  it('a later refusal lengthens the pause', async () => {
    const clinic = await linkedClinic(w);
    await w.clinics.warn(clinic.session, 'FIRST_WARNING');
    const first = (await stateOf(w, clinic)).pausedUntil ?? '';
    await later(w, 10 * MINUTE);
    await w.clinics.warn(clinic.session, 'CAPPED');
    const second = (await stateOf(w, clinic)).pausedUntil ?? '';
    expect(new Date(second).getTime() - new Date(first).getTime()).toBe(10 * MINUTE);
  });

  it('a warning seen while a refusal already paused is the same incident', async () => {
    const clinic = await linkedClinic(w);
    await refusedSend(clinic.session, 'error463');
    await later(w, 10 * MINUTE);
    await w.clinics.warn(clinic.session, 'FIRST_WARNING');
    const state = await stateOf(w, clinic);
    expect(state).toMatchObject({ state: 'paused', cause: { kind: 'restricted' } });
    expect(new Date(state.pausedUntil ?? 0).getTime()).toBe(w.clock.now().getTime() + 24 * HOUR);
    const pauses = (await tenantAuditRows(clinic.clinicId)).filter(
      (r) => r.event === 'whatsapp.paused',
    );
    expect(pauses).toHaveLength(1);
  });

  it('unlinking and linking again does not end a pause', async () => {
    const clinic = await linkedClinic(w);
    await refusedSend(clinic.session, 'error463');
    const { version } = await stateOf(w, clinic);
    await call(w.app, 'DELETE', url, clinic.owner.cookie, { expectVersion: version });
    await startLink(w, clinic);
    await w.clinics.scan(clinic.session, '+963980077003');
    expect((await stateOf(w, clinic)).state).toBe('paused');
  });
});

describe('events out of order', () => {
  it('an older status changes nothing', async () => {
    const clinic = await linkedClinic(w);
    const before = w.clock.now().getTime();
    w.clock.advanceBy(2000);
    await w.clinics.emitStatus(clinic.session);
    // The logout of the link before this one arrives late.
    w.clinics.setStatus(clinic.session, 'FAILED');
    await w.clinics.emitStatus(clinic.session, { at: before - 1000 });
    expect((await stateOf(w, clinic)).state).toBe('linked');
    await w.clinics.emitStatus(clinic.session);
    expect((await stateOf(w, clinic)).state).toBe('unlinked_by_phone');
    // And the WORKING from before the logout does not link it again.
    w.clinics.setStatus(clinic.session, 'WORKING');
    await w.clinics.emitStatus(clinic.session, { at: before });
    expect((await stateOf(w, clinic)).state).toBe('unlinked_by_phone');
  });

  it('a warning older than the last pause’s cause says nothing', async () => {
    const clinic = await linkedClinic(w);
    const before = w.clock.now().getTime();
    w.clock.advanceBy(5000);
    await refusedSend(clinic.session, 'error463');
    await w.clinics.warn(clinic.session, 'FIRST_WARNING', { at: before });
    expect((await stateOf(w, clinic)).cause?.kind).toBe('restricted');
  });
});

// Last: no clinic can be created once the test clock is an hour from the database's.
describe('resuming', () => {
  it('waits for the day, then for the owner; a standing warning does not pause again', async () => {
    const clinic = await linkedClinic(w);
    await w.clinics.warn(clinic.session, 'FIRST_WARNING');
    const early = await resume(clinic);
    expect([early.statusCode, errorCode(early)]).toEqual([409, 'still_paused']);
    expect(early.json<{ error: { until?: string } }>().error.until).toBe(
      (await stateOf(w, clinic)).pausedUntil,
    );

    await later(w, 24 * HOUR + 1000);
    // Nothing starts again by itself.
    expect(await stateOf(w, clinic)).toMatchObject({
      state: 'awaiting_resume',
      allowed: ['unlink', 'link_other', 'resume'],
    });
    const stale = await resume(clinic, 0);
    expect([stale.statusCode, errorCode(stale)]).toEqual([409, 'stale']);
    const resumed = await resume(clinic);
    expect(resumed.json()).toMatchObject({ state: 'linked', cause: null, pausedUntil: null });
    // Again: sending already goes on.
    expect((await resume(clinic, 0)).statusCode).toBe(200);

    // The same standing warning on every event since: not another pause.
    await w.clinics.emitStatus(clinic.session);
    await w.clinics.inbound(clinic.session, { from: chatOf(w.phone()), body: 'مرحبا' });
    expect((await stateOf(w, clinic)).state).toBe('linked');
    // A harder one is.
    await w.clinics.warn(clinic.session, 'CAPPED');
    expect(await stateOf(w, clinic)).toMatchObject({ state: 'paused', cause: { kind: 'warned' } });
  });
});
