// Spec A-05 criterion 19, security (slice A-05-06; contract rows «شاشة الانتظار»: pairing and
// waiting for the owner): a TV with no session asks for a 6-digit code valid 10 minutes, with its
// kind from the user agent; 10 codes per IP per 15 minutes, then 429 `rate_limited`. An unknown
// poll token answers 404. The device token is checked before any clinic data is read: none, a
// garbled one, one with a forged signature, one whose clinic or screen was swapped (another
// clinic's screen) all answer 401 and read nothing.
import { createHmac, randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { activeMember } from '../team/support.ts';
import {
  ANDROID_TV_UA,
  codeOf,
  freshIp,
  pairedScreen,
  pairingRows,
  pollOf,
  screenTokenOf,
  stateOf,
  tvCode,
} from './screen-support.ts';
import { type DayWorld, dayWorld, errorOf, type Member, post } from './support.ts';

let w: DayWorld;
let doctor: Member;
let token = '';
let otherToken = '';

beforeAll(async () => {
  w = await dayWorld(2026_12_06_02);
  doctor = await w.doctor();
  token = (
    await pairedScreen(w, 'شاشة الصالة', { showBy: 'doctor', memberIds: [doctor.membershipId] })
  ).token;
}, 180_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('pairing codes', () => {
  it('gives six digits, a poll token and an expiry 10 minutes ahead', async () => {
    const tv = await tvCode(w.world.app);
    expect(tv.code).toMatch(/^\d{6}$/);
    expect(tv.pollToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(new Date(tv.expiresAt).getTime() - w.clock.now().getTime()).toBe(10 * 60_000);
  });

  it('reads the device kind from the user agent', async () => {
    const kinds: string[] = [];
    for (const ua of [ANDROID_TV_UA, 'curl/8.0', 'Mozilla/5.0 (X11; Linux x86_64) Firefox/120']) {
      await tvCode(w.world.app, undefined, ua);
      const rows = await pairingRows();
      kinds.push(rows.at(-1)?.deviceKind ?? '');
    }
    expect(kinds).toEqual(['android_tv', 'other', 'browser']);
  });

  it('answers 429 rate_limited after 10 codes from one IP in 15 minutes', async () => {
    const ip = freshIp();
    for (let i = 0; i < 10; i += 1) expect((await codeOf(w.world.app, ip)).statusCode).toBe(201);
    const res = await codeOf(w.world.app, ip);
    expect(res.statusCode).toBe(429);
    expect(errorOf(res).code).toBe('rate_limited');
    // Another address is not held back.
    expect((await codeOf(w.world.app, freshIp())).statusCode).toBe(201);
  });

  it('answers 404 for a poll token it never gave', async () => {
    const res = await pollOf(w.world.app, randomBytes(32).toString('base64url'));
    expect(res.statusCode).toBe(404);
  });

  it('stores no IP in clear', async () => {
    const ip = freshIp();
    await tvCode(w.world.app, ip);
    expect(JSON.stringify(await pairingRows())).not.toContain(ip);
  });
});

describe('the device token', () => {
  beforeAll(async () => {
    // Another clinic's screen, paired by its owner.
    const other = await w.world.clinic();
    const doctorThere = await activeMember(w.world, other, [{ role: 'doctor', branchId: null }]);
    otherToken = await pairedScreenOf(other.owner.cookie, other.branchId, doctorThere.membershipId);
  }, 180_000);

  it('answers 401 without one, or with a garbled one', async () => {
    expect((await stateOf(w.world.app, null)).statusCode).toBe(401);
    expect((await stateOf(w.world.app, 'v1.nonsense')).statusCode).toBe(401);
    expect((await screenTokenOf(w.world.app, null)).statusCode).toBe(401);
  });

  it('answers 401 for a forged signature', async () => {
    const parts = token.split('.');
    parts[4] = createHmac('sha256', 'not the key').update('x').digest('base64url');
    const res = await stateOf(w.world.app, parts.join('.'));
    expect(res.statusCode).toBe(401);
    expect(errorOf(res).code).toBe('unauthorized');
  });

  it('answers 401 when the clinic or the screen in it is swapped', async () => {
    const mine = token.split('.');
    const theirs = otherToken.split('.');
    // This clinic's id with the other clinic's screen, secret and signature.
    const swappedTenant = [theirs[0], mine[1], theirs[2], theirs[3], theirs[4]].join('.');
    expect((await stateOf(w.world.app, swappedTenant)).statusCode).toBe(401);
    // The other clinic's id and signature with this screen.
    const swappedScreen = [theirs[0], theirs[1], mine[2], theirs[3], theirs[4]].join('.');
    expect((await stateOf(w.world.app, swappedScreen)).statusCode).toBe(401);
    // A different secret under a valid shape.
    const swappedSecret = [mine[0], mine[1], mine[2], theirs[3], mine[4]].join('.');
    expect((await stateOf(w.world.app, swappedSecret)).statusCode).toBe(401);
  });

  it('reads its own screen with the token', async () => {
    expect((await stateOf(w.world.app, token)).statusCode).toBe(200);
    expect((await stateOf(w.world.app, otherToken)).statusCode).toBe(200);
  });

  it('answers 503 realtime_unavailable for the channel token without Centrifugo', async () => {
    const res = await screenTokenOf(w.world.app, token);
    expect(res.statusCode).toBe(503);
    expect(errorOf(res).code).toBe('realtime_unavailable');
  });
});

/** A screen of another clinic's branch showing one of its doctors, paired: its token. */
async function pairedScreenOf(cookie: string, branchId: string, memberId: string) {
  const res = await post(
    w.world.app,
    '/queue/screens',
    { branchId, name: 'شاشة', showBy: 'doctor', memberIds: [memberId] },
    cookie,
  );
  if (res.statusCode !== 201) throw new Error(`other screen: ${res.body}`);
  const screenId = res.json<{ screen: { id: string } }>().screen.id;
  const tv = await tvCode(w.world.app);
  const pair = await post(
    w.world.app,
    `/queue/screens/${screenId}/pair`,
    { code: tv.code },
    cookie,
  );
  if (pair.statusCode !== 200) throw new Error(`other pair: ${pair.body}`);
  const poll = await pollOf(w.world.app, tv.pollToken);
  return poll.json<{ deviceToken: string }>().deviceToken;
}
