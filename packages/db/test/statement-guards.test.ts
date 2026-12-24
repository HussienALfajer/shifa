// A-12-03 (spec A-12 criteria 17–20): what the database keeps about an approved statement, whoever
// writes.
// * doctor_statement, doctor_statement_line and doctor_payout are append-only: shifa_app holds no
//   UPDATE or DELETE, and a trigger refuses both for every role.
// * One statement a doctor and month; its total is the sum of its parts; a line without a rule has
//   no share.
// * A payment is reversed once, by its exact opposite, and a reversal is not reversed.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { doctorPayout, doctorStatement, doctorStatementLine } from '../src/schema/index.ts';
import { createTestTenants, fixtureId, ownerDb, rawAppDb, testDb } from '../test-harness/index.ts';
import {
  payoutRow,
  prepareStatement,
  statementLineRow,
  statementRow,
} from './isolation/cases/statements.ts';

const TENANT = fixtureId('statement guard tenant');
const OTHER = fixtureId('statement guard other tenant');
const ACTOR = fixtureId('statement guard actor');
const PAID = fixtureId('statement guard payout');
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

const inClinic = <T>(fn: Parameters<ReturnType<typeof db>['withTenant']>[1]) =>
  db().withTenant({ tenantId: TENANT, userId: ACTOR }, fn) as Promise<T>;

/** The owner inside the clinic (its rows visible under FORCE RLS). */
const asOwner = (
  work: (
    tx: Parameters<Parameters<ReturnType<typeof ownerDb>['transaction']>[0]>[0],
  ) => Promise<unknown>,
) =>
  ownerDb().transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${TENANT}, true)`);
    await work(tx);
  });

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await prepareStatement({
    tenants: [TENANT, OTHER],
    inTenant: (tenantId, fn) => db().withTenant({ tenantId, userId: ACTOR }, fn),
  });
  await inClinic(async (tx) => {
    await tx.insert(doctorStatementLine).values(statementLineRow(TENANT));
    await tx.insert(doctorPayout).values({ ...payoutRow(TENANT), id: PAID });
  });
});

describe('an approved statement is frozen', () => {
  it.each([
    ['doctor_statement', doctorStatement, { totalMinor: 1n }],
    ['doctor_statement_line', doctorStatementLine, { shareMinor: 1n }],
    ['doctor_payout', doctorPayout, { amountMinor: 1n }],
  ] as const)('%s refuses UPDATE and DELETE by privileges and by trigger', async (_, t, set) => {
    expect(
      await refusal(
        rawAppDb()
          .update(t)
          .set(set as never),
      ),
    ).toBe('42501');
    expect(await refusal(rawAppDb().delete(t))).toBe('42501');
    expect(await refusal(asOwner((tx) => tx.update(t).set(set as never)))).toBe('42501');
    expect(await refusal(asOwner((tx) => tx.delete(t)))).toBe('42501');
    expect(await inClinic<unknown[]>((tx) => tx.select().from(t))).toHaveLength(1);
  });

  it('is one a doctor and month, and adds up', async () => {
    const another = (set: Partial<typeof doctorStatement.$inferInsert>) =>
      inClinic((tx) =>
        tx.insert(doctorStatement).values({
          ...statementRow(TENANT),
          id: fixtureId(`statement guard ${set.month ?? ''}`),
          commandId: fixtureId(`statement guard command ${set.month ?? ''}`),
          ...set,
        }),
      );
    expect(await refusal(another({}))).toBe('23505');
    expect(await refusal(another({ month: '2026-12', totalMinor: 1n }))).toBe('23514');
    expect(await refusal(another({ month: '2026-13' }))).toBe('23514');
    expect(
      await refusal(another({ month: '2026-12', carriedInMinor: 10n, totalMinor: 356n })),
    ).toBe('23514');
    expect(await refusal(another({ month: '2026-12' }))).toBe(undefined);
  });

  it('gives a line without a rule no share', async () => {
    const line = (set: object) =>
      inClinic((tx) =>
        tx.insert(doctorStatementLine).values({ ...statementLineRow(TENANT), position: 1, ...set }),
      );
    expect(await refusal(line({ shareMinor: 5n }))).toBe('23514');
    expect(await refusal(line({ kind: 'adjustment' }))).toBe('23514');
    expect(await refusal(line({}))).toBe(undefined);
  });
});

describe('a payment is reversed once, by its opposite', () => {
  const reverse = (name: string, set: Partial<typeof doctorPayout.$inferInsert> = {}) =>
    inClinic((tx) =>
      tx.insert(doctorPayout).values({
        ...payoutRow(TENANT),
        id: fixtureId(name),
        commandId: fixtureId(`${name} command`),
        amountMinor: -346n,
        baseEquivalentMinor: -346n,
        reversesId: PAID,
        ...set,
      }),
    );

  it('refuses another amount, another currency and a second time', async () => {
    expect(await refusal(reverse('statement guard part', { amountMinor: -300n }))).toBe('23514');
    expect(await refusal(reverse('statement guard currency', { currency: 'SYP' }))).toBe('23514');
    expect(await refusal(reverse('statement guard once'))).toBe(undefined);
    expect(await refusal(reverse('statement guard twice'))).toBe('23505');
    const back = fixtureId('statement guard once');
    expect(
      await refusal(
        reverse('statement guard back', {
          amountMinor: 346n,
          baseEquivalentMinor: 346n,
          reversesId: back,
        }),
      ),
    ).toBe('23514');
    const rows = await inClinic<unknown[]>((tx) =>
      tx.select().from(doctorPayout).where(eq(doctorPayout.reversesId, PAID)),
    );
    expect(rows).toHaveLength(1);
  });
});
