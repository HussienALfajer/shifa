// Slice A-06-08 (OD-208): cash an offline device took before its session was counted is written
// at sync as a late movement on the counted session, outside the frozen count. The guard lets a
// non-open session take a row only when it is marked late and the transaction said so
// (`allowLateMovement`, reset by every wrapper); a late row on an open session is refused, as is
// an unmarked row on a closed one.
import { and, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { allowLateMovement } from '../src/index.ts';
import { cashMovement, cashSession, cashSessionCurrency } from '../src/schema/index.ts';
import {
  createTestTenants,
  fixtureId,
  insertBranch,
  insertMembership,
  syntheticPhones,
  testDb,
} from '../test-harness/index.ts';

const TENANT = fixtureId('cash late tenant');
const ACTOR = fixtureId('cash late actor');
const BRANCH = fixtureId('cash late branch');
const MEMBER = fixtureId('cash late member');
const CLOSED = fixtureId('cash late closed session');
const OPEN = fixtureId('cash late open session');
const [PHONE = ''] = syntheticPhones(7743, 1);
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

const sale = (sessionId: string, late: boolean) => ({
  tenantId: TENANT,
  sessionId,
  kind: 'sale' as const,
  currency: 'SYP' as const,
  amountMinor: 150000n,
  late,
  createdBy: ACTOR,
});

beforeEach(async () => {
  await createTestTenants(TENANT);
  await db().withTenant(scope, async (tx) => {
    await insertBranch(tx, { id: BRANCH, tenantId: TENANT });
    await insertMembership(tx, { id: MEMBER, tenantId: TENANT, phone: PHONE });
    const open = async (id: string, day: string) => {
      await tx.insert(cashSession).values({
        tenantId: TENANT,
        id,
        branchId: BRANCH,
        memberId: MEMBER,
        branchDay: day,
        openedAt: new Date(`${day}T06:00:00Z`),
        openedBy: ACTOR,
      });
      await tx
        .insert(cashSessionCurrency)
        .values({ tenantId: TENANT, sessionId: id, currency: 'SYP', floatMinor: 500000n });
    };
    // Yesterday's session, counted exactly and closed; then today's, open.
    await open(CLOSED, '2026-12-13');
    await tx
      .update(cashSessionCurrency)
      .set({
        countedMinor: 500000n,
        expectedMinor: 500000n,
        differenceMinor: 0n,
        overThreshold: false,
        thresholdMinor: 2000n,
      })
      .where(
        and(eq(cashSessionCurrency.tenantId, TENANT), eq(cashSessionCurrency.sessionId, CLOSED)),
      );
    const at = new Date('2026-12-13T15:00:00Z');
    await tx
      .update(cashSession)
      .set({
        state: 'closed',
        countedAt: at,
        countedBy: ACTOR,
        countCommandId: fixtureId('cash late count'),
        closedAt: at,
      })
      .where(and(eq(cashSession.tenantId, TENANT), eq(cashSession.id, CLOSED)));
    await open(OPEN, '2026-12-14');
  });
});

const movementsOf = (sessionId: string) =>
  db().withTenant(scope, (tx) =>
    tx.select().from(cashMovement).where(eq(cashMovement.sessionId, sessionId)),
  );

describe('a late movement', () => {
  it('lands on a closed session when marked late in a transaction that allowed it', async () => {
    await db().withTenant(scope, async (tx) => {
      await tx.execute(allowLateMovement);
      await tx.insert(cashMovement).values(sale(CLOSED, true));
    });
    const rows = await movementsOf(CLOSED);
    expect(rows.map((r) => [r.late, r.amountMinor])).toEqual([[true, 150000n]]);
  });

  it('is refused without the allowance, and the allowance ends with its transaction', async () => {
    const without = db().withTenant(scope, (tx) =>
      tx.insert(cashMovement).values(sale(CLOSED, true)),
    );
    expect(await refusal(without)).toBe('42501');
    await db().withTenant(scope, (tx) => tx.execute(allowLateMovement));
    const after = db().withTenant(scope, (tx) =>
      tx.insert(cashMovement).values(sale(CLOSED, true)),
    );
    expect(await refusal(after)).toBe('42501');
    expect(await movementsOf(CLOSED)).toEqual([]);
  });

  it('is refused unmarked on a closed session, and marked on an open one', async () => {
    const unmarked = db().withTenant(scope, async (tx) => {
      await tx.execute(allowLateMovement);
      await tx.insert(cashMovement).values(sale(CLOSED, false));
    });
    expect(await refusal(unmarked)).toBe('42501');
    const onOpen = db().withTenant(scope, async (tx) => {
      await tx.execute(allowLateMovement);
      await tx.insert(cashMovement).values(sale(OPEN, true));
    });
    expect(await refusal(onOpen)).toBeDefined();
    expect(await movementsOf(OPEN)).toEqual([]);
  });
});
