// A request that no person made (spec A-13 criterion 30, OD-331; slice A-13-02): marked
// `x-shifa-background: 1` on the five reads a page refreshes by itself, it is answered as always and
// leaves the session's last activity, the member's and the clinic's where they were; every limit of the
// session still holds, and on any other route the mark is ignored. A support session as well.
import * as contracts from '@shifa/contracts';
import { BACKGROUND_HEADER, type Contract } from '@shifa/contracts';
import { auditEvent, membership, session } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import type { FixedClock } from '@shifa/testing';
import { and, eq, isNotNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chartId } from '../appointments/support.ts';
import { testClock } from '../identity/support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';

const MINUTE = 60_000;
let clock: FixedClock;
let world: TeamWorld;
let clinic: Clinic;
let desk: { cookie: string; userId: string; membershipId: string };

const db = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  clock = testClock();
  world = await teamWorld(clock, 2029_01_05);
  clinic = await world.clinic();
  desk = await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]);
}, 120_000);
afterAll(async () => {
  await world.app.app.close();
});

const ask = (url: string, cookie: string, mark?: string) =>
  world.app.app.inject({
    url,
    headers: { cookie, ...(mark === undefined ? {} : { [BACKGROUND_HEADER]: mark }) },
  });
const refreshed = () => [
  '/home',
  `/scheduling/needs-moving/count?branchId=${clinic.branchId}`,
  `/booking/requests/count?branchId=${clinic.branchId}`,
  `/messaging/tasks/count?branchId=${clinic.branchId}`,
  '/me/notices/count',
];
async function activity(userId = desk.userId) {
  const [own] = await db()
    .select({ at: session.lastActiveAt })
    .from(session)
    .where(eq(session.userId, userId));
  const [member] = await db()
    .select({ at: membership.lastActiveAt })
    .from(membership)
    .where(eq(membership.userId, userId));
  return [own?.at?.toISOString(), member?.at?.toISOString()];
}
const signedIn = async (cookie: string) => (await ask('/auth/session', cookie)).statusCode;

describe('the routes that honour the mark', () => {
  it('are these seven and no other', () => {
    const marked = Object.values(contracts as Record<string, unknown>).flatMap((c) => {
      const { background, method, path } = (c ?? {}) as Partial<Contract>;
      return background === true ? [`${String(method)} ${String(path)}`] : [];
    });
    expect(marked.sort()).toEqual([
      'GET /billing/plan-answers',
      'GET /billing/reviews',
      'GET /booking/requests/count',
      'GET /home',
      'GET /me/notices/count',
      'GET /messaging/tasks/count',
      'GET /scheduling/needs-moving/count',
    ]);
  });
});

// First: a grant is opened by the database's clock, which this file then leaves behind.
describe('a support session', () => {
  it('stays where it was too, and each read is written down', async () => {
    const { tab } = await supportTabOn(world, clinic);
    const [row] = await db()
      .select({ id: session.id, at: session.lastActiveAt, clinicId: session.activeTenantId })
      .from(session)
      .where(and(eq(session.activeTenantId, clinic.clinicId), isNotNull(session.supportGrantId)));
    const at = async () => {
      const [now] = await db()
        .select({ at: session.lastActiveAt })
        .from(session)
        .where(eq(session.id, row?.id ?? ''));
      return now?.at?.toISOString();
    };
    const requests = async () =>
      (
        await db()
          .select({ id: auditEvent.id })
          .from(auditEvent)
          .where(
            and(eq(auditEvent.tenantId, clinic.clinicId), eq(auditEvent.event, 'support.request')),
          )
      ).length;
    expect(await signedIn(tab)).toBe(200);
    const [before, written] = [await at(), await requests()];
    clock.advanceBy(5 * MINUTE);
    expect((await ask('/home', tab, '1')).statusCode).toBe(200);
    expect(await at()).toBe(before);
    expect(await requests()).toBe(written + 1);
    clock.advanceBy(11 * MINUTE);
    expect((await ask('/home', tab, '1')).statusCode).toBe(401);
  });
});

describe('a member’s session', () => {
  it('stays where it was after each of the five, which answer as always', async () => {
    expect(await signedIn(desk.cookie)).toBe(200);
    const before = await activity();
    for (const url of refreshed()) {
      clock.advanceBy(2 * MINUTE);
      const marked = await ask(url, desk.cookie, '1');
      expect([url, marked.statusCode]).toEqual([url, 200]);
      expect([url, await activity()]).toEqual([url, before]);
    }
    // Asked for by hand, the same read is activity.
    const now = clock.now().toISOString();
    expect((await ask('/home', desk.cookie)).statusCode).toBe(200);
    expect(await activity()).toEqual([now, now]);
  });

  it('moves whatever the mark says on every other route, and with any other mark', async () => {
    const chart = await chartId(world, clinic);
    for (const [url, mark] of [
      ['/auth/session', '1'],
      [`/patients/${chart}`, '1'],
      [`/queue/today?branchId=${clinic.branchId}`, '1'],
      ['/home', 'true'],
      ['/home', '0'],
    ] as const) {
      clock.advanceBy(2 * MINUTE);
      expect([url, (await ask(url, desk.cookie, mark)).statusCode]).toEqual([url, 200]);
      expect([url, (await activity())[0]]).toEqual([url, clock.now().toISOString()]);
    }
  });

  it('ends at its limit however often the page refreshes, and stays ended', async () => {
    const m = await activeMember(world, clinic, [{ role: 'receptionist', branchId: null }]);
    expect(await signedIn(m.cookie)).toBe(200);
    const statuses: number[] = [];
    for (let i = 0; i < 14; i += 1) {
      clock.advanceBy(5 * MINUTE);
      statuses.push((await ask('/home', m.cookie, '1')).statusCode);
    }
    const ended = statuses.indexOf(401);
    expect(ended).toBeGreaterThan(0);
    expect(new Set(statuses.slice(ended))).toEqual(new Set([401]));
    expect(await signedIn(m.cookie)).toBe(401);
  });
});
