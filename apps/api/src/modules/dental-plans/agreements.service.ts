// «اتفاق تقسيط» (spec B-02b criteria 12–15; slice B-02-07): accepted treatments charged before they are
// done, one invoice for each currency with its installments. What it charged is found again from the
// doing of the work (work-ledger.ts), so nothing is charged twice. A treatment accepted later is not
// added to an invoice that is out: it is agreed apart, or charged when it is done.
import { Inject, Injectable } from '@nestjs/common';
import type { AgreementRequest, PlanAccount, PlanAgreed } from '@shifa/contracts';
import { dentalCharge, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import { invoiceViews, issueAgreement } from '../billing/index.ts';
import { auditedRead, type ClinicalWho, heldCommand, plansViewRow } from '../clinical/index.ts';
import { planAccountOf, planToCharge } from './plan-access.ts';
import { planAccount } from './plan-account.ts';
import { conflict } from './plan-checks.ts';
import { ChartPlans, type PlanNow } from './plan-state.ts';
import { PlanWrites } from './plan-writes.ts';
import { changePlan, type KeptItem } from './plans-store.ts';
import { lineFor, termsOf } from './work-prices.ts';
import { insertCharge } from './work-store.ts';

@Injectable()
export class AgreementsService {
  constructor(@Inject(PlanWrites) private readonly writes: PlanWrites) {}

  agree(
    who: ClinicalWho,
    id: string,
    body: AgreementRequest,
    requestId: string,
  ): Promise<PlanAgreed> {
    const { tenants, clock } = this.writes;
    const { commandId, itemIds, perCurrency } = body;
    const { tenantId, userId } = who.scope;
    const hash = this.writes.hashOf(['agreement', id, { ...body, commandId: null }]);
    return tenants.run(who.scope, async (tx) => {
      const at = clock.now();
      const command = await heldCommand(tx, tenantId, commandId);
      const { row, chart } = await planToCharge(tx, who, id, { heldBefore: command !== undefined });
      if (command) {
        this.writes.assertSame(who, command, hash, id);
        return { invoices: await invoiceViews(tx, await chargedWith(tx, commandId), clock) };
      }
      if (row.stoppedAt !== null) throw new ApiError(409, 'plan_stopped');
      const now = (await ChartPlans.read(tx, clock, chart)).of(id);
      const items = agreeable(now, itemIds);
      if (row.version !== body.expectVersion) throw new ApiError(409, 'stale');
      const lines = items.map((item) => {
        const { serviceId, name, priceSource, currency, count } = item.terms;
        const price = { serviceId, name, priceSource, currency, terms: termsOf(item) };
        return lineFor(price, count, 'plan');
      });
      const { patientId, branchId, dentistMemberId: doctorMemberId } = row;
      const of = { patientId, branchId, doctorMemberId };
      const by = { scope: who.scope, clock, requestId };
      const agreed = await issueAgreement(tx, by, of, lines, perCurrency);
      for (const [currency, { invoiceId, lineIds }] of agreed) {
        const own = items.filter((i) => i.terms.currency === currency);
        for (const [n, item] of own.entries()) {
          const lineId = lineIds[n];
          if (lineId === undefined) throw new Error('an agreement without the line of a treatment');
          const charge = { planItemId: item.id, doneId: null, by: 'agreement', commandId } as const;
          const line = { invoiceId, lineId, units: item.terms.count };
          await insertCharge(tx, { tenantId, userId, at }, { ...charge, ...line });
        }
      }
      const { version } = await changePlan(tx, row, at, {});
      await this.writes.keep(tx, who, commandId, id, hash);
      const invoiceIds = [...agreed.values()].map((a) => a.invoiceId);
      await this.writes.audit({ tx, who, at, requestId, chart }, id, {
        event: 'dental.plan_agreed',
        data: { version, items: items.length, invoiceIds },
      });
      return { invoices: await invoiceViews(tx, invoiceIds, clock) };
    });
  }

  account(who: ClinicalWho, id: string, requestId: string): Promise<PlanAccount> {
    const { tenants, clock } = this.writes;
    return auditedRead(tenants, who, async (tx) => {
      const { chart } = await planAccountOf(tx, who, id);
      const now = (await ChartPlans.read(tx, clock, chart)).of(id);
      return {
        answer: await planAccount(tx, who, now, clock),
        row: plansViewRow(who, chart.id, requestId, id, 'plan_account'),
      };
    });
  }
}

/** These treatments, accepted and on no invoice; 409 with those that are not. */
function agreeable({ kept, lines }: PlanNow, itemIds: readonly string[]): KeptItem[] {
  const charged = lines.filter((l) => l.charged && itemIds.includes(l.id)).map((l) => l.id);
  if (charged.length > 0) throw conflict('item_charged', { itemIds: charged });
  const accepted = new Set(lines.filter((l) => l.state === 'accepted').map((l) => l.id));
  const others = itemIds.filter((id) => !accepted.has(id));
  if (others.length > 0) throw conflict('item_not_accepted', { itemIds: others });
  return kept.items.filter((i) => itemIds.includes(i.id));
}

/** The invoices a command issued, the first first. */
async function chargedWith(tx: Tx, commandId: string): Promise<string[]> {
  const rows = await tx
    .select({ id: dentalCharge.invoiceId })
    .from(dentalCharge)
    .where(eq(dentalCharge.commandId, commandId))
    .orderBy(dentalCharge.createdAt, dentalCharge.id);
  return [...new Set(rows.map((r) => r.id))];
}
