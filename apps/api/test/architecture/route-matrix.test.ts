// Calls every registered route as every caller and compares the status class with the committed
// matrix. Red cases run the same comparison against mutated copies of the matrix.
import { randomBytes, randomUUID } from 'node:crypto';
import { account, branch, membership, roleAssignment, session, setupLink } from '@shifa/db';
import {
  createTestTenants,
  fixtureId,
  insertMembership,
  syntheticPhones,
  testAuthDb,
  testDb,
  testPlatformDb,
} from '@shifa/db/testing';
import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AUTH_PORT } from '../../src/access/auth.port.ts';
import type { Principal } from '../../src/access/principal.ts';
import { ROLES, type Role } from '../../src/access/roles.ts';
import { BetterAuthAdapter } from '../../src/modules/identity/index.ts';
import { newLinkToken } from '../../src/modules/identity/links.ts';
import { ContractCheck } from '../../src/platform/contract/contract-check.ts';
import { GatedProbeController, TEST_ENTITLEMENTS, TEST_FLAGS } from '../access/gated-probe.ts';
import {
  HeaderAuthAdapter,
  headersFor,
  ProbeController,
  principalFor,
  TENANT_A,
  TENANT_B,
  TEST_GRANTS,
  TEST_PERMISSIONS,
} from '../access/probe.ts';
import { PASSWORD, seedPerson } from '../identity/support.ts';
import { buildTestApp, type TestApp } from '../support.ts';
import { bookingDoctorOf } from './route-matrix.appointments.ts';
import {
  type Caller,
  EXPECTED_MATRIX,
  type Matrix,
  type MatrixRow,
  SAMPLE_REQUESTS,
  type SampleContext,
  TEST_ONLY_ROUTES,
} from './route-matrix.expected.ts';
import { OPEN_WHEN_SUSPENDED } from './route-matrix.exports.ts';
import {
  announcementOf,
  appointmentTypeOf,
  chartOf,
  clearTypesOf,
  clinicWithAccountOwner,
  clinicWithLink,
  clinicWithLock,
  clinicWithOverride,
  fieldOf,
  nextPhone,
  openLimitsAndTestFeature,
  openSupportGrant,
  placeOf,
  roomOf,
  supportHandoffToken,
  totpState,
} from './route-matrix.fixtures.ts';
import { doctorLeaveOf, doctorScheduleOf } from './route-matrix.schedules.ts';

const CALLERS: readonly Caller[] = ['anonymous', ...ROLES];

/** Observed status classes; any number, so unexpected statuses show up in the diff. */
type Observed = Record<string, Record<Caller, number>>;

function statusClass(status: number): number {
  if (status >= 200 && status < 300) return 200;
  return status;
}

/** One synthetic person per role, and one who signs in through the sample body. */
const people = new Map<Caller, string>();
let signInPerson: SampleContext['signIn'];
let clinicId: string;

/** The phone of each seeded caller (invitations are for the caller's own phone). */
const phonesOf = new Map<Caller, string>();

/** A fresh member of the callers' clinic (A-01-04 routes). */
async function memberOfTenantA(status: 'pending' | 'deactivated' = 'pending'): Promise<string> {
  const id = randomUUID();
  // Every membership is inserted pending (A-01-05), then deactivated as the team does.
  await testDb().withTenant(
    { tenantId: TENANT_A, userId: fixtureId('matrix seeder') },
    async (tx) => {
      await tx.insert(membership).values({
        id,
        tenantId: TENANT_A,
        phoneE164: nextPhone(),
        displayName: 'موظف المصفوفة',
      });
      if (status !== 'pending') {
        await tx.update(membership).set({ status }).where(eq(membership.id, id));
      }
    },
  );
  return id;
}

/** A fresh active branch of the callers' clinic (A-01-05 routes); never its last one. */
async function branchOfTenantA(state: 'active' | 'archived' = 'active'): Promise<string> {
  const id = randomUUID();
  await testDb().withTenant({ tenantId: TENANT_A, userId: fixtureId('matrix seeder') }, (tx) =>
    tx.insert(branch).values({
      id,
      tenantId: TENANT_A,
      name: 'فرع المصفوفة',
      archivedAt: state === 'archived' ? new Date() : null,
    }),
  );
  return id;
}

/**
 * A fresh invitation for `phone` (any phone for anonymous callers), in a new clinic each time:
 * a phone is a member of a clinic once.
 */
async function invitationFor(phone: string | undefined): Promise<string> {
  return (await newInvitation(phone)).token;
}

