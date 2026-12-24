// Isolation case of `installment_call` (A-12-02, append-only): the calls about an installment. The
// installment is the plan of the receipt cases' invoice, the same ids in both clinics.
import { desc, inArray } from 'drizzle-orm';
import { installment, installmentCall } from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { PLAN, preparePlan } from './credit-plans.ts';

const INSTALLMENT = fixtureId('isolation called installment');

async function prepareInstallment(ctx: PrepareContext): Promise<void> {
  await preparePlan(ctx);
  for (const tenantId of ctx.tenants) {
    await ctx.inTenant(tenantId, (tx) =>
      tx.insert(installment).values({
        tenantId,
        id: INSTALLMENT,
        planId: PLAN,
        position: 0,
        dueDate: '2026-12-01',
        amountMinor: 50000n,
      }),
    );
  }
}

export const installmentCallCase = defineIsolationCase({
  table: 'installment_call',
  prepare: prepareInstallment,
  seed: async (tx, tenantId) => {
    await tx.insert(installmentCall).values({
      tenantId,
      installmentId: INSTALLMENT,
      result: 'promised',
      promisedOn: '2026-12-28',
      commandId: fixtureId('isolation call command'),
      createdBy: fixtureId('isolation caller'),
    });
  },
  paths: {
    'the last calls of installments': (tx) =>
      tx
        .select()
        .from(installmentCall)
        .where(inArray(installmentCall.installmentId, [INSTALLMENT]))
        .orderBy(desc(installmentCall.createdAt)),
  },
});
