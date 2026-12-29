// The money of a plan (spec B-02a criteria 6–9): what a treatment costs, which of several choices
// counts, the totals, one for each currency and never one of two, the discount on a total shared over
// its treatments, and how large the discounts are against the clinic's limit. Whole minor units.
import {
  CURRENCIES,
  type Currency,
  Decimal,
  type Discount,
  dec,
  discountOf,
  lineAmounts,
} from '@shifa/money';
import type { ItemState } from './states.ts';

export interface Choice {
  /** Several treatments for one place: one of them is taken (criterion 7). */
  readonly groupId: string;
  readonly recommended: boolean;
}
/** A treatment with its price: what the sums need of it. */
export interface PricedItem {
  readonly id: string;
  readonly currency: Currency;
  readonly unitPrice: bigint;
  readonly count: number;
  readonly discount: Discount | null;
  /** Its part of the discounts on the total of the offers before, frozen there. */
  readonly part: bigint;
  readonly choice: Choice | null;
  readonly state: ItemState;
}
export interface TotalDiscount extends Discount {
  readonly currency: Currency;
}

const least = (a: bigint, b: bigint) => (a < b ? a : b);
type Own = Pick<PricedItem, 'unitPrice' | 'count' | 'discount'>;

export const grossOf = ({ unitPrice, count }: Own): bigint => unitPrice * BigInt(count);
/** Its own discount, never more than it costs. */
export const ownDiscountOf = (item: Own): bigint =>
  least(discountOf(item.discount, grossOf(item)), grossOf(item));
/** Before its part of the total's discount. */
export const ownNetOf = (item: Own): bigint => grossOf(item) - ownDiscountOf(item);
export const netOf = (item: Own & Pick<PricedItem, 'part'>): bigint => ownNetOf(item) - item.part;

const GONE: readonly ItemState[] = ['cancelled', 'impossible', 'declined'];
const TAKEN: readonly ItemState[] = ['accepted', 'done'];
export const isTaken = ({ state }: Pick<PricedItem, 'state'>): boolean => TAKEN.includes(state);

type Chosen = Pick<PricedItem, 'id' | 'choice' | 'state'>;
/** What counts in the sums: of several choices the taken one, until then the recommended one. */
export function counted<T extends Chosen>(items: readonly T[]): T[] {
  const alive = items.filter((i) => !GONE.includes(i.state));
  return alive.filter((i) => {
    if (i.choice === null) return true;
    const { groupId } = i.choice;
    const group = alive.filter((o) => o.choice?.groupId === groupId);
    const taken = group.filter(isTaken);
    // Two of them done: both were made, so both count.
    if (taken.length > 0) return taken.includes(i);
    return (group.find((o) => o.choice?.recommended) ?? group[0]) === i;
  });
}
/** What the patient is asked, or will be: alive and not taken. */
export const isAsked = ({ state }: Pick<PricedItem, 'state'>): boolean =>
  !GONE.includes(state) && !TAKEN.includes(state);

export interface PlanTotal {
  readonly currency: Currency;
  readonly before: bigint;
  readonly net: bigint;
  /** What the patient said yes to. */
  readonly accepted: bigint;
}
/** One total for each currency there is, in the catalogue's order. */
export function totalsOf(items: readonly PricedItem[]): PlanTotal[] {
  const of = counted(items);
  return CURRENCIES.flatMap((currency) => {
    const here = of.filter((i) => i.currency === currency);
    if (here.length === 0) return [];
    const sum = (list: readonly PricedItem[], what: (i: PricedItem) => bigint) =>
      list.reduce((n, i) => n + what(i), 0n);
    return [
      {
        currency,
        before: sum(here, grossOf),
        net: sum(here, netOf),
        accepted: sum(here.filter(isTaken), netOf),
      },
    ];
  });
}

/** `amount` shared by weight: whole units first, the rest to the largest remainders, in order. */
function share(weights: readonly bigint[], amount: bigint): bigint[] {
  const whole = weights.reduce((n, w) => n + w, 0n);
  if (whole === 0n) return weights.map(() => 0n);
  const parts = weights.map((w) => (w * amount) / whole);
  let left = amount - parts.reduce((n, p) => n + p, 0n);
  const rest = weights
    .map((w, at) => ({ at, over: (w * amount) % whole }))
    .toSorted((a, b) => (a.over === b.over ? a.at - b.at : a.over > b.over ? -1 : 1));
  for (const { at } of rest) {
    if (left === 0n) break;
    parts[at] = (parts[at] ?? 0n) + 1n;
    left -= 1n;
  }
  return parts;
}

