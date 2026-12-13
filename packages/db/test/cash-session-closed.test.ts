// A-06-05 review (blocking 1): a closed cash session's figures never change, whoever writes.
// * Its frozen count cannot be cleared and written again (the session row itself is untouched,
//   so only the currency guard can see it).
// * It takes no new movement (its Z report sums stay equal to the frozen expected balance).
import { and, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { cashSession, cashSessionCurrency } from '../src/schema/index.ts';
import {
  createTestTenants,
  fixtureId,
  insertBranch,
  insertMembership,
  insertSaleMovement,
  syntheticPhones,
  testDb,
} from '../test-harness/index.ts';

const TENANT = fixtureId('cash closed tenant');
const ACTOR = fixtureId('cash closed actor');
const BRANCH = fixtureId('cash closed branch');
const MEMBER = fixtureId('cash closed member');
const SESSION = fixtureId('cash closed session');
const [PHONE = ''] = syntheticPhones(7741, 1);
const scope = { tenantId: TENANT, userId: ACTOR };
const db = () => testDb();

async function refusal(work: Promise<unknown>): Promise<string | undefined> {
  try {
    await work;
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    return e.cause?.code ?? e.code;
  }
  return undefined;
}

const currencyOf = (set: Partial<typeof cashSessionCurrency.$inferInsert>) =>
  db().withTenant(scope, (tx) =>
    tx
      .update(cashSessionCurrency)
      .set(set)
      .where(
        and(eq(cashSessionCurrency.tenantId, TENANT), eq(cashSessionCurrency.sessionId, SESSION)),
      ),
  );

beforeEach(async () => {
  await createTestTenants(TENANT);
  await db().withTenant(scope, async (tx) => {
    await insertBranch(tx, { id: BRANCH, tenantId: TENANT });
    await insertMembership(tx, { id: MEMBER, tenantId: TENANT, phone: PHONE });
    await tx.insert(cashSession).values({
      tenantId: TENANT,
      id: SESSION,
      branchId: BRANCH,
      memberId: MEMBER,
      branchDay: '2026-12-14',
      openedAt: new Date('2026-12-14T06:00:00Z'),
      openedBy: ACTOR,
    });
    await tx.insert(cashSessionCurrency).values({
      tenantId: TENANT,
      sessionId: SESSION,
      currency: 'SYP',
      floatMinor: 500000n,
      countedMinor: 500000n,
      expectedMinor: 500000n,
      differenceMinor: 0n,
      overThreshold: false,
      thresholdMinor: 2000n,
    });
    const at = new Date('2026-12-14T15:00:00Z');
    await tx
      .update(cashSession)
      .set({
        state: 'closed',
        countedAt: at,
        countedBy: ACTOR,
        countCommandId: fixtureId('cash closed count'),
        closedAt: at,
      })
      .where(and(eq(cashSession.tenantId, TENANT), eq(cashSession.id, SESSION)));
  });
});

describe('a closed cash session', () => {
  it('keeps its frozen count: clearing it is refused', async () => {
    const cleared = currencyOf({
      countedMinor: null,
      countedNotes: null,
      expectedMinor: null,
      differenceMinor: null,
      overThreshold: null,
      thresholdMinor: null,
    });
    expect(await refusal(cleared)).toBe('42501');
    const [row] = await db().withTenant(scope, (tx) => tx.select().from(cashSessionCurrency));
    expect(row).toMatchObject({ countedMinor: 500000n, expectedMinor: 500000n });
  });

  it('takes no new movement', async () => {
    const sale = insertSaleMovement({
      tenantId: TENANT,
      sessionId: SESSION,
      kind: 'sale',
      currency: 'SYP',
      amountMinor: 1000n,
      createdBy: ACTOR,
    });
    expect(await refusal(sale)).toBe('42501');
  });
});