/** The invitation's membership id: listed in the caller's chooser (A-01-05, OD-90). */
async function invitationIdFor(phone: string | undefined): Promise<string> {
  return (await newInvitation(phone)).id;
}

async function newInvitation(phone: string | undefined): Promise<{ token: string; id: string }> {
  const { token, hash } = newLinkToken();
  const id = randomUUID();
  const invited = phone ?? nextPhone();
  const { clinicId: tenantId } = await clinicWithLink();
  await testDb().withTenant({ tenantId, userId: fixtureId('matrix seeder') }, async (tx) => {
    await tx.insert(membership).values({
      id,
      tenantId,
      phoneE164: invited,
      displayName: 'مدعو المصفوفة',
    });
    await tx.insert(roleAssignment).values({ tenantId, membershipId: id, role: 'doctor' });
    await tx.insert(setupLink).values({
      tenantId,
      membershipId: id,
      purpose: 'invitation',
      tokenHash: hash,
      expiresAt: new Date(Date.now() + 3_600_000),
      invitedPhone: invited,
    });
  });
  return { token, id };
}

/**
 * A new clinic where `userId` is an active doctor (tenant-wide): what /me/switch needs. Anonymous
 * callers get an unknown id (they are refused first).
 */
async function clinicOfCaller(userId: string | undefined, phone: string | undefined) {
  if (userId === undefined || phone === undefined) return randomUUID();
  const { clinicId: tenantId } = await clinicWithLink();
  const id = randomUUID();
  await testDb().withTenant({ tenantId, userId: fixtureId('matrix seeder') }, async (tx) => {
    await insertMembership(tx, { id, tenantId, phone, userId });
    await tx.insert(roleAssignment).values({ tenantId, membershipId: id, role: 'doctor' });
  });
  return tenantId;
}

/** Puts the caller's password back to PASSWORD (the change-of-password sample changes it). */
async function knownPassword(userId: string | undefined): Promise<string> {
  if (userId !== undefined) {
    const hash = await hashPassword(PASSWORD);
    await testAuthDb().withAuth((tx) =>
      tx.update(account).set({ password: hash }).where(eq(account.userId, userId)),
    );
  }
  return PASSWORD;
}

/** A fresh active doctor of TENANT_A with an account and TOTP enrolled (staff TOTP reset). */
async function enrolledMemberOfTenantA(): Promise<string> {
  const phone = nextPhone();
  const { userId } = await seedPerson(phone);
  const id = randomUUID();
  await testDb().withTenant(
    { tenantId: TENANT_A, userId: fixtureId('matrix seeder') },
    async (tx) => {
      await insertMembership(tx, { id, tenantId: TENANT_A, phone, userId });
      await tx
        .insert(roleAssignment)
        .values({ tenantId: TENANT_A, membershipId: id, role: 'doctor' });
    },
  );
  await totpState(userId, 'enrolled');
  return id;
}

async function seedPeople(): Promise<void> {
  // The callers' clinic (principalFor: TENANT_A) and a clinic that invites them (TENANT_B).
  await createTestTenants(TENANT_A, TENANT_B);
  await openLimitsAndTestFeature(TENANT_A);
  const phones = syntheticPhones(2026_11_13, ROLES.length + 1);
  for (const [i, role] of ROLES.entries()) {
    people.set(role, (await seedPerson(phones[i] ?? '')).userId);
    phonesOf.set(role, phones[i] ?? '');
  }
  const phone = phones[ROLES.length] ?? '';
  await seedPerson(phone);
  signInPerson = { phone, password: PASSWORD };
}

/** A fresh session row for `userId` (the route under test may end it). */
async function newSession(userId: string): Promise<string> {
  const id = randomUUID();
  const now = new Date();
  await testAuthDb().withAuth((tx) =>
    tx.insert(session).values({
      id,
      userId,
      token: randomBytes(24).toString('hex'),
      expiresAt: new Date(now.getTime() + 12 * 3_600_000),
      lastActiveAt: now,
    }),
  );
  return id;
}

