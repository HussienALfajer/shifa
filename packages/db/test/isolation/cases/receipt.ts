// Isolation cases of the A-06-06 receipt tables: `receipt`, `receipt_line`, `receipt_invoice`,
// `payment_allocation` and `receipt_print` (append-only: the runner expects UPDATE and DELETE
// refused by privileges) and `receipt_counter` (the yearly number, raised in place, never
// deleted). The same ids in both clinics: unique within a clinic only. Each child table's case
// writes its parents in prepare(): the invoice of the invoice cases with a line, an open cash
// session, and the receipt.
import { asc, eq, inArray } from 'drizzle-orm';
import {
  cashSession,
  invoiceLine,
  paymentAllocation,
  receipt,
  receiptCounter,
  receiptInvoice,
  receiptLine,
  receiptPrint,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { INVOICE, prepareInvoice, SERVICE } from './invoice.ts';
import { parentsOf } from './parents.ts';
import { chartId } from './patients.ts';

const ACTOR = fixtureId('isolation receipt author');
export const SESSION = fixtureId('isolation receipt session');
export const LINE = fixtureId('isolation receipt invoice line');
export const RECEIPT = fixtureId('isolation receipt');
const COMMAND = fixtureId('isolation receipt command');

/** The invoice with a line and an open session in each clinic. */
async function prepareParents(ctx: PrepareContext): Promise<void> {
  await prepareInvoice(ctx);
  for (const tenantId of ctx.tenants) {
    const { branch, membership } = parentsOf(tenantId);
    await ctx.inTenant(tenantId, async (tx) => {
      await tx.insert(invoiceLine).values({
        tenantId,
        id: LINE,
        invoiceId: INVOICE,
        position: 0,
        serviceId: SERVICE,
        name: 'كشف تجريبي',
        source: 'price_list',
        priceSource: 'clinic',
        unitCurrency: 'SYP',
        unitPriceMinor: 150000n,
        quantity: 1,
        grossMinor: 150000n,
        totalMinor: 150000n,
        doctorMemberId: membership,
      });
      await tx.insert(cashSession).values({
        tenantId,
        id: SESSION,
        branchId: branch,
        memberId: membership,
        branchDay: '2026-12-14',
        openedAt: new Date('2026-12-14T06:00:00Z'),
        openedBy: ACTOR,
      });
    });
  }
}

const receiptRow = (tenantId: string) => ({
  tenantId,
  id: RECEIPT,
  branchId: parentsOf(tenantId).branch,
  sessionId: SESSION,
  patientId: chartId(0),
  cashierMemberId: parentsOf(tenantId).membership,
  kind: 'payment' as const,
  numberYear: 2026,
  number: 1,
  currency: 'SYP' as const,
  baseCurrency: 'USD' as const,
  commandId: COMMAND,
  createdBy: ACTOR,
});

/** The receipt and its parents in each clinic (the receipt guard tests reuse it). */
export async function prepareReceipt(ctx: PrepareContext): Promise<void> {
  await prepareParents(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(receipt).values(receiptRow(tenantId)));
  }
}

export const receiptCase = defineIsolationCase({
  table: 'receipt',
  prepare: prepareParents,
  seed: async (tx, tenantId) => {
    await tx.insert(receipt).values(receiptRow(tenantId));
  },
  paths: {
    'a receipt by id': (tx) => tx.select().from(receipt).where(eq(receipt.id, RECEIPT)),
    'a replayed command’s receipt': (tx) =>
      tx.select().from(receipt).where(eq(receipt.commandId, COMMAND)),
    'a session’s receipts (count, rounding total)': (tx) =>
      tx.select().from(receipt).where(eq(receipt.sessionId, SESSION)),
    'a chart’s receipts, oldest first': (tx) =>
      tx
        .select()
        .from(receipt)
        .where(eq(receipt.patientId, chartId(0)))
        .orderBy(asc(receipt.createdAt)),
  },
});

export const receiptLineCase = defineIsolationCase({
  table: 'receipt_line',
  prepare: prepareReceipt,
  seed: async (tx, tenantId) => {
    await tx.insert(receiptLine).values({
      tenantId,
      receiptId: RECEIPT,
      position: 0,
      direction: 'in',
      currency: 'SYP',
      amountMinor: 150000n,
      rate: '130',
      rateKind: 'receive',
      invoiceEquivalentMinor: 150000n,
      baseEquivalentMinor: 1154n,
    });
  },
  paths: {
    'a receipt’s lines in order': (tx) =>
      tx
        .select()
        .from(receiptLine)
        .where(inArray(receiptLine.receiptId, [RECEIPT]))
        .orderBy(asc(receiptLine.position)),
  },
});

export const receiptInvoiceCase = defineIsolationCase({
  table: 'receipt_invoice',
  prepare: prepareReceipt,
  seed: async (tx, tenantId) => {
    await tx.insert(receiptInvoice).values({
      tenantId,
      receiptId: RECEIPT,
      invoiceId: INVOICE,
      position: 0,
      appliedMinor: 150000n,
    });
  },
  paths: {
    'a receipt’s invoices': (tx) =>
      tx
        .select()
        .from(receiptInvoice)
        .where(inArray(receiptInvoice.receiptId, [RECEIPT])),
    'an invoice’s payments': (tx) =>
      tx
        .select()
        .from(receiptInvoice)
        .where(inArray(receiptInvoice.invoiceId, [INVOICE])),
  },
});

export const paymentAllocationCase = defineIsolationCase({
  table: 'payment_allocation',
  prepare: prepareReceipt,
  seed: async (tx, tenantId) => {
    await tx.insert(paymentAllocation).values({
      tenantId,
      receiptId: RECEIPT,
      invoiceId: INVOICE,
      invoiceLineId: LINE,
      amountMinor: 150000n,
    });
  },
  paths: {
    'a receipt’s allocation': (tx) =>
      tx
        .select()
        .from(paymentAllocation)
        .where(inArray(paymentAllocation.receiptId, [RECEIPT])),
    'what the invoices’ lines were paid before': (tx) =>
      tx
        .select()
        .from(paymentAllocation)
        .where(inArray(paymentAllocation.invoiceId, [INVOICE])),
  },
});

export const receiptPrintCase = defineIsolationCase({
  table: 'receipt_print',
  prepare: prepareReceipt,
  seed: async (tx, tenantId) => {
    await tx.insert(receiptPrint).values({
      tenantId,
      receiptId: RECEIPT,
      width: '80',
      printedBy: ACTOR,
      printedAt: new Date('2026-12-14T07:00:00Z'),
    });
  },
  paths: {
    'a receipt’s earlier prints': (tx) =>
      tx
        .select()
        .from(receiptPrint)
        .where(eq(receiptPrint.receiptId, RECEIPT))
        .orderBy(asc(receiptPrint.printedAt)),
  },
});

export const receiptCounterCase = defineIsolationCase({
  table: 'receipt_counter',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(receiptCounter).values({ tenantId, year: 2026, lastNumber: 4 });
  },
  paths: {
    'the clinic’s counter of a year': (tx) =>
      tx.select().from(receiptCounter).where(eq(receiptCounter.year, 2026)),
  },
});
