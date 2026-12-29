// The price list as the public page shows it (A-11a criteria 10, 54): each service's name, price and
// own currency, with its price in a branch where it has one. Nothing is converted. Inactive ones
// too, so the page says that a chosen service is no longer on the list; never a dental treatment that
// waits for its price (B-02-02). Read in the caller's transaction (RLS).
import type { BillingCurrency } from '@shifa/contracts';
import { service, serviceBranchPrice, type Tx } from '@shifa/db';
import { asc, isNotNull } from 'drizzle-orm';

export interface ShownPrice {
  id: string;
  name: string;
  currency: BillingCurrency;
  priceMinor: bigint;
  active: boolean;
  byBranch: ReadonlyMap<string, bigint>;
}

export async function shownPrices(tx: Tx): Promise<Map<string, ShownPrice>> {
  const rows = await tx
    .select({
      id: service.id,
      name: service.name,
      currency: service.currency,
      priceMinor: service.priceMinor,
      active: service.active,
    })
    .from(service)
    .where(isNotNull(service.priceMinor))
    .orderBy(asc(service.name), asc(service.id));
  const branchPrices = await tx
    .select({
      serviceId: serviceBranchPrice.serviceId,
      branchId: serviceBranchPrice.branchId,
      priceMinor: serviceBranchPrice.priceMinor,
    })
    .from(serviceBranchPrice);
  return new Map(
    rows.map((row) => [
      row.id,
      {
        ...row,
        priceMinor: row.priceMinor ?? 0n,
        byBranch: new Map(
          branchPrices.filter((p) => p.serviceId === row.id).map((p) => [p.branchId, p.priceMinor]),
        ),
      },
    ]),
  );
}
