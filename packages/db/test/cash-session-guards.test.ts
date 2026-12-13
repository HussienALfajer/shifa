// A-06-05 (spec A-06 criteria 22–24): what the database keeps about cash sessions, whoever writes.
// * cash_movement is append-only: shifa_app holds no UPDATE or DELETE, and a trigger refuses both
//   for every role, the table owner included.
// * One session that is not closed per member and branch (a partial unique index); a second
//   branch is allowed, and a new session once the first is closed.
// * A closed session never changes; a count is never replaced, and only a recount (from
//   awaiting_approval back to counting) clears it.
// * A session currency keeps its float, and its frozen count is written once.
import { and, eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { cashMovement, cashSession, cashSessionCurrency } from '../src/schema/index.ts';
import {
  createTestTenants,
  fixtureId,
  insertBranch,
  insertMembership,
  insertSaleMovement,
  ownerDb,
  rawAppDb,
  syntheticPhones,
  testDb,
} from '../test-harness/index.ts';

const TENANT = fixtureId('cash guard tenant');
const ACTOR = fixtureId('cash guard actor');
const BRANCH = fixtureId('cash guard branch');
const OTHER_BRANCH = fixtureId('cash guard second branch');
const MEMBER = fixtureId('cash guard member');
const SESSION = fixtureId('cash guard session');
const [PHONE = ''] = syntheticPhones(7731, 1);
const scope = { tenantId: TENANT, userId: ACTOR };
const db = () => testDb();
const code = (err: unknown) =>
  (err as { code?: string; cause?: { code?: string } }).cause?.code ??
  (err as { code?: string }).code;

async function refusal(work: Promise<unknown>): Promise<string | undefined> {
  try {
    await work;
  } catch (err) {
    return code(err);
  }
  return undefined;
}

const session = (id: string, branchId = BRANCH) => ({
  tenantId: TENANT,
  id,
  branchId,
  memberId: MEMBER,
  branchDay: '2026-12-14',
  openedAt: new Date('2026-12-14T06:00:00Z'),
  openedBy: ACTOR,
});

const counted = {
  state: 'awaiting_approval' as const,
  countedAt: new Date('2026-12-14T15:00:00Z'),
  countedBy: ACTOR,
  countCommandId: fixtureId('cash guard count'),
};

const frozen = {
  countedMinor: 480000n,
  expectedMinor: 500000n,
  differenceMinor: -20000n,
  overThreshold: true,
  thresholdMinor: 2000n,
};

const update = (set: Partial<typeof cashSession.$inferInsert>, id = SESSION) =>
  db().withTenant(scope, (tx) =>
    tx
      .update(cashSession)
      .set(set)
      .where(and(eq(cashSession.tenantId, TENANT), eq(cashSession.id, id))),
  );

const updateCurrency = (set: Partial<typeof cashSessionCurrency.$inferInsert>) =>
  db().withTenant(scope, (tx) =>
    tx.update(cashSessionCurrency).set(set).where(eq(cashSessionCurrency.sessionId, SESSION)),
  );

beforeEach(async () => {
  await createTestTenants(TENANT);
  await db().withTenant(scope, async (tx) => {
    await insertBranch(tx, { id: BRANCH, tenantId: TENANT });
    await insertBranch(tx, { id: OTHER_BRANCH, tenantId: TENANT, name: 'فرع اعزاز' });
    await insertMembership(tx, { id: MEMBER, tenantId: TENANT, phone: PHONE });
    await tx.insert(cashSession).values(session(SESSION));
    await tx
      .insert(cashSessionCurrency)
      .values({ tenantId: TENANT, sessionId: SESSION, currency: 'SYP', floatMinor: 500000n });
  });
});

describe('cash_movement is append-only', () => {
  it('refuses UPDATE and DELETE by privileges for shifa_app and by trigger for the owner', async () => {
    await insertSaleMovement({
      tenantId: TENANT,
      sessionId: SESSION,
      kind: 'sale',
      currency: 'SYP',
      amountMinor: 150000n,
      createdBy: ACTOR,
    });
    const asApp = rawAppDb();
    expect(await refusal(asApp.update(cashMovement).set({ note: 'x' }))).toBe('42501');
    expect(await refusal(asApp.delete(cashMovement))).toBe('42501');
    // The owner too, inside the clinic (its rows visible under FORCE RLS): the trigger refuses.
    const asOwner = (
      work: (
        tx: Parameters<Parameters<ReturnType<typeof ownerDb>['transaction']>[0]>[0],
      ) => Promise<unknown>,
    ) =>
      ownerDb().transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.tenant_id', ${TENANT}, true)`);
        await work(tx);
      });
    expect(await refusal(asOwner((tx) => tx.update(cashMovement).set({ note: 'x' })))).toBe(
      '42501',
    );
    expect(await refusal(asOwner((tx) => tx.delete(cashMovement)))).toBe('42501');
    const rows = await db().withTenant(scope, (tx) => tx.select().from(cashMovement));
    expect(rows).toMatchObject([{ kind: 'sale', amountMinor: 150000n, note: null }]);
  });

  it('signs each kind by its effect on the drawer', async () => {
    const insert = (kind: 'sale' | 'refund' | 'safe_deposit', amountMinor: bigint) =>
      db().withTenant(scope, (tx) =>
        tx.insert(cashMovement).values({
          tenantId: TENANT,
          sessionId: SESSION,
          kind,
          currency: 'SYP',
          amountMinor,
          createdBy: ACTOR,
        }),
      );
    expect(await refusal(insert('sale', -100n))).toBe('23514');
    expect(await refusal(insert('refund', 100n))).toBe('23514');
    expect(await refusal(insert('safe_deposit', 100n))).toBe('23514');
    expect(await refusal(insert('safe_deposit', -100n))).toBeUndefined();
  });
});

