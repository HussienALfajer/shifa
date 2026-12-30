// How large a discount is before it is saved (slice B-02-03; spec B-02a criterion 8): worked out by the
// rules the server has (@shifa/dental-plans), so the clinic's limit is told while it is typed. What is
// saved is the server's to accept.
import {
  askedTotal,
  discountShareOf,
  grossOf,
  isAsked,
  type PricedItem,
  sameTerms,
  type TotalDiscount,
} from '@shifa/dental-plans';
import { type Discount as AnyDiscount, dec, discountOf } from '@shifa/money';
import { type Currency, type Discount, nextOf, type Plan, type PlanItem } from './draft.ts';

interface Line extends PricedItem {
  /** On the terms it was offered on: what it has off was given then. */
  readonly isKept: boolean;
}
type Terms = Parameters<typeof sameTerms>[0];

const bare = (item: PlanItem): (PricedItem & Terms) | null => {
  const { id, serviceId, recordIds, unitPrice, count, discount, choice, state } = item;
  if (unitPrice === undefined) return null;
  return {
    ...{ id, serviceId, recordIds, count, choice, state, part: 0n },
    ...{ currency: unitPrice.currency, unitPrice: BigInt(unitPrice.minor) },
    discount: discount ? { kind: discount.kind, value: discount.value } : null,
  };
};
/** What would be asked, before the discounts on its totals. */
function linesOf(plan: Plan): Line[] {
  return (nextOf(plan) ?? plan).items.flatMap((item) => {
    const line = bare(item);
    if (line === null || !isAsked(line)) return [];
    const offered = plan.offer === null ? undefined : plan.items.find((i) => i.id === item.id);
    const before = offered && bare(offered);
    const isKept = before ? sameTerms(line, before) : false;
    return [{ ...line, part: isKept ? BigInt(offered?.part?.minor ?? 0) : 0n, isKept }];
  });
}

export interface Weighed {
  /** What it is taken from, in minor units. */
  readonly before: bigint;
  readonly amount: bigint;
  readonly isOver: boolean;
  /** The most that may be taken off here without a permission; only when it is over. */
  readonly most: bigint | null;
}

/** `on`: a treatment, or the total of a currency. */
export function weigh(
  plan: Plan,
  totals: readonly TotalDiscount[],
  on: { readonly item: PlanItem } | { readonly currency: Currency },
  discount: Discount,
  /** Null: not known yet, and only the server says. */
  limitPct: string | null,
): Weighed {
  const lines = linesOf(plan);
  const one = 'item' in on ? lines.find((l) => l.id === on.item.id) : undefined;
  const before = one ? grossOf(one) : 'currency' in on ? askedTotal(lines, on.currency) : 0n;
  const off = (d: AnyDiscount) => {
    const all = discountOf(d, before);
    return all > before ? before : all;
  };
  const isOver = (d: AnyDiscount): boolean => {
    if (limitPct === null) return false;
    const next = one
      ? lines.map((l) => (l === one ? { ...l, discount: d, part: 0n, isKept: false } : l))
      : lines;
    const all: TotalDiscount[] =
      'currency' in on
        ? [...totals.filter((t) => t.currency !== on.currency), { ...d, currency: on.currency }]
        : [...totals];
    const shared = new Set(all.filter((t) => !dec(t.value).isZero()).map((t) => t.currency));
    const anew = next.filter((l) => !l.isKept || shared.has(l.currency));
    return discountShareOf(anew, all).greaterThan(dec(limitPct));
  };
  const over = isOver(discount);
  let most: bigint | null = null;
  if (over) {
    // The largest amount that still fits: more off is never less over.
    let [fits, tooMuch] = [0n, before + 1n];
    while (tooMuch - fits > 1n) {
      const middle = (fits + tooMuch) / 2n;
      if (isOver({ kind: 'amount', value: String(middle) })) tooMuch = middle;
      else fits = middle;
    }
    most = fits;
  }
  return { before, amount: off(discount), isOver: over, most };
}
