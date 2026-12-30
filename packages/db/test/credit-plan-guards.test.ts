// A-06-07 (spec A-06 criteria 13, 18–20, 29, 43, 44): what the database keeps about credit,
// refunds, plans and commission rules, whoever writes.
// * patient_credit_entry and commission_rule are append-only (no UPDATE or DELETE privilege, a
//   trigger for every role); a chart's credit never falls below zero; gains add and spends take.
// * installment rows are retired once and never deleted; a plan is never deleted.
// * A refund receipt carries its reason and alone may have no session; a credit tender line is a
//   non-cash base line with no rate row, override or reference; a refund's allocation is negative.
// * invoice_guard: a draft holds a deposit and stays a draft; at issue a deposit above the total
//   falls to it (OD-206); what an invoice paid falls only by a refund receipt of the same amount in
//   the same transaction, the state moving back with it; an invoice with payments is never voided;
//   a locked currency never changes.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  commissionRule,
  installment,
  installmentPlan,
  invoice,
  patientCreditEntry,
  paymentAllocation,
  receipt,
  receiptInvoice,
  receiptLine,
} from '../src/schema/index.ts';
import { createTestTenants, fixtureId, ownerDb, rawAppDb, testDb } from '../test-harness/index.ts';
import { creditRow, PLAN } from './isolation/cases/credit-plans.ts';
import { INVOICE } from './isolation/cases/invoice.ts';
import { parentsOf } from './isolation/cases/parents.ts';
import { chartId } from './isolation/cases/patients.ts';
import { LINE, prepareReceipt, RECEIPT, SESSION } from './isolation/cases/receipt.ts';
import type { PrepareContext } from './isolation/define.ts';

const TENANT = fixtureId('credit guard tenant');
const OTHER = fixtureId('credit guard other tenant');
const ACTOR = fixtureId('credit guard actor');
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

const ctx: PrepareContext = {
  tenants: [TENANT, OTHER],
  inTenant: (tenantId, fn) => db().withTenant({ tenantId, userId: ACTOR }, fn),
};

type Tx = Parameters<Parameters<ReturnType<typeof db>['withTenant']>[1]>[0];
const inClinic = <T>(fn: (tx: Tx) => Promise<T>) => db().withTenant<T>(scope, fn);

