// A-06-06 (spec A-06 criteria 15, 16, 21, 30): what the database keeps about receipts and paid
// invoices, whoever writes.
// * receipt, receipt_line, receipt_invoice, payment_allocation and receipt_print are append-only:
//   shifa_app holds no UPDATE or DELETE, and a trigger refuses both for every role.
// * A receipt has at most one rounding amount and never a rounding with a credit; a line takes a
//   rate row or the payment's own rate, never both; change lines say how they were reached; a
//   non-cash line is an SYP tender with its reference.
// * A drawer's `change` movement belongs to a receipt that exists.
// * invoice_guard: a payment raises `paid_minor` of an issued invoice only, never past its total,
//   with the state following it (issued → partly_paid → paid); a zero-total invoice is paid at
//   issue; the currency lock is written once.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  cashMovement,
  invoice,
  paymentAllocation,
  receipt,
  receiptInvoice,
  receiptLine,
  receiptPrint,
} from '../src/schema/index.ts';
import { createTestTenants, fixtureId, ownerDb, rawAppDb, testDb } from '../test-harness/index.ts';
import { INVOICE } from './isolation/cases/invoice.ts';
import { parentsOf } from './isolation/cases/parents.ts';
import { chartId } from './isolation/cases/patients.ts';
import { LINE, prepareReceipt, RECEIPT, SESSION } from './isolation/cases/receipt.ts';
import type { PrepareContext } from './isolation/define.ts';

const TENANT = fixtureId('receipt guard tenant');
const OTHER = fixtureId('receipt guard other tenant');
const ACTOR = fixtureId('receipt guard actor');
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

const inClinic = <T>(fn: Parameters<ReturnType<typeof db>['withTenant']>[1]) =>
  db().withTenant(scope, fn) as Promise<T>;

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

const line = {
  tenantId: TENANT,
  receiptId: RECEIPT,
  direction: 'in' as const,
  currency: 'SYP' as const,
  amountMinor: 150000n,
  rate: '130',
  rateKind: 'receive' as const,
  invoiceEquivalentMinor: 150000n,
  baseEquivalentMinor: 1154n,
};

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await prepareReceipt(ctx);
  await inClinic(async (tx) => {
    await tx.insert(receiptLine).values({ ...line, position: 0 });
    await tx.insert(receiptInvoice).values({
      tenantId: TENANT,
      receiptId: RECEIPT,
      invoiceId: INVOICE,
      position: 0,
      appliedMinor: 150000n,
    });
    await tx.insert(paymentAllocation).values({
      tenantId: TENANT,
      receiptId: RECEIPT,
      invoiceId: INVOICE,
      invoiceLineId: LINE,
      amountMinor: 150000n,
    });
    await tx.insert(receiptPrint).values({
      tenantId: TENANT,
      receiptId: RECEIPT,
      width: '80',
      printedBy: ACTOR,
      printedAt: new Date('2026-12-14T07:00:00Z'),
    });
  });
});

describe('receipts are append-only', () => {
  const tables = [
    ['receipt', receipt, { offline: true }],
    ['receipt_line', receiptLine, { reference: 'x' }],
    ['receipt_invoice', receiptInvoice, { appliedMinor: 1n }],
    ['payment_allocation', paymentAllocation, { amountMinor: 1n }],
    ['receipt_print', receiptPrint, { width: '58' }],
  ] as const;

  it.each(tables)(
    '%s refuses UPDATE and DELETE by privileges and by trigger',
    async (_, table, set) => {
      const asApp = rawAppDb();
      expect(await refusal(asApp.update(table).set(set as never))).toBe('42501');
      expect(await refusal(asApp.delete(table))).toBe('42501');
      expect(await refusal(asOwner((tx) => tx.update(table).set(set as never)))).toBe('42501');
      expect(await refusal(asOwner((tx) => tx.delete(table)))).toBe('42501');
      const rows = await inClinic<unknown[]>((tx) => tx.select().from(table));
      expect(rows).toHaveLength(1);
    },
  );
});

