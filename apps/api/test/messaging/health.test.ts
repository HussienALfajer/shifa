// Spec A-09 criteria 14, 19, 58, ADR-0036: every five minutes the API asks the gateway how each
// linked session stands, so a lost webhook or a dead container shows. It only looks: it restarts,
// links and logs out nothing that works, and ends a link nobody finished.
import { whatsappSession } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tenantAuditRows } from '../team/support.ts';
import {
  call,
  later,
  linkedClinic,
  linkPlatform,
  type MessagingWorld,
  MINUTE,
  messagingWorld,
  PLATFORM_SESSION,
  sessionOf,
  startLink,
  stateOf,
} from './support.ts';

let w: MessagingWorld;

beforeAll(async () => {
  w = await messagingWorld(2026_12_24_06);
});
afterAll(async () => {
  await w.close();
});

const platformState = async () =>
  (await call(w.app, 'GET', '/platform/messaging', w.admin.cookie)).json<{
    number: { state: string; lastSeenAt: string | null };
  }>().number;

describe('the health check', () => {
  it('shows a gateway that stopped answering, and one that is back', async () => {
    const clinic = await linkedClinic(w);
    await linkPlatform(w);
    w.clinics.down = true;
    w.platform.down = true;
    await later(w, 6 * MINUTE);
    await w.health();
    expect(await stateOf(w, clinic)).toMatchObject({
      state: 'gateway_down',
      phoneMasked: '+963 ••• ••• 001',
      allowed: ['unlink'],
    });
    expect((await platformState()).state).toBe('gateway_down');

    w.clinics.down = false;
    w.platform.down = false;
    await later(w, 6 * MINUTE);
    await w.health();
    expect((await stateOf(w, clinic)).state).toBe('linked');
    expect((await platformState()).state).toBe('linked');
  });

  it('asks once in five minutes', async () => {
    const clinic = await linkedClinic(w);
    await later(w, 6 * MINUTE);
    const asked = () =>
      w.clinics.calls.filter(
        (c) => c.path === '/api/sessions/:name' && c.body['session'] === clinic.session,
      ).length;
    await w.health();
    const once = asked();
    expect(once).toBeGreaterThan(0);
    await Promise.all([w.health(), w.health()]);
    expect(asked()).toBe(once);
  });

  it('finds the logout whose webhook was lost, and repairs nothing by itself', async () => {
    const clinic = await linkedClinic(w);
    w.clinics.setStatus(clinic.session, 'FAILED');
    await later(w, 6 * MINUTE);
    const made = w.clinics.calls.length;
    await w.health();
    expect((await stateOf(w, clinic)).state).toBe('unlinked_by_phone');
    expect(w.clinics.calls.slice(made).every((c) => c.method === 'GET')).toBe(true);
  });

  it('finds the scan whose webhook was lost', async () => {
    const clinic = await w.clinic();
    await startLink(w, clinic);
    const session = sessionOf(clinic.clinicId);
    const twin = await linkedClinic(w);
    const s = w.clinics.session(session);
    s.me = w.clinics.session(twin.session).me;
    w.clinics.setStatus(session, 'WORKING');
    await later(w, 6 * MINUTE);
    await w.health();
    expect((await stateOf(w, clinic)).state).toBe('linked');
  });

  it('finds a warning that came with no event', async () => {
    const clinic = await linkedClinic(w);
    const s = w.clinics.session(clinic.session);
    if (s.me) s.me = { ...s.me, messageCapping: { cappingStatus: 'CAPPED' } };
    await later(w, 6 * MINUTE);
    await w.health();
    expect(await stateOf(w, clinic)).toMatchObject({ state: 'paused', cause: { kind: 'warned' } });
  });

  it('ends a link nobody finished in a quarter of an hour', async () => {
    const clinic = await w.clinic();
    await startLink(w, clinic);
    await later(w, 16 * MINUTE);
    await w.health();
    expect((await stateOf(w, clinic)).state).toBe('not_linked');
    expect(w.clinics.sessions.has(sessionOf(clinic.clinicId))).toBe(false);
    expect((await tenantAuditRows(clinic.clinicId)).at(-1)).toMatchObject({
      event: 'whatsapp.linking_stopped',
      actorId: null,
      data: { by: 'time' },
    });
  });

  it('goes on when one container is away, and logs no name or number', async () => {
    w.platform.down = true;
    const clinic = await linkedClinic(w);
    w.clinics.setStatus(clinic.session, 'FAILED');
    await later(w, 6 * MINUTE);
    await w.health();
    w.platform.down = false;
    expect((await stateOf(w, clinic)).state).toBe('unlinked_by_phone');
    expect(w.platform.sessions.has(PLATFORM_SESSION)).toBe(true);
    expect(w.app.logs.text()).not.toMatch(/9639800770\d\d/);
  });

  it('names a phone not seen for ten days', async () => {
    const clinic = await linkedClinic(w);
    const seen = new Date(w.clock.now().getTime() - 11 * 24 * 60 * MINUTE);
    await superuserDb(workerDatabaseName())
      .update(whatsappSession)
      .set({ lastSeenAt: seen, linkedAt: seen })
      .where(eq(whatsappSession.tenantId, clinic.clinicId));
    expect(await stateOf(w, clinic)).toMatchObject({
      state: 'linked',
      unseenDays: 11,
      lastSeenAt: seen.toISOString(),
    });
  });
});
