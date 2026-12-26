// OD-97 (A-01-09 security review M1): an owner cannot remove another owner's owner role, so a
// co-owner cannot demote an owner, reset their TOTP and take the account over through a new
// link. The owner themselves still may give it up (while another owner stays).
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, signIn, testClock } from '../identity/support.ts';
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
  tokenOf,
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

  it('a co-owner gets no password link for them (409 owner_link_platform); nothing changes', async () => {
    const b = await coOwner();
    const url = `/team/members/${b.membershipId}/setup-link`;
    const res = await post(world.app, url, {}, clinic.owner.cookie);
    expect(res.statusCode).toBe(409);
    expect(errorCode(res)).toBe('owner_link_platform');
    // Their session and their password stand.
    expect((await get(world.app, '/auth/session', b.cookie)).statusCode).toBe(200);
    expect((await signIn(world.app, b.phone, PASSWORD)).statusCode).toBe(200);
  });

  it('a link issued before its holder became an owner opens nothing', async () => {
    const m = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
    const url = `/team/members/${m.membershipId}/setup-link`;
    const issued = await post(world.app, url, {}, clinic.owner.cookie);
    expect(issued.statusCode, issued.body).toBe(200);
    expect((await setRoles(m.membershipId, clinic.owner.cookie, 'owner')).statusCode).toBe(200);
    const used = await post(world.app, '/auth/setup-link/consume', {
      token: tokenOf(issued.json<{ url: string }>().url),
      password: 'other calm window 77',
    });
    expect(used.statusCode).toBe(404);
    expect(errorCode(used)).toBe('link_invalid');
  });

  it('a new link asked for while a co-owner sets up their account is refused', async () => {
    const b = await addMember(world.app, clinic.owner.cookie, {
      phone: world.phone(),
      roles: [{ role: 'owner', branchId: null }],
    });
    let asked: ReturnType<typeof post> | undefined;
    let cookie = '';
    // The owners' lock is held here, so the request has read "no account yet" and waits.
    await superuserDb(workerDatabaseName()).transaction(async (tx) => {
      const key = `shifa.owners:${clinic.clinicId}`;
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
      asked = post(
        world.app,
        `/team/members/${b.membershipId}/setup-link`,
        {},
        clinic.owner.cookie,
      );
      void asked.then(() => undefined);
      await expect
        .poll(
          async () => {
            const waiting = await superuserDb(workerDatabaseName()).execute(
              sql`select 1 from pg_locks where locktype = 'advisory' and not granted and database = (select oid from pg_database where datname = current_database())`,
            );
            return waiting.rows.length;
          },
          { timeout: 10_000 },
        )
        .toBeGreaterThan(0);
      cookie = await useMemberLink(world.app, b.linkUrl);
    });
    const res = await asked;
    expect(res?.statusCode).toBe(409);
    expect(res && errorCode(res)).toBe('owner_link_platform');
    // The owner's session stands.
    expect((await get(world.app, '/auth/session', cookie)).statusCode).toBe(200);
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