describe('an allocation’s sign (A-12-02)', () => {
  const REFUND = fixtureId('receipt guard refund');
  const allocate = (receiptId: string, amountMinor: bigint) =>
    inClinic((tx) =>
      tx.insert(paymentAllocation).values({
        tenantId: TENANT,
        receiptId,
        invoiceId: INVOICE,
        invoiceLineId: LINE,
        amountMinor,
      }),
    );

  it('is negative on a refund and positive on anything else', async () => {
    await inClinic((tx) =>
      tx.insert(receipt).values({
        tenantId: TENANT,
        id: REFUND,
        branchId: parentsOf(TENANT).branch,
        sessionId: SESSION,
        patientId: chartId(0),
        cashierMemberId: parentsOf(TENANT).membership,
        kind: 'refund',
        reasonCode: 'patient_request',
        numberYear: 2026,
        number: 9,
        currency: 'SYP',
        baseCurrency: 'USD',
        commandId: fixtureId('receipt guard refund command'),
        createdBy: ACTOR,
      }),
    );
    expect(await refusal(allocate(RECEIPT, -100n))).toBe('23514');
    expect(await refusal(allocate(REFUND, 100n))).toBe('23514');
    expect(await refusal(allocate(RECEIPT, 100n))).toBe(undefined);
    expect(await refusal(allocate(REFUND, -100n))).toBe(undefined);
  });
});

describe('receipt checks', () => {
  const another = (set: Partial<typeof receipt.$inferInsert>) =>
    inClinic((tx) =>
      tx.insert(receipt).values({
        tenantId: TENANT,
        branchId: parentsOf(TENANT).branch,
        sessionId: SESSION,
        patientId: chartId(0),
        cashierMemberId: parentsOf(TENANT).membership,
        kind: 'payment',
        numberYear: 2026,
        number: 2,
        currency: 'SYP',
        baseCurrency: 'USD',
        commandId: fixtureId(`receipt guard command ${JSON.stringify(set, (_, v) => String(v))}`),
        createdBy: ACTOR,
        ...set,
      }),
    );

  it('keeps one signed rounding amount, never zero and never with a credit', async () => {
    expect(await refusal(another({ roundingMinor: 0n, roundingBaseMinor: 0n }))).toBe('23514');
    expect(await refusal(another({ roundingMinor: 350n }))).toBe('23514');
    expect(
      await refusal(another({ roundingMinor: 350n, roundingBaseMinor: 3n, toCreditMinor: 3n })),
    ).toBe('23514');
    expect(await refusal(another({ roundingMinor: -350n, roundingBaseMinor: -3n }))).toBe(
      undefined,
    );
  });

  it('keeps a signed exchange difference of a cash refund only, never zero', async () => {
    const back = { kind: 'refund', reasonCode: 'patient_request' } as const;
    expect(await refusal(another({ exchangeBaseMinor: 5n }))).toBe('23514');
    expect(await refusal(another({ ...back, exchangeBaseMinor: 0n }))).toBe('23514');
    expect(await refusal(another({ ...back, exchangeBaseMinor: 5n, toCreditMinor: 3n }))).toBe(
      '23514',
    );
    expect(await refusal(another({ ...back, exchangeBaseMinor: -5n }))).toBe(undefined);
  });

  it('numbers receipts once per clinic and year and takes a command id once', async () => {
    expect(await refusal(another({ number: 1 }))).toBe('23505');
    expect(
      await refusal(another({ number: 3, commandId: fixtureId('isolation receipt command') })),
    ).toBe('23505');
  });

  it('takes a rate row or an override, never both; change says how; transfers are SYP', async () => {
    const add = (set: Partial<typeof receiptLine.$inferInsert>, position: number) =>
      inClinic((tx) => tx.insert(receiptLine).values({ ...line, position, ...set }));
    expect(
      await refusal(
        add(
          {
            rateId: fixtureId('receipt guard rate'),
            overrideRate: '131',
            overrideReasonCode: 'agreed',
          },
          1,
        ),
      ),
    ).toBe('23514');
    expect(await refusal(add({ overrideRate: '131' }, 2))).toBe('23514');
    expect(await refusal(add({ direction: 'out', rateKind: 'give' }, 3))).toBe('23514');
    expect(
      await refusal(add({ direction: 'out', rateKind: 'receive', how: 'nearest_unit' }, 4)),
    ).toBe('23514');
    expect(await refusal(add({ nonCash: true, currency: 'TRY', reference: 'ح-1' }, 5))).toBe(
      '23514',
    );
    expect(await refusal(add({ nonCash: true }, 6))).toBe('23514');
    expect(await refusal(add({ reference: 'ح-1' }, 7))).toBe('23514');
    expect(await refusal(add({ amountMinor: 0n }, 8))).toBe('23514');
    expect(await refusal(add({ direction: 'out', rateKind: 'give', how: 'whole_units' }, 9))).toBe(
      undefined,
    );
    expect(await refusal(add({ nonCash: true, reference: 'حوالة 7781' }, 10))).toBe(undefined);
  });
});

