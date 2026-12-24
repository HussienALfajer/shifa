// Isolation cases of the A-06-07 tables: `patient_credit_entry` and `commission_rule`
// (append-only: the runner expects UPDATE and DELETE refused by privileges), `installment_plan`
// (its version and down payment updated by column, never deleted) and `installment` (retired once
// by column, never deleted). The same ids in both clinics: unique within a clinic only. Each
// case writes its parents in prepare(): the receipt cases' invoice and receipt, the plan.
import { asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import {
  commissionRule,
  installment,
  installmentPlan,
  patientCreditEntry,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { INVOICE } from './invoice.ts';
import { parentsOf, prepareBranches, prepareMemberships } from './parents.ts';
import { chartId } from './patients.ts';
import { prepareReceipt, RECEIPT } from './receipt.ts';

const ACTOR = fixtureId('isolation credit author');
export const PLAN = fixtureId('isolation installment plan');

export const creditRow = (tenantId: string) => ({
  tenantId,
  patientId: chartId(0),
  branchId: parentsOf(tenantId).branch,
  source: 'deposit' as const,
  amountMinor: 1500n,
  baseCurrency: 'USD' as const,
  receiptId: RECEIPT,
  sourceCurrency: 'USD' as const,
  sourceMinor: 1500n,
  createdBy: ACTOR,
});

export const patientCreditEntryCase = defineIsolationCase({
  table: 'patient_credit_entry',
  prepare: prepareReceipt,
  seed: async (tx, tenantId) => {
    await tx.insert(patientCreditEntry).values(creditRow(tenantId));
  },
  paths: {
    'a chart’s credit, oldest first': (tx) =>
      tx
        .select()
        .from(patientCreditEntry)
        .where(inArray(patientCreditEntry.patientId, [chartId(0)]))
        .orderBy(asc(patientCreditEntry.createdAt)),
    'a receipt’s credit': (tx) =>
      tx.select().from(patientCreditEntry).where(eq(patientCreditEntry.receiptId, RECEIPT)),
  },
});

/** The plan of the receipt cases' invoice in each clinic. */
export async function preparePlan(ctx: PrepareContext): Promise<void> {
  await prepareReceipt(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) =>
      tx.insert(installmentPlan).values({
        tenantId,
        id: PLAN,
        invoiceId: INVOICE,
        downPaymentMinor: 50000n,
        paidBeforeMinor: 0n,
        createdBy: ACTOR,
        updatedBy: ACTOR,
      }),
    );
  }
}

export const installmentPlanCase = defineIsolationCase({
  table: 'installment_plan',
  prepare: prepareReceipt,
  withoutPrivilege: ['delete'],
  updatable: { column: 'version', value: '2' },
  seed: async (tx, tenantId) => {
    await tx.insert(installmentPlan).values({
      tenantId,
      id: PLAN,
      invoiceId: INVOICE,
      downPaymentMinor: 50000n,
      paidBeforeMinor: 0n,
      createdBy: ACTOR,
      updatedBy: ACTOR,
    });
  },
  paths: {
    'an invoice’s plan': (tx) =>
      tx
        .select()
        .from(installmentPlan)
        .where(inArray(installmentPlan.invoiceId, [INVOICE])),
  },
});

export const installmentCase = defineIsolationCase({
  table: 'installment',
  prepare: preparePlan,
  withoutPrivilege: ['delete'],
  updatable: { column: 'retired_at', value: '2026-12-14T08:00:00Z' },
  seed: async (tx, tenantId) => {
    await tx.insert(installment).values({
      tenantId,
      planId: PLAN,
      position: 0,
      dueDate: '2027-01-14',
      amountMinor: 50000n,
    });
  },
  paths: {
    'a plan’s rows in order': (tx) =>
      tx
        .select()
        .from(installment)
        .where(inArray(installment.planId, [PLAN]))
        .orderBy(asc(installment.position)),
    'a plan’s current rows': (tx) =>
      tx.select().from(installment).where(isNull(installment.retiredAt)),
  },
});

async function prepareMembers(ctx: PrepareContext): Promise<void> {
  await prepareBranches(ctx);
  await prepareMemberships(ctx);
}

export const commissionRuleCase = defineIsolationCase({
  table: 'commission_rule',
  prepare: prepareMembers,
  seed: async (tx, tenantId) => {
    await tx.insert(commissionRule).values({
      tenantId,
      memberId: parentsOf(tenantId).membership,
      pct: '30',
      effectiveFrom: '2026-12-01',
      labMode: 'off',
      createdBy: ACTOR,
    });
  },
  paths: {
    'the clinic’s rules': (tx) =>
      tx.select().from(commissionRule).orderBy(desc(commissionRule.effectiveFrom)),
  },
});
