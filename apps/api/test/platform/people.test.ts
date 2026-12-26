// A-01a criterion 13 and A-01b criterion 3 (ADR-0069): the super admin helps the very person asked
// for. A clinic may have several owners: each is on the clinic's page and an action names one. A
// member whose account works in two clinics, which no owner may reset, gets back in through the
// clinic and their phone. Each action says why, is audited, and ends the person's sessions.

import { ClinicDetail } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PASSWORD, signIn, testClock } from '../identity/support.ts';
import { STEP_MS } from '../identity/totp.ts';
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
import { enrolTotp, linkRows, platformAuditRows } from './support.ts';

const clock = testClock();
let world: TeamWorld;

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_26);
});
afterAll(async () => {
  await world.app.app.close();
});

const why = { reason: 'lost_access' };
const detailOf = async (clinic: Clinic) => {
  const res = await get(world.app, `/platform/clinics/${clinic.clinicId}`, world.admin.cookie);
  return ClinicDetail.parse(res.json());
};
const act = (
  clinic: Clinic,
  action: 'setup-link' | 'reset-mfa' | 'end-sessions',
  body: Record<string, unknown>,
) =>
  post(world.app, `/platform/clinics/${clinic.clinicId}/owner/${action}`, body, world.admin.cookie);
const alive = async (cookie: string) =>
  (await get(world.app, '/auth/session', cookie)).statusCode === 200;
const mfaOf = async (phone: string) =>
  (await signIn(world.app, phone, PASSWORD)).json<{ mfa: string }>().mfa;

type Active = Awaited<ReturnType<typeof activeMember>>;
async function enrolled(member: Active): Promise<Active> {
  const { cookie } = await enrolTotp(world.app, member.cookie, clock);
  clock.advanceBy(2 * STEP_MS);
  return { ...member, cookie };
}
const secondOwner = async (clinic: Clinic) =>
  enrolled(await activeMember(world, clinic, [{ role: 'owner', branchId: null }]));
const doctorOf = async (clinic: Clinic) =>
  enrolled(await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]));
/** The same person works in `clinic` too. */
async function alsoIn(clinic: Clinic, member: Active): Promise<string> {
  const invited = await addMember(world.app, clinic.owner.cookie, {
    phone: member.phone,
    roles: [{ role: 'doctor', branchId: null }],
  });
  const token = tokenOf(invited.linkUrl);
  const res = await post(world.app, '/invitations/accept', { token }, member.cookie);
  expect(res.statusCode, res.body).toBe(204);
  return invited.membershipId;
}

describe('a clinic with two owners (A-01a criterion 13)', () => {
  it('shows both, and resets the one that was named', async () => {
    const clinic = await world.clinic();
    const second = await secondOwner(clinic);
    const { owner, owners } = await detailOf(clinic);
    expect(owners.map((o) => o.membershipId).sort()).toEqual(
      [clinic.ownerMembershipId, second.membershipId].sort(),
    );
    expect(owner).toEqual(owners[0]);

    for (const [who, other] of [
      [second, clinic.owner],
      [{ membershipId: clinic.ownerMembershipId, ...clinic.owner, phone: clinic.ownerPhone }, null],
    ] as const) {
      const res = await act(clinic, 'reset-mfa', { membershipId: who.membershipId, ...why });
      expect(res.statusCode, res.body).toBe(204);
      expect(await alive(who.cookie)).toBe(false);
      if (other) expect(await alive(other.cookie)).toBe(true);
      expect(await mfaOf(who.phone)).toBe('none');
    }
    const rows = (await platformAuditRows()).filter(
      (r) => r.event === 'owner.mfa_reset' && r.targetId === second.userId,
    );
    expect(rows).toMatchObject([{ data: { clinicId: clinic.clinicId, reason: 'lost_access' } }]);
  });

  it('puts one who left last, and never acts on them', async () => {
    const clinic = await world.clinic();
    const second = await secondOwner(clinic);
    const left = `/team/members/${clinic.ownerMembershipId}/deactivate`;
    expect((await post(world.app, left, {}, second.cookie)).statusCode).toBeLessThan(300);

    const detail = await detailOf(clinic);
    expect(detail.owners.map((o) => [o.membershipId, o.status])).toEqual([
      [second.membershipId, 'active'],
      [clinic.ownerMembershipId, 'deactivated'],
    ]);
    expect(detail).toMatchObject({ ownerStatus: 'active', owner: { status: 'active' } });
    const links = (await linkRows()).length;
    for (const action of ['setup-link', 'reset-mfa', 'end-sessions'] as const) {
      const res = await act(clinic, action, { membershipId: clinic.ownerMembershipId, ...why });
      expect([res.statusCode, errorCode(res)], action).toEqual([409, 'member_deactivated']);
    }
    expect(await linkRows()).toHaveLength(links);
  });

  it('acts on an owner of this clinic only, and never without a name and a reason', async () => {
    const [clinic, other] = [await world.clinic(), await world.clinic()];
    const doctor = await doctorOf(clinic);
    for (const membershipId of [other.ownerMembershipId, doctor.membershipId]) {
      const res = await act(clinic, 'end-sessions', { membershipId, ...why });
      expect(res.statusCode).toBe(404);
    }
    expect(await alive(other.owner.cookie)).toBe(true);
    expect(await alive(doctor.cookie)).toBe(true);
    const { ownerMembershipId: membershipId } = clinic;
    for (const body of [{}, why, { membershipId }, { membershipId, reason: 'because' }]) {
      expect((await act(clinic, 'end-sessions', body)).statusCode).toBe(400);
    }
    expect(await alive(clinic.owner.cookie)).toBe(true);
  });
});