describe('the drawer’s receipt movements', () => {
  const move = (set: Partial<typeof cashMovement.$inferInsert>) =>
    inClinic((tx) =>
      tx.insert(cashMovement).values({
        tenantId: TENANT,
        sessionId: SESSION,
        kind: 'change',
        currency: 'SYP',
        amountMinor: -5000n,
        createdBy: ACTOR,
        ...set,
      }),
    );

  it('takes change only negative and with a receipt that exists', async () => {
    expect(await refusal(move({}))).toBe('23514');
    expect(await refusal(move({ receiptId: RECEIPT, amountMinor: 5000n }))).toBe('23514');
    expect(await refusal(move({ receiptId: fixtureId('receipt guard missing') }))).toBe('23503');
    expect(await refusal(move({ receiptId: RECEIPT }))).toBe(undefined);
    expect(await refusal(move({ receiptId: RECEIPT, kind: 'sale', amountMinor: 100n }))).toBe(
      undefined,
    );
  });
});

describe('invoice_guard on payments', () => {
  const set = (values: Partial<typeof invoice.$inferInsert>) =>
    inClinic((tx) => tx.update(invoice).set(values).where(eq(invoice.id, INVOICE)));
  const issued = {
    state: 'issued' as const,
    numberYear: 2026,
    number: 41,
    issuedAt: new Date('2026-12-14T06:30:00Z'),
    issuedBy: ACTOR,
  };

  it('refuses a payment on a draft', async () => {
    expect(await refusal(set({ paidMinor: 50000n, state: 'partly_paid' }))).toBe('42501');
  });

  it('moves an issued invoice forward with what it has paid, never back nor past its total', async () => {
    await set(issued);
    expect(await refusal(set({ paidMinor: 50000n }))).toBe('42501');
    expect(await refusal(set({ paidMinor: 50000n, state: 'paid' }))).toBe('42501');
    expect(await refusal(set({ paidMinor: 200000n, state: 'paid' }))).toBe('42501');
    await set({ paidMinor: 50000n, state: 'partly_paid', currencyLock: 'payment' });
    expect(await refusal(set({ paidMinor: 40000n }))).toBe('42501');
    expect(await refusal(set({ paidMinor: 0n, state: 'issued' }))).toBe('42501');
    expect(await refusal(set({ currencyLock: 'deposit' }))).toBe('42501');
    expect(await refusal(set({ currencyLock: null }))).toBe('42501');
    await set({ paidMinor: 150000n, state: 'paid' });
    expect(await refusal(set({ state: 'partly_paid', paidMinor: 150000n }))).toBe('42501');
    const [row] = await inClinic<(typeof invoice.$inferSelect)[]>((tx) =>
      tx.select().from(invoice).where(eq(invoice.id, INVOICE)),
    );
    expect(row).toMatchObject({ state: 'paid', paidMinor: 150000n, currencyLock: 'payment' });
  });

  it('pays a zero-total invoice at its issue', async () => {
    await inClinic((tx) =>
      tx.update(invoice).set({ subtotalMinor: 0n, totalMinor: 0n }).where(eq(invoice.id, INVOICE)),
    );
    expect(await refusal(set({ ...issued, state: 'paid' }))).toBe(undefined);
  });
});