/**
 * What new discounts on the totals take off each treatment (criterion 8), beside the part it has: over
 * what is asked and counts. They add up exactly and none is more than its treatment. A choice that
 * does not count gets the same share of its own price: who takes it loses no discount.
 */
export function spread(
  items: readonly PricedItem[],
  discounts: readonly TotalDiscount[],
): Map<string, bigint> {
  const parts = new Map<string, bigint>();
  const inSums = new Set(counted(items).map((i) => i.id));
  for (const discount of discounts) {
    const asked = items.filter((i) => isAsked(i) && i.currency === discount.currency);
    const of = asked.filter((i) => inSums.has(i.id));
    const whole = of.reduce((n, i) => n + netOf(i), 0n);
    const amount = least(discountOf(discount, whole), whole);
    if (amount === 0n) continue;
    share(of.map(netOf), amount).forEach((part, at) => {
      const item = of[at];
      if (item) parts.set(item.id, part);
    });
    for (const i of asked) {
      if (!inSums.has(i.id)) parts.set(i.id, (netOf(i) * amount) / whole);
    }
  }
  return parts;
}

/** What a discount on the total of `currency` is taken from. */
export function askedTotal(items: readonly PricedItem[], currency: Currency): bigint {
  return counted(items)
    .filter((i) => isAsked(i) && i.currency === currency)
    .reduce((n, i) => n + netOf(i), 0n);
}

const NONE = new Decimal(0);
/**
 * The largest share taken off, in percent and before any rounding, as an invoice measures it (A-06
 * criterion 12): each treatment's own, and that of the whole in each currency, with whichever choice
 * is taken.
 */
export function discountShareOf(
  items: readonly PricedItem[],
  discounts: readonly TotalDiscount[],
): Decimal {
  const asked = items.filter(isAsked);
  const inSums = new Set(counted(items).map((i) => i.id));
  let largest = NONE;
  const see = (pct: Decimal) => {
    if (pct.greaterThan(largest)) largest = pct;
  };
  for (const currency of CURRENCIES) {
    const lines = asked
      .filter((i) => i.currency === currency)
      .map((item) => {
        const { unitPrice: unitPriceMinor, count: quantity } = item;
        const gross = grossOf(item);
        const discount: Discount | null =
          item.discount?.kind === 'amount'
            ? { kind: 'amount', value: ownDiscountOf(item).toString() }
            : item.discount;
        const line = { unitCurrency: currency, unitPriceMinor, quantity, discount };
        const { exactTotal, ownShare } = lineAmounts(line, currency, currency, {});
        see(ownShare);
        return { item, gross: dec(gross), net: exactTotal.minus(dec(item.part)) };
      });
    const usual = lines.filter(({ item }) => inSums.has(item.id));
    const netOfAll = usual.reduce((n, l) => n.plus(l.net), NONE);
    const said = discounts.find((d) => d.currency === currency);
    // The part of every price the discount on the total takes.
    const rate =
      !said || netOfAll.isZero()
        ? NONE
        : said.kind === 'percent'
          ? dec(said.value).dividedBy(100)
          : Decimal.min(dec(said.value).dividedBy(netOfAll), new Decimal(1));
    const whole = (of: typeof lines) => {
      const gross = of.reduce((n, l) => n.plus(l.gross), NONE);
      if (gross.isZero()) return;
      const net = of.reduce((n, l) => n.plus(l.net), NONE).times(new Decimal(1).minus(rate));
      see(gross.minus(net).times(100).dividedBy(gross));
    };
    whole(usual);
    for (const other of lines) {
      if (inSums.has(other.item.id)) continue;
      const group = other.item.choice?.groupId;
      whole([...usual.filter(({ item }) => item.choice?.groupId !== group), other]);
    }
  }
  return largest.toDecimalPlaces(6, Decimal.ROUND_HALF_EVEN);
}