const asOwner = (work: (tx: Tx) => Promise<unknown>) =>
  ownerDb().transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${TENANT}, true)`);
    await work(tx as unknown as Tx);
  });

const credit = (set: Partial<typeof patientCreditEntry.$inferInsert>) =>
  inClinic((tx) => tx.insert(patientCreditEntry).values({ ...creditRow(TENANT), ...set }));

/** A receipt of `kind` in the clinic (its own command id and number). */
function receiptOf(n: number, set: Partial<typeof receipt.$inferInsert> = {}) {
  return {
    tenantId: TENANT,
    branchId: parentsOf(TENANT).branch,
    sessionId: SESSION,
    patientId: chartId(0),
    cashierMemberId: parentsOf(TENANT).membership,
    kind: 'payment' as const,
    numberYear: 2026,
    number: 100 + n,
    currency: 'SYP' as const,
    baseCurrency: 'USD' as const,
    commandId: fixtureId(`credit guard command ${String(n)}`),
    createdBy: ACTOR,
    ...set,
    id: set.id ?? fixtureId(`credit guard receipt ${String(n)}`),
  };
}

const readInvoice = async () => {
  const [row] = await inClinic((tx) => tx.select().from(invoice).where(eq(invoice.id, INVOICE)));
  return row;
};

const setInvoice = (values: Partial<typeof invoice.$inferInsert>) =>
  inClinic((tx) => tx.update(invoice).set(values).where(eq(invoice.id, INVOICE)));

const issue = {
  numberYear: 2026,
  number: 51,
  issuedAt: new Date('2026-12-14T06:30:00Z'),
  issuedBy: ACTOR,
};

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await prepareReceipt(ctx);
});

describe('the credit ledger', () => {
  it('is append-only for every role', async () => {
    await credit({});
    const asApp = rawAppDb();
    expect(await refusal(asApp.update(patientCreditEntry).set({ amountMinor: 1n }))).toBe('42501');
    expect(await refusal(asApp.delete(patientCreditEntry))).toBe('42501');
    expect(
      await refusal(asOwner((tx) => tx.update(patientCreditEntry).set({ amountMinor: 1n }))),
    ).toBe('42501');
    expect(await refusal(asOwner((tx) => tx.delete(patientCreditEntry)))).toBe('42501');
  });

  it('adds gains, takes spends, never zero', async () => {
    expect(await refusal(credit({ amountMinor: -1500n }))).toBe('23514');
    expect(await refusal(credit({ amountMinor: 0n }))).toBe('23514');
    expect(await refusal(credit({ source: 'applied', amountMinor: 100n }))).toBe('23514');
    expect(await refusal(credit({ source: 'merged_in' }))).toBe('23514');
    expect(await refusal(credit({ sourceMinor: null }))).toBe('23514');
  });

  it('never takes a chart below zero', async () => {
    await credit({});
    expect(await refusal(credit({ source: 'applied', amountMinor: -1501n }))).toBe('23514');
    expect(await refusal(credit({ source: 'applied', amountMinor: -1000n }))).toBe(undefined);
    expect(await refusal(credit({ source: 'refunded', amountMinor: -501n }))).toBe('23514');
    expect(await refusal(credit({ source: 'refunded', amountMinor: -500n }))).toBe(undefined);
    const rows = await inClinic((tx) =>
      tx
        .select({ total: sql<string>`sum(${patientCreditEntry.amountMinor})` })
        .from(patientCreditEntry),
    );
    expect(rows[0]?.total).toBe('0');
  });
});

describe('installment plans', () => {
  beforeEach(async () => {
    await inClinic(async (tx) => {
      await tx.insert(installmentPlan).values({
        tenantId: TENANT,
        id: PLAN,
        invoiceId: INVOICE,
        downPaymentMinor: 50000n,
        paidBeforeMinor: 0n,
        createdBy: ACTOR,
        updatedBy: ACTOR,
      });
      await tx.insert(installment).values({
        tenantId: TENANT,
        planId: PLAN,
        position: 0,
        dueDate: '2027-01-14',
        amountMinor: 100000n,
      });
    });
  });

  it('retires an installment once and never deletes one', async () => {
    const asApp = rawAppDb();
    expect(await refusal(asApp.delete(installment))).toBe('42501');
    expect(await refusal(asOwner((tx) => tx.delete(installment)))).toBe('42501');
    expect(await refusal(inClinic((tx) => tx.update(installment).set({ amountMinor: 1n })))).toBe(
      '42501',
    );
    expect(
      await refusal(asOwner((tx) => tx.update(installment).set({ dueDate: '2027-02-14' }))),
    ).toBe('42501');
    const at = new Date('2026-12-14T08:00:00Z');
    expect(await refusal(inClinic((tx) => tx.update(installment).set({ retiredAt: at })))).toBe(
      undefined,
    );
    expect(
      await refusal(
        inClinic((tx) => tx.update(installment).set({ retiredAt: new Date('2026-12-15') })),
      ),
    ).toBe('42501');
  });

  it('never deletes a plan nor moves its invoice', async () => {
    expect(await refusal(rawAppDb().delete(installmentPlan))).toBe('42501');
    expect(
      await refusal(
        inClinic((tx) => tx.update(installmentPlan).set({ invoiceId: installmentPlan.id })),
      ),
    ).toBe('42501');
    expect(await refusal(inClinic((tx) => tx.update(installmentPlan).set({ version: 2 })))).toBe(
      undefined,
    );
  });
});

describe('commission rules', () => {
  const rule = (set: Partial<typeof commissionRule.$inferInsert>) =>
    inClinic((tx) =>
      tx.insert(commissionRule).values({
        tenantId: TENANT,
        memberId: parentsOf(TENANT).membership,
        pct: '30',
        effectiveFrom: '2026-12-01',
        labMode: 'off',
        createdBy: ACTOR,
        ...set,
      }),
    );

  it('keeps a percentage in 0–100, a lab percentage only with `percent`, one rule a date', async () => {
    expect(await refusal(rule({ pct: '100.5' }))).toBe('23514');
    expect(await refusal(rule({ labMode: 'percent' }))).toBe('23514');
    expect(await refusal(rule({ labMode: 'full', labPct: '50' }))).toBe('23514');
    expect(await refusal(rule({ labMode: 'percent', labPct: '101' }))).toBe('23514');
    expect(await refusal(rule({ labMode: 'percent', labPct: '50' }))).toBe(undefined);
    expect(await refusal(rule({ pct: '25' }))).toBe('23505');
  });

  it('is append-only for every role', async () => {
    await rule({});
    expect(await refusal(rawAppDb().update(commissionRule).set({ pct: '1' }))).toBe('42501');
    expect(await refusal(rawAppDb().delete(commissionRule))).toBe('42501');
    expect(await refusal(asOwner((tx) => tx.update(commissionRule).set({ pct: '1' })))).toBe(
      '42501',
    );
    expect(await refusal(asOwner((tx) => tx.delete(commissionRule)))).toBe('42501');
  });
});

describe('refund receipts and credit lines', () => {
  const add = (set: Partial<typeof receipt.$inferInsert>, n: number) =>
    inClinic((tx) => tx.insert(receipt).values(receiptOf(n, set)));

  it('a refund carries its reason; only a refund names a receipt, a note or no session', async () => {
    expect(await refusal(add({ kind: 'refund' }, 1))).toBe('23514');
    expect(await refusal(add({ reasonCode: 'other' }, 2))).toBe('23514');
    expect(await refusal(add({ note: 'ملاحظة' }, 3))).toBe('23514');
    expect(await refusal(add({ sessionId: null }, 4))).toBe('23514');
    expect(await refusal(add({ refundsReceiptId: RECEIPT }, 5))).toBe('23514');
    expect(
      await refusal(
        add(
          {
            kind: 'refund',
            reasonCode: 'patient_request',
            sessionId: null,
            refundsReceiptId: RECEIPT,
            note: 'ملاحظة',
            toCreditMinor: 1000n,
          },
          6,
        ),
      ),
    ).toBe(undefined);
  });

  it('a credit line is a non-cash tender with no reference, rate row or override', async () => {
    const line = (set: Partial<typeof receiptLine.$inferInsert>, position: number) =>
      inClinic((tx) =>
        tx.insert(receiptLine).values({
          tenantId: TENANT,
          receiptId: RECEIPT,
          position,
          direction: 'in',
          currency: 'USD',
          amountMinor: 400n,
          rate: '1',
          rateKind: 'receive',
          invoiceEquivalentMinor: 52000n,
          baseEquivalentMinor: 400n,
          credit: true,
          nonCash: true,
          ...set,
        }),
      );
    expect(await refusal(line({ nonCash: false }, 1))).toBe('23514');
    expect(await refusal(line({ reference: 'ح-1' }, 2))).toBe('23514');
    expect(
      await refusal(line({ direction: 'out', rateKind: 'give', how: 'nearest_unit' }, 3)),
    ).toBe('23514');
    expect(await refusal(line({}, 4))).toBe(undefined);
  });

  // The refund's own side is in receipt-guards.test.ts (A-12-02).
  it('an allocation is never zero, and negative only on a refund', async () => {
    const allocate = (amountMinor: bigint) =>
      inClinic((tx) =>
        tx.insert(paymentAllocation).values({
          tenantId: TENANT,
          receiptId: RECEIPT,
          invoiceId: INVOICE,
          invoiceLineId: LINE,
          amountMinor,
        }),
      );
    expect(await refusal(allocate(0n))).toBe('23514');
    expect(await refusal(allocate(-50000n))).toBe('23514');
  });
});

describe('invoice_guard with deposits and refunds', () => {
  it('a draft holds a deposit above its total and stays a draft; at issue it falls to the total', async () => {
    expect(await refusal(setInvoice({ paidMinor: 200000n, currencyLock: 'deposit' }))).toBe(
      undefined,
    );
    expect(await refusal(setInvoice({ currency: 'USD' }))).toBe('42501');
    expect(await refusal(setInvoice({ state: 'partly_paid' }))).toBe('42501');
    expect(await refusal(setInvoice({ ...issue, state: 'paid' }))).toBe('42501');
    expect(await refusal(setInvoice({ ...issue, state: 'paid', paidMinor: 150000n }))).toBe(
      undefined,
    );
    expect(await readInvoice()).toMatchObject({ state: 'paid', paidMinor: 150000n });
  });

  it('a draft’s deposit below the total is partly paid at issue', async () => {
    await setInvoice({ paidMinor: 50000n, currencyLock: 'deposit' });
    expect(await refusal(setInvoice({ ...issue, state: 'issued' }))).toBe('42501');
    expect(await refusal(setInvoice({ ...issue, state: 'partly_paid' }))).toBe(undefined);
  });

  it('what was paid falls only by a refund of the same amount in the same transaction', async () => {
    await setInvoice({ ...issue, state: 'issued' });
    await setInvoice({ paidMinor: 150000n, state: 'paid', currencyLock: 'payment' });
    expect(await refusal(setInvoice({ paidMinor: 100000n, state: 'partly_paid' }))).toBe('42501');
    // A refund receipt written in an earlier transaction does not open the guard.
    const early = receiptOf(7, { kind: 'refund', reasonCode: 'wrong_charge' });
    await inClinic(async (tx) => {
      await tx.insert(receipt).values(early);
      await tx.insert(receiptInvoice).values({
        tenantId: TENANT,
        receiptId: early.id,
        invoiceId: INVOICE,
        position: 0,
        appliedMinor: 50000n,
      });
    });
    expect(await refusal(setInvoice({ paidMinor: 100000n, state: 'partly_paid' }))).toBe('42501');
    const refund = receiptOf(8, { kind: 'refund', reasonCode: 'wrong_charge' });
    const refunded = (applied: bigint, paid: bigint, state: 'partly_paid' | 'issued' | 'paid') =>
      inClinic(async (tx) => {
        await tx.insert(receipt).values({
          ...refund,
          id: fixtureId(`r ${String(applied)}`),
          commandId: fixtureId(`c ${String(applied)} ${state}`),
          number: Number(applied % 1000n) + 200,
        });
        await tx.insert(receiptInvoice).values({
          tenantId: TENANT,
          receiptId: fixtureId(`r ${String(applied)}`),
          invoiceId: INVOICE,
          position: 0,
          appliedMinor: applied,
        });
        await tx.update(invoice).set({ paidMinor: paid, state }).where(eq(invoice.id, INVOICE));
      });
    expect(await refusal(refunded(40000n, 100000n, 'partly_paid'))).toBe('42501');
    expect(await refusal(refunded(50000n, 100000n, 'paid'))).toBe('42501');
    expect(await refusal(refunded(50001n, 99999n, 'partly_paid'))).toBe(undefined);
    expect(await refusal(refunded(99999n, 0n, 'issued'))).toBe(undefined);
    expect(await readInvoice()).toMatchObject({ state: 'issued', paidMinor: 0n });
  });

  it('never voids an invoice with something paid', async () => {
    await setInvoice({ ...issue, state: 'issued' });
    await setInvoice({ paidMinor: 50000n, state: 'partly_paid', currencyLock: 'payment' });
    const voided = {
      state: 'voided' as const,
      voidedAt: new Date('2026-12-14T09:00:00Z'),
      voidedBy: ACTOR,
      voidReasonCode: 'wrong_service' as const,
    };
    expect(await refusal(setInvoice(voided))).toBe('42501');
  });

  it('never voids a draft holding a deposit', async () => {
    await setInvoice({ paidMinor: 50000n, currencyLock: 'deposit' });
    expect(
      await refusal(
        setInvoice({
          state: 'voided',
          voidedAt: new Date('2026-12-14T09:00:00Z'),
          voidedBy: ACTOR,
          voidReasonCode: 'duplicate',
        }),
      ),
    ).toBe('42501');
  });
});
