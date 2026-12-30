// What a treatment costs when it is done (spec B-02b criteria 1, 5): accepted, at the terms the
// patient said yes to; offered, at those too until the last day of its offer; after it, and of no
// plan, at the price list of the day in the branch of the visit.
import { type AgreedTerms, grossOf, lineOfTerms, netOf } from '@shifa/dental-plans';
import type { Currency } from '@shifa/money';
import type { ListedTreatment, TreatmentLine } from '../billing/index.ts';
import { discountIn } from './plan-lines.ts';
import type { KeptItem } from './plans-store.ts';

export interface WorkPrice extends Pick<TreatmentLine, 'serviceId' | 'name' | 'priceSource'> {
  readonly currency: Currency;
  readonly terms: AgreedTerms;
}

/** All that is off: its own discount and its part of those on the totals. */
export function termsOf({ terms }: Pick<KeptItem, 'terms'>): AgreedTerms {
  const { unitPriceMinor: unitPrice, count, partMinor: part } = terms;
  const priced = { unitPrice, count, discount: discountIn(terms), part };
  return { unitPrice, count, off: grossOf(priced) - netOf(priced) };
}
export const listPrice = (t: ListedTreatment | undefined): WorkPrice | null =>
  t?.offered && t.priceMinor !== null
    ? {
        ...{ serviceId: t.serviceId, name: t.name, priceSource: t.priceSource },
        ...{ currency: t.currency, terms: { unitPrice: t.priceMinor, count: 1, off: 0n } },
      }
    : null;

/** Null: it has no price now. `today`: in the branch of its plan. */
export function itemPrice(
  item: KeptItem,
  today: string,
  listed: ReadonlyMap<string, ListedTreatment>,
): WorkPrice | null {
  const { terms } = item;
  if (item.answer !== 'yes' && today > item.validUntil)
    return listPrice(listed.get(terms.serviceId));
  const { serviceId, name, priceSource, currency } = terms;
  return { serviceId, name, priceSource, currency, terms: termsOf(item) };
}

export const lineFor = (
  { terms, ...price }: WorkPrice,
  units: number,
  treatment: TreatmentLine['treatment'],
): TreatmentLine => ({
  ...{ ...price, units, unitPrice: terms.unitPrice, treatment },
  off: lineOfTerms(terms, units).off,
});
