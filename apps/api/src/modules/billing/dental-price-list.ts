// What a dental plan needs of the price list and the billing setup (B-02-02), for the module of the
// plans inside its transaction, and what it answers back: which accepted treatments hold a currency.
import type { BranchService, CurrencyPlan, ServiceDental } from '@shifa/contracts';
import { billingSetup, service, type Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { eq, isNotNull } from 'drizzle-orm';
import { branchPricesOf, dentalOf } from './services-store.ts';
import { enabledByBranch } from './settings-store.ts';

/** A treatment of the list as a branch charges it. */
export interface ListedTreatment {
  readonly serviceId: string;
  readonly name: string;
  readonly dental: ServiceDental;
  readonly currency: Currency;
  /** Null: it waits for its price. */
  readonly priceMinor: bigint | null;
  readonly priceSource: BranchService['priceSource'];
  /** Active, priced, and in a currency the branch takes: a plan may offer it. */
  readonly offered: boolean;
}

/** Every dental treatment of the clinic, switched off too, with the branch's prices, by name. */
export async function listedTreatments(tx: Tx, branchId: string): Promise<ListedTreatment[]> {
  const rows = await tx.select().from(service).where(isNotNull(service.dental));
  const own = new Map(
    (
      await branchPricesOf(
        tx,
        rows.map((r) => r.id),
      )
    )
      .filter((p) => p.branchId === branchId)
      .map((p) => [p.serviceId, p.priceMinor]),
  );
  const taken = new Set((await enabledByBranch(tx, [branchId])).get(branchId));
  return rows
    .flatMap((r): ListedTreatment[] => {
      const dental = dentalOf(r);
      if (dental === null) return [];
      const mine = own.get(r.id);
      const priceMinor = r.priceMinor === null ? null : (mine ?? r.priceMinor);
      return [
        {
          ...{ serviceId: r.id, name: r.name, dental, currency: r.currency, priceMinor },
          priceSource: mine === undefined ? 'clinic' : 'branch',
          offered: r.active && priceMinor !== null && taken.has(r.currency),
        },
      ];
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'ar') || a.serviceId.localeCompare(b.serviceId));
}

/** What each dental treatment of the clinic says of itself, switched off too; no price. */
export async function treatmentsOfClinic(tx: Tx): Promise<ReadonlyMap<string, ServiceDental>> {
  const rows = await tx.select().from(service).where(isNotNull(service.dental));
  return new Map(
    rows.flatMap((r) => {
      const dental = dentalOf(r);
      return dental === null ? [] : [[r.id, dental] as const];
    }),
  );
}

/**
 * The clinic's setup row, held so that no currency is switched off until the transaction ends (the
 * settings lock it `for update`); then the currencies the branch takes.
 */
export async function holdCurrencies(
  tx: Tx,
  tenantId: string,
  branchId: string,
): Promise<ReadonlySet<Currency>> {
  await tx.insert(billingSetup).values({ tenantId }).onConflictDoNothing();
  await tx
    .select({ id: billingSetup.tenantId })
    .from(billingSetup)
    .where(eq(billingSetup.tenantId, tenantId))
    .for('share');
  return new Set((await enabledByBranch(tx, [branchId])).get(branchId));
}

export const PLAN_CURRENCIES_PORT = Symbol('PLAN_CURRENCIES_PORT');

/**
 * Asked before a branch switches a currency off. The module of the plans reads this one, so it
 * provides the port (a global provider) and this module never imports it.
 */
export interface PlanCurrenciesPort {
  /** The plans with a treatment accepted and not done, in one of the currencies of its branch. */
  holding(
    tx: Tx,
    off: readonly { readonly branchId: string; readonly currency: Currency }[],
  ): Promise<CurrencyPlan[]>;
}
