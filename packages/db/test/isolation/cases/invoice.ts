// Isolation cases of the A-06-04b invoice tables: `invoice` (voided, never deleted: the runner
// expects every DELETE refused by privileges), `invoice_line` (a draft's lines replaced freely),
// `invoice_counter` (the yearly number) and `billing_command` (append-only). The same ids in both
// clinics: unique within a clinic only. Each child table's case writes its parents in prepare().
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import {
  billingCommand,
  invoice,
  invoiceCounter,
  invoiceLine,
  service,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';
import { chartId, prepareCharts } from './patients.ts';

const ACTOR = fixtureId('isolation invoice author');
export const SERVICE = fixtureId('isolation invoice service');
export const INVOICE = fixtureId('isolation invoice');
const LINE = fixtureId('isolation invoice line');
const COMMAND = fixtureId('isolation billing command');

const invoiceRow = (tenantId: string) => ({
  tenantId,
  id: INVOICE,
  patientId: chartId(0),
  branchId: parentsOf(tenantId).branch,
  doctorMemberId: parentsOf(tenantId).membership,
  currency: 'SYP' as const,
  baseCurrency: 'USD' as const,
  subtotalMinor: 150000n,
  totalMinor: 150000n,
  createdBy: ACTOR,
  updatedBy: ACTOR,
});

/** Branches, members, a chart and a service in each clinic. */
async function prepareParents(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareMemberships(ctx);
  await prepareCharts(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) =>
      tx.insert(service).values({
        tenantId,
        id: SERVICE,
        name: 'كشف تجريبي',
        nameKey: 'كشف تجريبي',
        currency: 'SYP',
        priceMinor: 150000n,
        createdBy: ACTOR,
        updatedBy: ACTOR,
      }),
    );
  }
}

/** A draft invoice of 1,500.00 SYP in each clinic (receipts reuse it). */
export async function prepareInvoice(ctx: PrepareContext): Promise<void> {
  await prepareParents(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) => tx.insert(invoice).values(invoiceRow(tenantId)));
  }
}

export const invoiceCase = defineIsolationCase({
  table: 'invoice',
  prepare: prepareParents,
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(invoice).values(invoiceRow(tenantId));
  },
  paths: {
    'an invoice by id': (tx) => tx.select().from(invoice).where(eq(invoice.id, INVOICE)),
    'a chart’s invoices, oldest first': (tx) =>
      tx
        .select()
        .from(invoice)
        .where(eq(invoice.patientId, chartId(0)))
        .orderBy(asc(invoice.createdAt)),
    'a branch’s invoices of a day': (tx) =>
      tx
        .select()
        .from(invoice)
        .where(inArray(invoice.state, ['draft', 'issued', 'partly_paid'])),
    'the appointments’ invoices (the queue card)': (tx) =>
      tx.select().from(invoice).orderBy(desc(invoice.createdAt)),
  },
});

export const invoiceLineCase = defineIsolationCase({
  table: 'invoice_line',
  prepare: prepareInvoice,
  seed: async (tx, tenantId) => {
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
      doctorMemberId: parentsOf(tenantId).membership,
    });
  },
  paths: {
    'an invoice’s lines in order': (tx) =>
      tx
        .select()
        .from(invoiceLine)
        .where(inArray(invoiceLine.invoiceId, [INVOICE]))
        .orderBy(asc(invoiceLine.position)),
    'a service’s lines (use count, frequent services)': (tx) =>
      tx
        .select()
        .from(invoiceLine)
        .where(and(eq(invoiceLine.serviceId, SERVICE), eq(invoiceLine.id, LINE))),
  },
});

export const invoiceCounterCase = defineIsolationCase({
  table: 'invoice_counter',
  withoutPrivilege: ['delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(invoiceCounter).values({ tenantId, year: 2026, lastNumber: 7 });
  },
  paths: {
    'the year’s counter': (tx) =>
      tx.select().from(invoiceCounter).where(eq(invoiceCounter.year, 2026)),
  },
});

export const billingCommandCase = defineIsolationCase({
  table: 'billing_command',
  seed: async (tx, tenantId) => {
    await tx.insert(billingCommand).values({
      tenantId,
      id: COMMAND,
      kind: 'invoice_open',
      targetId: INVOICE,
      userId: ACTOR,
      deviceTime: new Date('2026-12-12T08:00:00Z'),
    });
  },
  paths: {
    'a command by id': (tx) =>
      tx.select().from(billingCommand).where(eq(billingCommand.id, COMMAND)),
  },
});
