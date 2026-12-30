// Isolation cases of the B-02-07 tables: the work done of a mouth and its records, what it is charged
// by and the rows to review (changed by column, never deleted); what was reduced of an issued
// invoice and whose a line's collections are (append-only). The same ids in both clinics: unique
// within a clinic only. Every value is invented.
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import {
  dentalCharge,
  dentalDone,
  dentalDoneRecord,
  dentalPlanItem,
  dentalReview,
  invoice,
  invoiceLine,
  invoiceLineDoctor,
  invoiceReduction,
  invoiceReductionLine,
  type Tx,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { prepareTerms, TREATMENT, treatmentRow } from './dental-plans.ts';
import { parentsOf } from './parents.ts';
import { chartId } from './patients.ts';
import { SERVICE } from './service.ts';
import { VISIT } from './visit.ts';

const ACTOR = fixtureId('isolation charge author');
export const CHARGED_INVOICE = fixtureId('isolation charged invoice');
export const CHARGED_LINE = fixtureId('isolation charged line');
export const DONE = fixtureId('isolation work done');
export const DONE_RECORD = fixtureId('isolation work record');
export const CHARGE = fixtureId('isolation charge');
export const REDUCTION = fixtureId('isolation reduction');
const COMMAND = fixtureId('isolation charge command');
const AT = new Date('2026-12-30T08:00:00Z');

export const chargedInvoiceRow = (tenantId: string) => ({
  tenantId,
  id: CHARGED_INVOICE,
  branchId: parentsOf(tenantId).branch,
  patientId: chartId(0),
  visitId: VISIT,
  doctorMemberId: parentsOf(tenantId).membership,
  currency: 'SYP' as const,
  baseCurrency: 'USD' as const,
  subtotalMinor: 150000n,
  totalMinor: 150000n,
  createdBy: ACTOR,
  updatedBy: ACTOR,
});
export const chargedLineRow = (tenantId: string) => ({
  tenantId,
  id: CHARGED_LINE,
  invoiceId: CHARGED_INVOICE,
  position: 0,
  serviceId: SERVICE,
  name: 'حشوة تجريبية',
  source: 'visit' as const,
  treatment: 'plan' as const,
  priceSource: 'clinic' as const,
  unitCurrency: 'SYP' as const,
  unitPriceMinor: 150000n,
  quantity: 1,
  grossMinor: 150000n,
  totalMinor: 150000n,
  doctorMemberId: parentsOf(tenantId).membership,
  addedByMemberId: parentsOf(tenantId).membership,
});
export const doneRow = (tenantId: string) => ({
  tenantId,
  id: DONE,
  visitId: VISIT,
  commandId: COMMAND,
  part: 0,
  doctorMemberId: parentsOf(tenantId).membership,
  doneOn: '2026-12-30',
  planItemId: TREATMENT,
  serviceId: SERVICE,
  units: 1,
  teeth: [16],
  how: 'added' as const,
  createdBy: ACTOR,
  createdAt: AT,
});
export const chargeRow = (tenantId: string) => ({
  tenantId,
  id: CHARGE,
  planItemId: TREATMENT,
  doneId: DONE,
  by: 'visit' as const,
  units: 1,
  invoiceId: CHARGED_INVOICE,
  lineId: CHARGED_LINE,
  commandId: COMMAND,
  createdBy: ACTOR,
  createdAt: AT,
});
export const reductionRow = (tenantId: string) => ({
  tenantId,
  id: REDUCTION,
  invoiceId: CHARGED_INVOICE,
  number: 1,
  amountMinor: 150000n,
  reason: 'سبب تجريبي',
  commandId: COMMAND,
  createdBy: ACTOR,
  createdAt: AT,
});
export const reductionLineRow = (tenantId: string) => ({
  tenantId,
  reductionId: REDUCTION,
  invoiceId: CHARGED_INVOICE,
  invoiceLineId: CHARGED_LINE,
  units: 1,
  amountMinor: 150000n,
});

const each = async (ctx: PrepareContext, write: (tx: Tx, tenantId: string) => Promise<void>) => {
  for (const tenantId of ctx.tenants) await ctx.inTenant(tenantId, (tx) => write(tx, tenantId));
};
/** An accepted treatment, its work and the line it is charged by, on a draft. */
export async function prepareWork(ctx: PrepareContext): Promise<void> {
  await prepareTerms(ctx);
  await each(ctx, async (tx, tenantId) => {
    await tx.insert(dentalPlanItem).values({ ...treatmentRow(tenantId), answer: 'yes' as const });
    await tx.insert(invoice).values(chargedInvoiceRow(tenantId));
    await tx.insert(invoiceLine).values(chargedLineRow(tenantId));
  });
}
async function prepareDone(ctx: PrepareContext): Promise<void> {
  await prepareWork(ctx);
  await each(ctx, async (tx, tenantId) => {
    await tx.insert(dentalDone).values(doneRow(tenantId));
  });
}
export async function prepareIssued(ctx: PrepareContext): Promise<void> {
  await prepareWork(ctx);
  await each(ctx, async (tx) => {
    await tx
      .update(invoice)
      .set({ state: 'issued', numberYear: 2026, number: 77, issuedAt: AT, issuedBy: ACTOR })
      .where(eq(invoice.id, CHARGED_INVOICE));
  });
}
/** What the check at commit asks for together. */
async function reduce(tx: Tx, tenantId: string): Promise<void> {
  await tx.insert(invoiceReduction).values(reductionRow(tenantId));
  await tx.insert(invoiceReductionLine).values(reductionLineRow(tenantId));
  await tx
    .update(invoice)
    .set({ reducedMinor: 150000n, state: 'paid' })
    .where(eq(invoice.id, CHARGED_INVOICE));
}

/** A reduction of nothing yet: its line is written alone. */
async function prepareReduction(ctx: PrepareContext): Promise<void> {
  await prepareIssued(ctx);
  await each(ctx, async (tx, tenantId) => {
    await tx.insert(invoiceReduction).values({ ...reductionRow(tenantId), amountMinor: 0n });
  });
}

export const dentalDoneCase = defineIsolationCase({
  table: 'dental_done',
  prepare: prepareWork,
  withoutPrivilege: ['update', 'delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(dentalDone).values(doneRow(tenantId));
  },
  paths: {
    'a visit’s work': (tx) =>
      tx.select().from(dentalDone).where(eq(dentalDone.visitId, VISIT)).orderBy(dentalDone.part),
    'the work of some treatments': (tx) =>
      tx
        .select()
        .from(dentalDone)
        .where(inArray(dentalDone.planItemId, [TREATMENT])),
  },
});

export const dentalDoneRecordCase = defineIsolationCase({
  table: 'dental_done_record',
  prepare: prepareDone,
  withoutPrivilege: ['update', 'delete'],
  seed: async (tx, tenantId) => {
    await tx
      .insert(dentalDoneRecord)
      .values({ tenantId, doneId: DONE, recordId: DONE_RECORD, planned: true });
  },
  paths: {
    'the work that holds some records': (tx) =>
      tx
        .select()
        .from(dentalDoneRecord)
        .where(
          and(inArray(dentalDoneRecord.recordId, [DONE_RECORD]), eq(dentalDoneRecord.held, true)),
        ),
  },
});

export const dentalChargeCase = defineIsolationCase({
  table: 'dental_charge',
  prepare: prepareDone,
  withoutPrivilege: ['update', 'delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(dentalCharge).values(chargeRow(tenantId));
  },
  paths: {
    'what some treatments are charged by': (tx) =>
      tx
        .select()
        .from(dentalCharge)
        .where(and(inArray(dentalCharge.planItemId, [TREATMENT]), isNull(dentalCharge.endedAt))),
    'the treatments of an invoice': (tx) =>
      tx.select().from(dentalCharge).where(eq(dentalCharge.invoiceId, CHARGED_INVOICE)),
  },
});

export const dentalReviewCase = defineIsolationCase({
  table: 'dental_review',
  prepare: prepareDone,
  withoutPrivilege: ['update', 'delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(dentalReview).values({
      ...{ tenantId, branchId: parentsOf(tenantId).branch, cause: 'not_charged' as const },
      ...{ doneId: DONE, units: 1, day: '2026-12-30', openedAt: AT },
    });
  },
  paths: {
    'a branch’s open rows, newest first': (tx) =>
      tx
        .select()
        .from(dentalReview)
        .where(isNull(dentalReview.endedAt))
        .orderBy(desc(dentalReview.openedAt)),
  },
});