async function observe(app: TestApp): Promise<Observed> {
  const observed: Observed = {};
  for (const route of app.routes) {
    const [method, url] = route.split(' ') as [string, string];
    const row = {} as Record<Caller, number>;
    for (const caller of CALLERS) {
      const userId = people.get(caller);
      const otherSessionId = userId === undefined ? randomUUID() : await newSession(userId);
      const ctx: SampleContext = {
        signIn: signInPerson,
        otherSessionId,
        clinicId,
        ownedClinicId: () => clinicWithAccountOwner(),
        nextPhone,
        newLinkToken: async () => (await clinicWithLink()).token,
        totp: (state) => totpState(userId, state),
        memberId: (status) => memberOfTenantA(status),
        branchId: (state) => branchOfTenantA(state),
        invitationToken: () => invitationFor(phonesOf.get(caller)),
        invitationId: () => invitationIdFor(phonesOf.get(caller)),
        callerClinicId: () => clinicOfCaller(userId, phonesOf.get(caller)),
        password: () => knownPassword(userId),
        enrolledMemberId: () => enrolledMemberOfTenantA(),
        overriddenClinicId: () => clinicWithOverride(),
        lockedClinicId: () => clinicWithLock(),
        supportGrantId: async () => (await openSupportGrant(userId)).grantId,
        clinicGrantId: async () => (await openSupportGrant(undefined, TENANT_A)).grantId,
        handoffToken: () => supportHandoffToken(),
        placeId: (kind, state) => placeOf(kind, state),
        announcementId: () => announcementOf(),
        chart: (state) => chartOf(TENANT_A, state),
        field: (state) => fieldOf(TENANT_A, state),
        room: (state) => roomOf(TENANT_A, state),
        appointmentType: (state) => appointmentTypeOf(TENANT_A, state),
        clearTypes: () => clearTypesOf(TENANT_A),
        doctorSchedule: () => doctorScheduleOf(TENANT_A),
        doctorLeave: () => doctorLeaveOf(TENANT_A),
        bookingDoctor: () => bookingDoctorOf(TENANT_A),
      };
      const sample = (await SAMPLE_REQUESTS[route]?.(ctx)) ?? {};
      const headers =
        userId === undefined
          ? {}
          : headersFor(
              principalFor(caller as Role, {
                userId,
                sessionId: await newSession(userId),
                ...(sample.mfa ? { mfa: sample.mfa } : {}),
              }),
            );
      const res = await app.app.inject({
        method: method as 'GET',
        url: sample.url ?? url,
        headers: {
          ...headers,
          ...(sample.contentType === undefined ? {} : { 'content-type': sample.contentType }),
        },
        ...(sample.remoteAddress === undefined ? {} : { remoteAddress: sample.remoteAddress }),
        ...(sample.body === undefined ? {} : { payload: sample.body as Record<string, unknown> }),
      });
      row[caller] = statusClass(res.statusCode);
    }
    observed[route] = row;
  }
  return observed;
}

/** Every difference between what the routes answer and what the matrix expects. */
export function diffMatrix(observed: Observed, expected: Matrix): string[] {
  const problems: string[] = [];
  for (const route of Object.keys(observed)) {
    const row: MatrixRow | undefined = expected[route];
    if (!row) {
      problems.push(`route without a row: ${route}`);
      continue;
    }
    for (const caller of CALLERS) {
      const got = observed[route]?.[caller];
      if (got !== row[caller]) {
        problems.push(`${route} as ${caller}: expected ${String(row[caller])}, got ${String(got)}`);
      }
    }
  }
  for (const route of Object.keys(expected)) {
    if (!(route in observed)) problems.push(`row without a route: ${route}`);
  }
  return problems;
}

function rowOf(route: string): MatrixRow {
  const row = EXPECTED_MATRIX[route];
  if (!row) throw new Error(`no row for ${route}`);
  return row;
}

let withTestAuth: TestApp;
let withProductionAuth: TestApp;
let observed: Observed;

/**
 * The setup calls every route as every caller (about 29 s alone at A-04-03's ~190 routes, roughly
 * three times that on a loaded CI runner): past the 90 s hook limit of `vitest.config.ts`, which
 * was set when it took about 20 s. It grows with each route.
 */
const MATRIX_SETUP_TIMEOUT_MS = 240_000;

beforeAll(async () => {
  await seedPeople();
  clinicId = (await clinicWithLink()).clinicId;
  withTestAuth = await buildTestApp({
    db: testDb(),
    authDb: testAuthDb(),
    platformDb: testPlatformDb(),
    controllers: [ProbeController, GatedProbeController],
    entitlements: TEST_ENTITLEMENTS,
    flags: TEST_FLAGS,
    auth: new HeaderAuthAdapter(),
    grants: TEST_GRANTS,
    permissions: TEST_PERMISSIONS,
    testRoutes: true,
  });
  withProductionAuth = await buildTestApp({
    db: testDb(),
    authDb: testAuthDb(),
    platformDb: testPlatformDb(),
    controllers: [ProbeController, GatedProbeController],
    entitlements: TEST_ENTITLEMENTS,
    flags: TEST_FLAGS,
    permissions: TEST_PERMISSIONS,
    testRoutes: true,
  });
  observed = await observe(withTestAuth);
}, MATRIX_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await withTestAuth.app.close();
  await withProductionAuth.app.close();
});

