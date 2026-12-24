// A-01-04 and A-01-12 security reviews M1, OD-88 (closed in A-09-02): adding a member, issuing a link
// and correcting a phone each tell whether a phone has an account, so a clinic makes thirty an hour,
// together; another clinic's count is its own.
import { auditEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { testClock } from '../identity/support.ts';
import {
  addMember,
  type Clinic,
  errorCode,
  patch,
  post,
  type TeamWorld,
  teamWorld,
  tenantAuditRows,
} from './support.ts';

let world: TeamWorld;
let clinic: Clinic;
let other: Clinic;

beforeAll(async () => {
  world = await teamWorld(testClock(), 2026_12_24_15);
  clinic = await world.clinic();
  other = await world.clinic();
});
afterAll(async () => {
  await world.app.app.close();
});

const add = (of: Clinic) =>
  addMember(world.app, of.owner.cookie, {
    phone: world.phone(),
    roles: [{ role: 'receptionist', branchId: null }],
  });

/** `count` links made `minutesAgo`, as the audit remembers them. */
const made = (count: number, minutesAgo: number) =>
  superuserDb(workerDatabaseName())
    .insert(auditEvent)
    .values(
      Array.from({ length: count }, () => ({
        tenantId: clinic.clinicId,
        event: 'member.link_issued' as const,
        at: new Date(Date.now() - minutesAgo * 60_000),
      })),
    );

it('refuses the thirty-first of the three within an hour, and writes nothing', async () => {
  const cookie = clinic.owner.cookie;
  const first = await add(clinic);
  expect(first.res.statusCode).toBe(201);
  await made(40, 61);
  await made(28, 30);
  const last = await post(world.app, `/team/members/${first.membershipId}/setup-link`, {}, cookie);
  expect(last.statusCode, last.body).toBeLessThan(300);

  const before = (await tenantAuditRows(clinic.clinicId)).length;
  const refused = [
    (await add(clinic)).res,
    await post(world.app, `/team/members/${first.membershipId}/setup-link`, {}, cookie),
    await patch(
      world.app,
      `/team/members/${first.membershipId}/phone`,
      { phone: world.phone() },
      cookie,
    ),
  ];
  for (const res of refused) {
    expect([res.statusCode, errorCode(res)]).toEqual([429, 'rate_limited']);
    const { until } = res.json<{ error: { until: string } }>().error;
    const minutes = (new Date(until).getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(28);
    expect(minutes).toBeLessThan(31);
  }
  expect((await tenantAuditRows(clinic.clinicId)).length).toBe(before);
  expect((await add(other)).res.statusCode).toBe(201);
  // The platform hears of it by the clinic's id, not a phone.
  const line = world.app.logs
    .text()
    .split('\n')
    .find((l) => l.includes('member links limited'));
  expect(line).toContain(clinic.clinicId);
  expect(line).not.toMatch(/963\d{9}/);
});