export const invoiceLineDoctorCase = defineIsolationCase({
  table: 'invoice_line_doctor',
  prepare: prepareIssued,
  seed: async (tx, tenantId) => {
    await tx.insert(invoiceLineDoctor).values({
      ...{ tenantId, invoiceLineId: CHARGED_LINE, since: AT, createdBy: ACTOR },
      doctorMemberId: parentsOf(tenantId).membership,
    });
  },
  paths: {
    'whose some lines are': (tx) =>
      tx
        .select()
        .from(invoiceLineDoctor)
        .where(inArray(invoiceLineDoctor.invoiceLineId, [CHARGED_LINE]))
        .orderBy(invoiceLineDoctor.since),
  },
});

export const invoiceReductionCase = defineIsolationCase({
  table: 'invoice_reduction',
  prepare: prepareIssued,
  seed: reduce,
  paths: {
    'an invoice’s reductions': (tx) =>
      tx
        .select()
        .from(invoiceReduction)
        .where(eq(invoiceReduction.invoiceId, CHARGED_INVOICE))
        .orderBy(invoiceReduction.number),
  },
});

export const invoiceReductionLineCase = defineIsolationCase({
  table: 'invoice_reduction_line',
  prepare: prepareReduction,
  seed: async (tx, tenantId) => {
    const row = { ...reductionLineRow(tenantId), amountMinor: 0n };
    await tx.insert(invoiceReductionLine).values(row);
  },
  paths: {
    'what was taken off some invoices’ lines': (tx) =>
      tx
        .select()
        .from(invoiceReductionLine)
        .where(inArray(invoiceReductionLine.invoiceId, [CHARGED_INVOICE])),
  },
});