describe('route permission matrix', () => {
  it('every route with a request body or a path parameter has a sample request', () => {
    const needing = withTestAuth.app
      .get(ContractCheck)
      .routes()
      .filter((r) => r.contract?.request?.body !== undefined || r.contract?.request?.params)
      .map((r) => `${r.method ?? ''} ${r.paths[0] ?? ''}`)
      .filter((route) => !TEST_ONLY_ROUTES.has(route) && !route.includes('/__'));
    expect(needing).toContain('POST /auth/sign-in');
    for (const route of needing) expect(SAMPLE_REQUESTS[route], route).toBeDefined();
  });

  it('finds the routes it must cover', () => {
    expect(withTestAuth.routes).toContain('GET /health/live');
    expect(withTestAuth.routes).toContain('GET /__probe/read');
  });

  it('matches the committed matrix', () => {
    expect(diffMatrix(observed, EXPECTED_MATRIX)).toEqual([]);
  });

  it('the owner of a suspended clinic reaches the routes of its export alone (OD-274)', async () => {
    const none = { tenantId: null, branchId: null, roles: [], clinicSuspended: true };
    const { roles } = principalFor('owner');
    const answer = async (route: string, extra: Partial<Principal>) => {
      const [method, url] = route.split(' ') as [string, string];
      const res = await withTestAuth.app.inject({
        method: method as 'GET',
        url: url.replaceAll(/:[A-Za-z]+/g, randomUUID()),
        headers: headersFor(principalFor('owner', { userId: randomUUID(), ...none, ...extra })),
        ...(method === 'GET' || method === 'HEAD' ? {} : { payload: {} }),
      });
      return res.body.includes('"clinic_suspended"');
    };
    // The clinic's routes: closed to a member of a suspended one who does not own it.
    const closed: string[] = [];
    for (const route of withTestAuth.routes) if (await answer(route, {})) closed.push(route);
    expect(closed.length).toBeGreaterThan(200);
    const open: string[] = [];
    for (const route of closed) {
      const owner = { suspendedOwner: { tenantId: TENANT_A, roles } };
      if (!(await answer(route, owner))) open.push(route);
    }
    expect(open.sort()).toEqual([...OPEN_WHEN_SUSPENDED].sort());
  });

  it('production auth: every protected route answers 401 to every caller', async () => {
    expect(withProductionAuth.app.get(AUTH_PORT)).toBeInstanceOf(BetterAuthAdapter);
    const production = await observe(withProductionAuth);
    for (const [route, row] of Object.entries(EXPECTED_MATRIX)) {
      for (const caller of CALLERS) {
        const want = row.anonymous === 401 ? 401 : row[caller];
        expect(`${route} as ${caller}: ${String(production[route]?.[caller])}`).toBe(
          `${route} as ${caller}: ${String(want)}`,
        );
      }
    }
  });

  it('test-only routes are covered here and absent from an app built without them', async () => {
    for (const route of TEST_ONLY_ROUTES) expect(withTestAuth.routes).toContain(route);
    const production = await buildTestApp({ db: testDb() });
    try {
      for (const route of TEST_ONLY_ROUTES) expect(production.routes).not.toContain(route);
    } finally {
      await production.app.close();
    }
  });

  it('500 is expected only on test-only routes', () => {
    for (const [route, row] of Object.entries(EXPECTED_MATRIX)) {
      if (TEST_ONLY_ROUTES.has(route)) continue;
      expect(Object.values(row), route).not.toContain(500);
    }
  });

  it('red: a route without a row fails', () => {
    const rest: Matrix = Object.fromEntries(
      Object.entries(EXPECTED_MATRIX).filter(([route]) => route !== 'GET /__probe/read'),
    );
    expect(diffMatrix(observed, rest)).toEqual(['route without a row: GET /__probe/read']);
  });

  it('red: a row without a route fails', () => {
    const extra: Matrix = {
      ...EXPECTED_MATRIX,
      'GET /__probe/gone': rowOf('GET /health/live'),
    };
    expect(diffMatrix(observed, extra)).toEqual(['row without a route: GET /__probe/gone']);
  });

  it('red: a changed expected status fails', () => {
    const read = rowOf('GET /__probe/read');
    const changed: Matrix = {
      ...EXPECTED_MATRIX,
      'GET /__probe/read': { ...read, assistant: 200 },
    };
    expect(diffMatrix(observed, changed)).toEqual([
      'GET /__probe/read as assistant: expected 200, got 403',
    ]);
  });
});
