// Spec A-09 criteria 14, 34, 58: what the health check puts right after an outage. A session given
// up here is removed at the gateway once it answers, a link scanned at the last moment counts, and
// old proofs of phones are deleted.
import { phoneClaim, phoneProof, platformInbound } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
  w = await messagingWorld(2026_12_24_16);
});
afterAll(async () => {
  await w.close();
});

describe('the health check after an outage', () => {
  it('finishes a link scanned at the last moment instead of ending it', async () => {
    const clinic = await w.clinic();
    await startLink(w, clinic);
    const s = w.clinics.session(sessionOf(clinic.clinicId));
    s.me = w.clinics.session((await linkedClinic(w)).session).me;
    w.clinics.setStatus(s.name, 'WORKING');
    await later(w, 16 * MINUTE);
    await w.health();
    expect((await stateOf(w, clinic)).state).toBe('linked');
  });

  it('removes what was unlinked while the gateway was away, and then leaves it alone', async () => {
    const clinic = await linkedClinic(w);
    await linkPlatform(w);
    const { version } = await stateOf(w, clinic);
    const removals = () =>
      w.clinics.calls.filter((c) => c.method === 'DELETE' && c.body['session'] === clinic.session)
        .length;
    w.clinics.down = true;
    w.platform.down = true;
    await call(w.app, 'DELETE', '/messaging/whatsapp', clinic.owner.cookie, {
      expectVersion: version,
    });
    await call(w.app, 'DELETE', '/platform/messaging/link', w.admin.cookie);
    await later(w, 6 * MINUTE);
    await w.health();
    expect(w.clinics.sessions.has(clinic.session)).toBe(true);
    expect(w.platform.sessions.has(PLATFORM_SESSION)).toBe(true);

    w.clinics.down = false;
    w.platform.down = false;
    await later(w, 6 * MINUTE);
    await w.health();
    expect(w.clinics.sessions.has(clinic.session)).toBe(false);
    expect(w.platform.sessions.has(PLATFORM_SESSION)).toBe(false);
    const once = removals();
    expect(once).toBeGreaterThan(0);
    await later(w, 6 * MINUTE);
    await w.health();
    expect(removals()).toBe(once);
  });

  it('deletes old proofs of phones though nobody proves one any more', async () => {
    const su = superuserDb(workerDatabaseName());
    const hash = (c: string) => c.repeat(64);
    const ago = (hours: number) => new Date(w.clock.now().getTime() - hours * 60 * MINUTE);
    for (const [c, at] of [
      ['a', ago(30)],
      ['b', ago(1)],
    ] as const) {
      const hashes = { codeHmac: hash(c), deviceHmac: hash(c), expiresAt: at };
      await su
        .insert(phoneProof)
        .values({ ...hashes, purpose: 'staff_password', phoneHmac: hash(c), ipHmac: hash(c) });
      await su.insert(phoneClaim).values({ ...hashes, phoneE164: w.phone() });
      await su.insert(platformInbound).values({ eventHash: hash(c), hidden: true, receivedAt: at });
    }
    // At most once an hour.
    await later(w, 61 * MINUTE);
    await w.health();
    const left = async () => [
      (await su.select().from(phoneProof)).map((r) => r.codeHmac),
      (await su.select().from(phoneClaim)).map((r) => r.codeHmac),
      (await su.select().from(platformInbound)).map((r) => r.eventHash),
    ];
    expect(await left()).toEqual([[hash('b')], [hash('b')], [hash('b')]]);
  });
});