describe('a member who lost their authenticator (A-01b criterion 3)', () => {
  const reset = (clinic: Clinic, body: Record<string, unknown>, cookie = world.admin.cookie) =>
    post(world.app, `/platform/clinics/${clinic.clinicId}/members/reset-mfa`, body, cookie);

  it('gets back in from either clinic where no owner may reset them', async () => {
    const [clinic, other] = [await world.clinic(), await world.clinic()];
    const m = await doctorOf(clinic);
    const there = await alsoIn(other, m);
    const byOwner = await post(
      world.app,
      `/team/members/${m.membershipId}/reset-mfa`,
      {},
      clinic.owner.cookie,
    );
    expect(errorCode(byOwner)).toBe('account_shared');

    // As it is written on their card: spaces, no country code.
    const phone = `0${m.phone.slice(4, 7)} ${m.phone.slice(7)}`;
    const res = await reset(other, { phone, ...why });
    expect(res.statusCode, res.body).toBe(204);
    expect(await alive(m.cookie)).toBe(false);
    expect(await mfaOf(m.phone)).toBe('none');
    const rows = await platformAuditRows();
    const row = rows.filter((r) => r.event === 'clinic.member_mfa_reset');
    expect(row).toMatchObject([
      { targetId: m.userId, data: { membershipId: there, clinicId: other.clinicId, ...why } },
    ]);
    expect(
      rows.filter((r) => r.event === 'auth.mfa_reset' && r.targetId === m.userId),
    ).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(m.phone);
    // Nothing is left to reset.
    expect(errorCode(await reset(other, { phone, ...why }))).toBe('mfa_not_enrolled');
  });

  it('is somebody of that clinic, and works there still', async () => {
    const [clinic, other] = [await world.clinic(), await world.clinic()];
    const m = await doctorOf(clinic);
    const pending = world.phone();
    await addMember(world.app, clinic.owner.cookie, {
      phone: pending,
      roles: [{ role: 'doctor', branchId: null }],
    });
    // Of another clinic, an invited one, nobody, and the super admin's own.
    for (const [where, phone] of [
      [other, m.phone],
      [clinic, pending],
      [clinic, world.phone()],
      [clinic, world.admin.phone],
    ] as const) {
      expect((await reset(where, { phone, ...why })).statusCode).toBe(404);
    }
    const bad = await reset(clinic, { phone: '12', ...why });
    expect([bad.statusCode, bad.body.includes('body.phone')]).toEqual([400, true]);
    expect((await reset(clinic, { phone: m.phone })).statusCode).toBe(400);
    expect((await reset(clinic, { phone: m.phone, ...why }, clinic.owner.cookie)).statusCode).toBe(
      403,
    );
    expect(await alive(m.cookie)).toBe(true);

    const left = `/team/members/${m.membershipId}/deactivate`;
    expect((await post(world.app, left, {}, clinic.owner.cookie)).statusCode).toBeLessThan(300);
    const res = await reset(clinic, { phone: m.phone, ...why });
    expect([res.statusCode, errorCode(res)]).toEqual([409, 'member_deactivated']);
    expect(await mfaOf(m.phone)).toBe('pending');
  });

  it('what was refused is on the record too, by ids and never the phone', async () => {
    const [clinic, other] = [await world.clinic(), await world.clinic()];
    const [m, bare] = [
      await doctorOf(clinic),
      await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]),
    ];
    const nobody = world.phone();
    expect((await reset(clinic, { phone: nobody, ...why })).statusCode).toBe(404);
    expect((await reset(other, { phone: m.phone, ...why })).statusCode).toBe(404);
    expect(errorCode(await reset(clinic, { phone: bare.phone, ...why }))).toBe('mfa_not_enrolled');
    const all = await platformAuditRows();
    const rows = all.filter(
      (r) =>
        r.event === 'clinic.member_reset_refused' &&
        [clinic.clinicId, other.clinicId].includes(String(r.data['clinicId'])),
    );
    const at = ({ clinicId }: Clinic) => ({ targetId: clinicId, data: { clinicId, ...why } });
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => typeof r.actorId === 'string')).toBe(true);
    expect(rows).toMatchObject([
      { ...at(clinic), data: { refused: 'not_found' } },
      { ...at(other), data: { refused: 'not_found' } },
      {
        targetId: bare.userId,
        data: { ...why, membershipId: bare.membershipId, refused: 'mfa_not_enrolled' },
      },
    ]);
    for (const phone of [nobody, m.phone, bare.phone]) {
      expect(JSON.stringify(rows)).not.toContain(phone.slice(4));
    }
  });
});
