// OD-97 (A-01-09 security review M1): an owner cannot remove another owner's owner role, so a
// co-owner cannot demote an owner, reset their TOTP and take the account over through a new
// link. The owner themselves still may give it up (while another owner stays).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import { enrolTotp } from '../platform/support.ts';
import {
  activeMember,
  addMember,
  type Clinic,
  errorCode,
  get,
  patch,
  post,
  type TeamWorld,
  teamWorld,
  useMemberLink,
} from './support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_02);
  clinic = await world.clinic();
});

afterAll(async () => {
  await world.app.app.close();
});

/** A second owner of the clinic, set up with TOTP (owners must enrol). */
async function coOwner() {
  const m = await activeMember(world, clinic, [{ role: 'owner', branchId: null }]);
  const enrolled = await enrolTotp(world.app, m.cookie, clock);
  return { ...m, cookie: enrolled.cookie };
}

const setRoles = (id: string, cookie: string, role: 'doctor' | 'owner') =>
  patch(world.app, `/team/members/${id}`, { roles: [{ role, branchId: null }] }, cookie);

describe('another owner’s owner role (OD-97)', () => {
  it('a co-owner cannot remove it (409 owner_role_protected); nothing changes', async () => {
    const b = await coOwner();
    const res = await setRoles(b.membershipId, clinic.owner.cookie, 'doctor');
    expect(res.statusCode).toBe(409);
    expect(errorCode(res)).toBe('owner_role_protected');
    const detail = await get(world.app, `/team/members/${b.membershipId}`, clinic.owner.cookie);
    expect(detail.json()).toMatchObject({ roles: [{ role: 'owner' }] });
    // So the takeover chain stops at its first step: the owner's TOTP cannot be reset.
    const reset = await post(
      world.app,
      `/team/members/${b.membershipId}/reset-mfa`,
      {},
      clinic.owner.cookie,
    );
    expect(errorCode(reset)).toBe('owner_mfa_platform');
  });

  // Their only way back while the super admin's link reaches one owner per clinic (backlog: identity).
  it('a co-owner’s link brings back an owner who lost the password, who still owes the TOTP', async () => {
    const b = await coOwner();
    const url = `/team/members/${b.membershipId}/setup-link`;
    const res = await post(world.app, url, {}, clinic.owner.cookie);
    expect(res.statusCode, res.body).toBe(200);
    expect((await get(world.app, '/auth/session', b.cookie)).statusCode).toBe(401);
    const cookie = await useMemberLink(world.app, res.json<{ url: string }>().url);
    // The password alone opens nothing: whoever made the link does not hold the second factor.
    expect((await get(world.app, '/auth/session', cookie)).json()).toMatchObject({
      mfa: 'pending',
    });
    const team = await get(world.app, '/team/members', cookie);
    expect(team.statusCode).toBe(403);
    expect(errorCode(team)).toBe('mfa_challenge_required');
  });

  it('an owner who has not set up their account yet still gets a new link', async () => {
    const added = await addMember(world.app, clinic.owner.cookie, {
      phone: world.phone(),
      roles: [{ role: 'owner', branchId: null }],
    });
    const url = `/team/members/${added.membershipId}/setup-link`;
    expect((await post(world.app, url, {}, clinic.owner.cookie)).statusCode).toBe(200);
  });

  it('the owner may give up their own owner role while another owner stays', async () => {
    const b = await coOwner();
    const res = await setRoles(b.membershipId, b.cookie, 'doctor');
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toMatchObject({ roles: [{ role: 'doctor' }] });
  });

  it('a co-owner may still give the owner role to a member', async () => {
    const m = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    const res = await setRoles(m.membershipId, clinic.owner.cookie, 'owner');
    expect(res.statusCode, res.body).toBe(200);
  });
});
