// A-07-16 (ADR-0057): the key of what a member's browser keeps. The same member of the same clinic
// always gets the same key, on any device and after signing in again; another member, or the same
// person in another clinic, never does; nobody can name whose key they want; without a clinic or in
// a support session there is none.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { request, supportTab, supportWorld, type World } from '../support-access/support.ts';
import {
  activeMember,
  addMember,
  type Clinic,
  errorCode,
  get,
  post,
  type TeamWorld,
  teamWorld,
  tokenOf,
} from '../team/support.ts';
import { PASSWORD, sessionCookie, signIn, testClock } from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
let other: Clinic;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_28);
  clinic = await world.clinic();
  other = await world.clinic();
});

afterAll(async () => {
  await world.app.app.close();
});

interface Answer {
  tenantId: string;
  userId: string;
  key: string;
}
async function keyOf(cookie: string, query = ''): Promise<Answer> {
  const res = await get(world.app, `/me/device-key${query}`, cookie);
  expect(res.statusCode, res.body).toBe(200);
  return res.json<Answer>();
}

describe('the device key', () => {
  it('32 bytes, the same after signing in again, never cached', async () => {
    const doctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    const first = await keyOf(doctor.cookie);
    expect(first.tenantId).toBe(clinic.clinicId);
    expect(first.userId).toBe(doctor.userId);
    expect(Buffer.from(first.key, 'base64')).toHaveLength(32);
    const again = sessionCookie(await signIn(world.app, doctor.phone, PASSWORD)) ?? '';
    expect(await keyOf(again)).toEqual(first);
    const res = await get(world.app, '/me/device-key', again);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('two members of a clinic never share one, and no parameter names another', async () => {
    const a = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    const b = await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]);
    const mine = await keyOf(a.cookie);
    expect((await keyOf(b.cookie)).key).not.toBe(mine.key);
    const asked = await keyOf(b.cookie, `?userId=${a.userId}&tenantId=${other.clinicId}`);
    expect(asked).toEqual(await keyOf(b.cookie));
  });

  it('owners of two clinics: each key is for the clinic of the session', async () => {
    const mine = await keyOf(clinic.owner.cookie);
    const theirs = await keyOf(other.owner.cookie);
    expect(theirs.tenantId).toBe(other.clinicId);
    expect(theirs.key).not.toBe(mine.key);
  });

  it('none without a session, nor for a super admin (no clinic)', async () => {
    expect((await get(world.app, '/me/device-key')).statusCode).toBe(401);
    const res = await get(world.app, '/me/device-key', world.admin.cookie);
    expect(res.statusCode).toBe(403);
    expect(errorCode(res)).toBe('forbidden');
  });

  it('the same person in two clinics gets two keys', async () => {
    const doctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    const before = await keyOf(doctor.cookie);
    const here = await joinOther(doctor.phone, doctor.cookie);
    const after = await keyOf(here);
    expect(after.tenantId).toBe(other.clinicId);
    expect(after.key).not.toBe(before.key);
  });
});

/** The member, added to the other clinic too, with the session switched to it. */
async function joinOther(phone: string, cookie: string): Promise<string> {
  const added = await addMember(world.app, other.owner.cookie, {
    phone,
    roles: [{ role: 'doctor', branchId: null }],
  });
  const accepted = await post(
    world.app,
    '/invitations/accept',
    { token: tokenOf(added.linkUrl) },
    cookie,
  );
  expect(accepted.statusCode, accepted.body).toBeLessThan(300);
  const switched = await post(world.app, '/me/switch', { tenantId: other.clinicId }, cookie);
  expect(switched.statusCode, switched.body).toBe(200);
  return cookie;
}

describe('a support session', () => {
  let support: World;
  beforeAll(async () => {
    support = await supportWorld();
  });
  afterAll(async () => {
    await support.app.app.close();
  });

  it('keeps nothing on the device, so it gets no key', async () => {
    const { tab } = await supportTab(support);
    const res = await request(support, 'GET', '/me/device-key', tab);
    expect(res.statusCode).toBe(403);
    expect(errorCode(res)).toBe('forbidden');
  });
});
