// What the dentist is asked about work that nothing names a charge for (spec B-02b criteria 5–7, 10;
// slice B-02-07): the treatments it can be charged as, each with its count and, for who sees prices,
// its price. Nothing is written here.
import type { ToothChargeOption } from '@shifa/contracts';
import {
  countFor,
  fitting,
  type Listed,
  lineOfTerms,
  type OpenItem,
  type Sorted,
  type Work,
} from '@shifa/dental-plans';
import type { KeptItem, KeptPlan } from './plans-store.ts';
import type { WorkPrice } from './work-prices.ts';

export interface OptionFacts {
  readonly listed: readonly Listed[];
  readonly itemOf: (id: string) => { readonly plan: KeptPlan; readonly item: KeptItem } | undefined;
  readonly priceOf: (itemId: string | null, serviceId: string | null) => WorkPrice | null;
  /** Whether an agreement charges the treatment already. */
  readonly isAgreed: (itemId: string) => boolean;
  readonly seesPrices: boolean;
}

export const teethOf = (units: readonly { readonly tooth: number | null }[]): number[] =>
  units.flatMap((u) => (u.tooth === null ? [] : [u.tooth])).toSorted((a, b) => a - b);

/**
 * The treatments whose count differs, those that were not told apart, then what fits the rest. When
 * that is nothing, the answer was of something else: the treatments the work belongs to.
 */
export function chargeOptions(
  { parts, rest, among }: Sorted,
  facts: OptionFacts,
): ToothChargeOption[] {
  const options = [
    ...parts
      .filter(({ item, works }) => countFor(item, works) !== item.count)
      .flatMap(({ item, works }) => ofItem(facts, item, works)),
    ...among.flatMap((item) => ofItem(facts, item, rest.filter(isOf(item)))),
    ...fitting(facts.listed, rest).flatMap((service) => ofList(facts, service, rest)),
  ];
  if (options.length > 0) return options;
  return parts.flatMap(({ item, works }) => ofItem(facts, item, works));
}

const isOf = (item: OpenItem) => (w: Work) =>
  item.records.length === 0 ||
  item.records.some((id) => id === w.record.id || w.planned.includes(id));
const teethIn = (works: readonly Work[]) => teethOf(works.map((w) => w.record));

function ofItem(facts: OptionFacts, item: OpenItem, works: readonly Work[]): ToothChargeOption[] {
  const of = facts.itemOf(item.id);
  if (!of) return [];
  const { serviceId, name, count: planned } = of.item.terms;
  const count = countFor(item, works);
  return [
    {
      ...{ planItemId: item.id, planName: of.plan.row.name, serviceId, name, count, planned },
      ...{ teeth: teethIn(works), accepted: item.accepted, inAgreement: facts.isAgreed(item.id) },
      ...moneyOf(facts, facts.priceOf(item.id, null), count),
    },
  ];
}

function ofList(
  facts: OptionFacts,
  { id: serviceId, treatment }: Listed,
  works: readonly Work[],
): ToothChargeOption[] {
  const price = facts.priceOf(null, serviceId);
  if (!price) return [];
  const count = countFor({ per: treatment.per, count: 1 }, works);
  return [
    {
      ...{ planItemId: null, planName: null, serviceId, name: price.name, count },
      ...{ teeth: teethIn(works), planned: null, accepted: null, inAgreement: false },
      ...moneyOf(facts, price, count),
    },
  ];
}

function moneyOf(
  { seesPrices }: OptionFacts,
  price: WorkPrice | null,
  count: number,
): Pick<ToothChargeOption, 'unitPrice' | 'amount'> {
  if (!seesPrices || !price) return {};
  const { currency, terms } = price;
  const inIt = (minor: bigint) => ({ currency, minor: minor.toString() });
  return { unitPrice: inIt(terms.unitPrice), amount: inIt(lineOfTerms(terms, count).net) };
}
