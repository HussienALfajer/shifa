// The two ports of this module (B-02-02): whether an issued offer still stands, asked by the clinical
// module when its paper is opened; and which plans hold a currency, asked by billing before a branch
// switches it off.
import { Inject, Injectable } from '@nestjs/common';
import type { CurrencyPlan } from '@shifa/contracts';
import { branch, dentalOffer, dentalPlan, dentalPlanItem, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { eq, inArray, sql } from 'drizzle-orm';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import type { PlanCurrenciesPort } from '../billing/index.ts';
import type { OffersPort } from '../clinical/index.ts';
import { fileNumbersOf } from '../patients/index.ts';
import { todayIn } from '../scheduling/index.ts';
import { plansAwaiting, plansByIds, plansOwed, plansUncharged } from './plans-store.ts';

@Injectable()
export class OffersOver implements OffersPort {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  async over(tx: Tx, documentIds: readonly string[]): Promise<ReadonlySet<string>> {
    if (documentIds.length === 0) return new Set();
    const rows = await tx
      .select({
        documentId: dentalOffer.documentId,
        version: dentalOffer.version,
        validUntil: dentalOffer.validUntil,
        latest: dentalPlan.offered,
        stoppedAt: dentalPlan.stoppedAt,
        zone: branch.timeZone,
        // Every treatment of it was taken off, one by one.
        empty: sql<boolean>`not exists (select 1 from ${dentalPlanItem} i where i.tenant_id = ${dentalPlan.tenantId} and i.plan_id = ${dentalPlan.id} and i.cancelled_at is null and i.dropped_at is null)`,
      })
      .from(dentalOffer)
      .innerJoin(dentalPlan, eq(dentalPlan.id, dentalOffer.planId))
      .innerJoin(branch, eq(branch.id, dentalPlan.branchId))
      .where(inArray(dentalOffer.documentId, [...documentIds]));
    return new Set(
      rows
        .filter(
          (r) =>
            r.version < r.latest ||
            r.stoppedAt !== null ||
            r.empty ||
            todayIn(r.zone, this.clock) > r.validUntil,
        )
        .map((r) => r.documentId),
    );
  }
}

@Injectable()
export class PlanCurrencies implements PlanCurrenciesPort {
  /**
   * One whose tooth was extracted counts too: the extraction can be taken back. So does one with an
   * invoice in that currency that is not paid, whose lines are never converted, or with work that waits
   * to be charged in it (B-02-07).
   */
  async holding(
    tx: Tx,
    off: readonly { readonly branchId: string; readonly currency: Currency }[],
  ): Promise<CurrencyPlan[]> {
    if (off.length === 0) return [];
    const branchIds = [...new Set(off.map((o) => o.branchId))];
    const owed = [...(await plansOwed(tx, branchIds)), ...(await plansUncharged(tx, branchIds))];
    const awaiting = await plansAwaiting(tx, branchIds);
    const others = await plansByIds(
      tx,
      owed.map((o) => o.planId).filter((id) => !awaiting.some((p) => p.row.id === id)),
    );
    const plans = [...awaiting, ...others.values()];
    const files = await fileNumbersOf(
      tx,
      plans.map((p) => p.row.patientId),
    );
    return plans.flatMap(({ row, items }) => {
      const held = new Set(
        items
          .filter((i) => i.answer === 'yes' && i.cancelledAt === null && i.doneOn === null)
          .map((i) => i.terms.currency),
      );
      const fileNumber = files.get(row.patientId);
      if (fileNumber === undefined) throw new Error('a plan without its chart');
      return off
        .filter(
          ({ branchId, currency }) =>
            (branchId === row.branchId && held.has(currency)) ||
            owed.some(
              (o) => o.planId === row.id && o.branchId === branchId && o.currency === currency,
            ),
        )
        .map(({ branchId, currency }) => ({
          ...{ planId: row.id, planName: row.name, fileNumber, branchId, currency },
        }));
    });
  }
}