describe('one session that is not closed per member and branch', () => {
  it('refuses a second in the branch, allows another branch and a new one after the close', async () => {
    const second = fixtureId('cash guard second session');
    const insert = (id: string, branchId: string) =>
      db().withTenant(scope, (tx) => tx.insert(cashSession).values(session(id, branchId)));
    expect(await refusal(insert(second, BRANCH))).toBe('23505');
    expect(await refusal(insert(fixtureId('cash guard other branch'), OTHER_BRANCH))).toBe(
      undefined,
    );
    await update(counted);
    expect(await refusal(insert(second, BRANCH))).toBe('23505');
    await update({ state: 'closed', closedAt: new Date('2026-12-14T15:01:00Z') });
    expect(await refusal(insert(second, BRANCH))).toBeUndefined();
  });
});

describe('cash_session_guard', () => {
  it('keeps a closed session as it is', async () => {
    await update({ ...counted, state: 'closed', closedAt: new Date('2026-12-14T15:01:00Z') });
    expect(await refusal(update({ remindedAt: new Date() }))).toBe('42501');
    expect(await refusal(update({ state: 'open', closedAt: null }))).toBe('42501');
  });

  it('never replaces a count; only a recount from awaiting_approval clears it', async () => {
    await update(counted);
    expect(await refusal(update({ countedAt: new Date('2026-12-14T16:00:00Z') }))).toBe('42501');
    expect(await refusal(update({ countCommandId: fixtureId('cash guard other count') }))).toBe(
      '42501',
    );
    expect(await refusal(update({ memberId: MEMBER, branchDay: '2026-12-15' }))).toBe('42501');
    expect(
      await refusal(
        update({ state: 'counting', countedAt: null, countedBy: null, countCommandId: null }),
      ),
    ).toBeUndefined();
    expect(await refusal(update({ ...counted, state: 'awaiting_approval' }))).toBeUndefined();
    await update({ state: 'closed', closedAt: new Date('2026-12-14T15:30:00Z') });
    expect(await refusal(update({ countedAt: null }))).toBe('42501');
  });
});

describe('cash_session_currency_guard', () => {
  it('keeps the float and writes the frozen count once', async () => {
    expect(await refusal(updateCurrency({ floatMinor: 1n }))).toBe('42501');
    expect(await refusal(updateCurrency(frozen))).toBeUndefined();
    expect(
      await refusal(updateCurrency({ ...frozen, countedMinor: 500000n, differenceMinor: 0n })),
    ).toBe('42501');
    const cleared = {
      countedMinor: null,
      expectedMinor: null,
      differenceMinor: null,
      overThreshold: null,
      thresholdMinor: null,
    };
    expect(await refusal(updateCurrency(cleared))).toBeUndefined();
    expect(
      await refusal(updateCurrency({ ...frozen, countedMinor: 500000n, differenceMinor: 0n })),
    ).toBe(undefined);
  });

  it('refuses a count whose difference is not counted minus expected', async () => {
    expect(await refusal(updateCurrency({ ...frozen, differenceMinor: 0n }))).toBe('23514');
  });
});
