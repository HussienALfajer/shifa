// Spec A-06 Permissions (slice A-06-02): the ten `billing.*` keys in the session with the spec's
// role defaults, and the sensitive ones switched per member through the team API.
import { FixedClock } from '@shifa/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { get, patch } from '../scheduling/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';

let world: TeamWorld;
let clinic: Clinic;
let owner: string;
let desk: { cookie: string; membershipId: string };
let doctor: { cookie: string; membershipId: string };
let assistant: { cookie: string };
let accountant: { cookie: string };

beforeAll(async () => {
  world = await teamWorld(new FixedClock(new Date()), 2026_12_62);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  const at = (role: 'receptionist' | 'doctor' | 'assistant' | 'accountant') =>
    activeMember(world, clinic, [{ role, branchId: clinic.branchId }]);
  desk = await at('receptionist');
  doctor = await at('doctor');
  assistant = await at('assistant');
  accountant = await at('accountant');
}, 180_000);

afterAll(async () => {
  await world.app.app.close();
});

const keysOf = async (cookie: string) =>
  (await get(world.app, '/auth/session', cookie))
    .json<{ permissions: string[] }>()
    .permissions.filter((k) => k.startsWith('billing.'));

describe('the billing permission keys (spec A-06 Permissions)', () => {
  it('gives each role its defaults', async () => {
    expect(await keysOf(owner)).toEqual([
      'billing.cash.approve',
      'billing.cash.session',
      'billing.charge',
      'billing.discount.above_limit',
      'billing.rates.manage',
      'billing.rates.override',
      'billing.refund',
      'billing.setup.manage',
      'billing.view',
      'billing.void',
    ]);
    expect(await keysOf(desk.cookie)).toEqual([
      'billing.cash.session',
      'billing.charge',
      'billing.view',
    ]);
    // The doctor charges (a toggle, on by default: OD-191) and has no drawer («صندوقي» noKey).
    expect(await keysOf(doctor.cookie)).toEqual(['billing.charge', 'billing.view']);
    expect(await keysOf(assistant.cookie)).toEqual([]);
    expect(await keysOf(accountant.cookie)).toEqual([
      'billing.cash.approve',
      'billing.cash.session',
      'billing.charge',
      'billing.discount.above_limit',
      'billing.rates.manage',
      'billing.rates.override',
      'billing.refund',
      'billing.view',
      'billing.void',
    ]);
  });

  it('switches the sensitive keys per member', async () => {
    const res = await patch(
      world.app,
      `/team/members/${doctor.membershipId}`,
      { permissions: [{ key: 'billing.cash.session', granted: true }] },
      owner,
    );
    expect(res.statusCode).toBe(200);
    expect(await keysOf(doctor.cookie)).toContain('billing.cash.session');
    const rates = await patch(
      world.app,
      `/team/members/${desk.membershipId}`,
      { permissions: [{ key: 'billing.rates.manage', granted: true }] },
      owner,
    );
    expect(rates.statusCode).toBe(200);
    expect(await keysOf(desk.cookie)).toContain('billing.rates.manage');
  });
});
