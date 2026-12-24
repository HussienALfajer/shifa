// The fee a page shows (spec A-11a criteria 10, 54): the price of the service the owner chose, in its
// own currency and the branch's own price where it has one, or «السعر في العيادة». In booking each
// type shows its own service's price, unless the doctor's is at the clinic.
import type { Fee } from '@shifa/contracts';
import type { ShownPrice } from '../billing/index.ts';

export const AT_CLINIC: Fee = { kind: 'at_clinic' };

/** `serviceId`'s price now, in `branchId` when named; at the clinic once it left the list. */
export function feeOf(
  prices: ReadonlyMap<string, ShownPrice>,
  serviceId: string | null | undefined,
  branchId?: string,
): Fee {
  const price = serviceId ? prices.get(serviceId) : undefined;
  if (!price?.active) return AT_CLINIC;
  const minor = (branchId && price.byBranch.get(branchId)) ?? price.priceMinor;
  return {
    kind: 'service',
    name: price.name,
    amount: String(minor),
    currency: price.currency,
  };
}

/** Before a branch is chosen: the price when it is one in every branch, else said in the clinic. */
export function feeAcross(
  prices: ReadonlyMap<string, ShownPrice>,
  serviceId: string | null | undefined,
  branchIds: readonly string[],
): Fee {
  const [first, ...rest] = branchIds.map((id) => feeOf(prices, serviceId, id));
  if (!first) return feeOf(prices, serviceId);
  return rest.every((fee) => JSON.stringify(fee) === JSON.stringify(first)) ? first : AT_CLINIC;
}

/** What a type costs with a doctor who shows a price (`priced`), or whose fee is at the clinic. */
export const typeFeeOf = (
  prices: ReadonlyMap<string, ShownPrice>,
  priced: boolean,
  typeServiceId: string | null,
  branchId: string,
): Fee => (priced ? feeOf(prices, typeServiceId, branchId) : AT_CLINIC);
