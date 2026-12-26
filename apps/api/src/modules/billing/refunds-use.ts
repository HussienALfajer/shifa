// What a cash refund uses of its cap, what the invoice owes again for it, and what the difference to
// its lines' worth is (spec A-06 criteria 20, 48; A-12 criterion 14; audit BIL-1, BIL-8). Pure:
// refunds-plan.ts reads, this decides.
import { type Currency, type Decimal, dec, toMinor } from '@shifa/money';
import type { Cap } from './refunds-cap.ts';

export interface Given {
  currency: Currency;
  amount: bigint;
}

export interface Refunding {
  cap: Cap;
  /** The invoice's cap, which `cap` (a receipt's) may be a part of; and what it has paid. */
  whole: bigint;
  invoice: { currency: Currency; paidMinor: bigint } | null;
  lines: readonly Given[];
  /** The lines' worth in base at the give rates. */
  total: bigint;
  /** An amount's exact worth in base at the give rates; null when its currency has none. */
  worth: (given: Given) => Decimal | null;
}

const sumOf = (lines: readonly Given[]) => lines.reduce((s, l) => s + l.amount, 0n);

/**
 * What the invoice has paid of this cap, in its own currency and raised to a minor unit; 0 when a
 * line is in another currency.
 */
const ownOf = ({ cap, whole, invoice, lines }: Refunding): bigint =>
  invoice && whole > 0n && lines.every((l) => l.currency === invoice.currency)
    ? (invoice.paidMinor * cap.base + whole - 1n) / whole
    : 0n;

/**
 * A part's share of the cap: `cap × part ÷ of`, half-even to a minor unit, and at least one minor
 * unit less than the cap. The rounding is never lost: the last part takes all that is left.
 */
function shareOf(cap: bigint, part: Decimal, of: Decimal): bigint {
  const share = toMinor(dec(cap).times(part).dividedBy(of));
  return share < cap ? share : cap - 1n;
}

/** The worth of `amounts` together; null when one has no rate. */
function worthOf(amounts: readonly Given[], worth: Refunding['worth']): Decimal | null {
  let sum = dec(0n);
  for (const given of amounts) {
    const one = worth(given);
    if (one === null) return null;
    sum = sum.plus(one);
  }
  return sum;
}

/**
 * What an offline refund uses of `cap` (base minor units), or null when it gives back more than is
 * left. The cash is already in the patient's hand, so its worth at the give rate, which moves away
 * from what was paid as soon as the rates are split or change, neither refuses it nor sizes it:
 * * all that is left goes back: the whole cap;
 * * money paid in one currency only, given back in it: never above what is left in it, however
 *   little that is worth now (unless credit paid a part: the cash is then not all of it);
 * * in the invoice's currency (as the device offers it), within what the invoice has paid: its
 *   share of that;
 * * each currency within what is left in it: its share of their worth, all at the same rates;
 * * else, a refund in another currency: its worth, within the cap.
 */
export function offlineUse(refunding: Refunding): bigint | null {
  const { cap, lines, total } = refunding;
  if (cap.base <= 0n || total <= 0n) return null;
  const given = new Map<Currency, bigint>();
  for (const l of lines) given.set(l.currency, (given.get(l.currency) ?? 0n) + l.amount);
  const left = [...cap.perCurrency].map(([currency, amount]) => ({ currency, amount }));
  const fits = [...given].every(([c, amount]) => amount <= (cap.perCurrency.get(c) ?? 0n));
  const back = sumOf(lines);
  const own = ownOf(refunding);
  if (cap.exact && fits && left.every((l) => given.get(l.currency) === l.amount)) return cap.base;
  const paidIn = left.length === 1 ? left[0]?.currency : undefined;
  if (paidIn !== undefined && !cap.credit && lines.every((l) => l.currency === paidIn)) {
    if (!fits) return null;
    if (cap.exact) return shareOf(cap.base, dec(back), dec(sumOf(left)));
  }
  if (own > 0n && back <= own) {
    return back === own ? cap.base : shareOf(cap.base, dec(back), dec(own));
  }
  if (cap.exact && fits) {
    const part = worthOf(lines, refunding.worth);
    const all = worthOf(left, refunding.worth);
    // A currency paid earlier has no rate now: the lines' own worth, within the cap.
    if (part === null || all === null) return total < cap.base ? total : cap.base - 1n;
    return shareOf(cap.base, part, all);
  }
  return total <= cap.base ? total : null;
}

/**
 * What the invoice's paid amount falls by when an offline refund uses `used` of its cap: what was
 * handed over when that is in the invoice's currency, else in proportion (`dropShare`).
 */
export function paidDropOf(refunding: Refunding, used: bigint): bigint {
  const { invoice, lines, whole } = refunding;
  if (!invoice || whole <= 0n) return 0n;
  const back = sumOf(lines);
  if (used !== whole && back <= ownOf(refunding)) return back;
  return dropShare(invoice.paidMinor, used, whole);
}

/** `used` of the `whole` the invoice has paid, in its currency (half up; all of it for all). */
export const dropShare = (paidMinor: bigint, used: bigint, whole: bigint): bigint =>
  used === whole ? paidMinor : (2n * paidMinor * used + whole) / (2n * whole);

/**
 * What the refund used of the cap and did not hand over, split: at most `cut`, what rounding the
 * lines down to the cash unit left out, is rounding; the rest is the rates' move since the money
 * was paid (+ kept, − given beyond the cap).
 */
export function keptParts(
  used: bigint,
  total: bigint,
  cut: bigint,
): { rounding: bigint; exchange: bigint } {
  const kept = used - total;
  const rounding = kept <= 0n ? 0n : kept < cut ? kept : cut;
  return { rounding, exchange: kept - rounding };
}
