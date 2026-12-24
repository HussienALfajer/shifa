// Which installments are to be reminded of (spec A-09 criterion 8, OD-268; slice A-09-03): the
// messaging module's INSTALLMENTS_PORT, answered with ids alone. No amount leaves billing.
import { installment, installmentPlan, invoice, type Tx } from '@shifa/db';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { InstallmentsPort } from '../messaging/index.ts';
import { activeRows, fill } from './plans-store.ts';

export const installmentReminders: InstallmentsPort = {
  async due(tx: Tx, day: string, patientIds?: readonly string[]) {
    if (patientIds?.length === 0) return [];
    const rows = await tx
      .select({ id: installment.id, plan: installmentPlan, inv: invoice })
      .from(installment)
      .innerJoin(installmentPlan, eq(installmentPlan.id, installment.planId))
      .innerJoin(invoice, eq(invoice.id, installmentPlan.invoiceId))
      .where(
        and(
          eq(installment.dueDate, day),
          isNull(installment.retiredAt),
          eq(installmentPlan.remindersOn, true),
          inArray(invoice.state, ['issued', 'partly_paid']),
          patientIds === undefined ? undefined : inArray(invoice.patientId, [...patientIds]),
        ),
      )
      .orderBy(asc(invoice.createdAt), asc(invoice.id));
    const due = new Map<string, { patientId: string; branchId: string }>();
    for (const { id, plan, inv } of rows) {
      if (due.has(inv.patientId)) continue;
      const all = await activeRows(tx, plan.id);
      const filled = fill(plan.downPaymentMinor, all, inv.paidMinor - plan.paidBeforeMinor);
      const own = all.find((r) => r.id === id);
      if (own === undefined || (filled.paid.get(id) ?? 0n) >= own.amountMinor) continue;
      due.set(inv.patientId, { patientId: inv.patientId, branchId: inv.branchId });
    }
    return [...due.values()];
  },
};
