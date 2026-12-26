// What a cash refund uses of its cap, what the invoice owes again for it, and what the difference to
// its lines' worth is (spec A-06 criteria 20, 48; A-12 criterion 14; audit BIL-1, BIL-8). Pure:
// refunds-plan.ts reads, this decides. test/billing/refunds-model.test.ts holds it to a model of
// what was paid.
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
  /** What is left of what this cap paid of the invoice, in its currency: all of `paidMinor`, or less. */
  own: bigint;
  lines: readonly Given[];
  /** The lines' worth in base at the give rates. */
  total: bigint;
  /** An amount's exact worth in base at the give rates; null when its currency has none. */
  worth: (given: Given) => Decimal | null;
}

const sumOf = (lines: readonly Given[]) => lines.reduce((s, l) => s + l.amount, 0n);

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
 * The most that goes back in the invoice's currency: what is left of what it was paid (`own`), or
 * of the cash paid in that currency when that is more, as when the change was rounded for the
 * clinic. The cash may as well be less (rounded for the patient, paid in another currency).
 */
function mostOf({ cap, invoice, own }: Refunding): bigint {
  const cash = invoice && cap.exact ? (cap.perCurrency.get(invoice.currency) ?? 0n) : 0n;
  return cash > own ? cash : own;
}

/** The cap when all of it goes back: the invoice's, when nothing else is paid of it. */
const allOf = ({ cap, invoice, own, whole }: Refunding): bigint =>
  own === invoice?.paidMinor ? whole : cap.base;

/** What is left of the cash per currency, what is given, and whether it is within that. */
function held({ cap, lines }: Refunding) {
  const given = new Map<Currency, bigint>();
  for (const l of lines) given.set(l.currency, (given.get(l.currency) ?? 0n) + l.amount);
  const left = [...cap.perCurrency].map(([currency, amount]) => ({ currency, amount }));
  const fits = [...given].every(([c, amount]) => amount <= (cap.perCurrency.get(c) ?? 0n));
  return { left, given, fits };
}

/** Exactly the cash that is left, currency by currency. */
function allLeft(refunding: Refunding): boolean {
  const { left, given, fits } = held(refunding);
  return refunding.cap.exact && fits && left.every((l) => given.get(l.currency) === l.amount);
}

/**
 * What an offline refund, in the invoice's currency or in others, uses of `cap` (base minor units),
 * or null when it gives back more than is left. The cash is already in the patient's hand, so its
 * worth at the give rate, which moves away from what was paid as soon as the rates are split or
 * change, neither refuses it nor sizes it:
 * * all that is left goes back: all of the cap (of the invoice's, when nothing else is paid of it);
 * * in the invoice's currency (as the device offers it): never above `mostOf`, however little that
 *   is worth now; its share of it;
 * * money paid in one other currency only, given back in it: never above what is left in it (unless
 *   credit paid a part: the cash is then not all of it); its share of that;
 * * each currency within what is left in it: its share of their worth, all at the same rates;
 * * else, a refund in another currency: its worth, within the cap.
 */
function useOf(refunding: Refunding): bigint | null {
  const { cap, invoice, lines, own, total } = refunding;
  if (cap.base <= 0n || (invoice && own <= 0n)) return null;
  const all = allOf(refunding);
  const { left, given, fits } = held(refunding);
  if (allLeft(refunding)) return all;
  const back = sumOf(lines);
  if (invoice && given.has(invoice.currency)) {
    const most = mostOf(refunding);
    if (back > most) return null;
    if (back === own || back === most) return all;
    return shareOf(cap.base, dec(back), dec(back < own ? own : most));
  }
  const paidIn = left.length === 1 ? left[0]?.currency : undefined;
  if (paidIn !== undefined && !cap.credit && given.size === 1 && given.has(paidIn)) {
    if (!fits) return null;
    if (cap.exact) return shareOf(cap.base, dec(back), dec(sumOf(left)));
  }
  if (cap.exact && fits) {
    const part = worthOf(lines, refunding.worth);
    const paid = worthOf(left, refunding.worth);
    // A currency paid earlier has no rate now: the lines' own worth, within the cap.
    if (part === null || paid === null) return total < cap.base ? total : cap.base - 1n;
    return shareOf(cap.base, part, paid);
  }
  if (total <= 0n || total > cap.base) return null;
  return total === cap.base ? all : total;
}

/**
 * What the invoice's paid amount falls by when an offline refund uses `used` of its cap: what was
 * handed over when that is in the invoice's currency, else in proportion (`dropShare`).
 */
function paidDropOf(refunding: Refunding, used: bigint): bigint {
  const { cap, invoice, lines, own, whole } = refunding;
  if (!invoice || whole <= 0n) return 0n;
  if (used === whole) return invoice.paidMinor;
  if (used === cap.base) return own;
  const share = dropShare(own, used, cap.base);
  if (lines.some((l) => l.currency !== invoice.currency)) return share;
  const back = sumOf(lines);
  if (back <= own) return back;
  // Cash above what the invoice was paid: no more stays paid than the cash that is left.
  const over = own + back - mostOf(refunding);
  return over > share ? over : share;
}

/** What an offline refund uses of its cap, and what the invoice's paid amount falls by. */
export interface OfflineUse {
  used: bigint;
  paidDrop: bigint;
}

const onePart = (refunding: Refunding): OfflineUse | null => {
  const used = useOf(refunding);
  return used === null ? null : { used, paidDrop: paidDropOf(refunding, used) };
};

/**
 * `useOf`, for lines in the invoice's currency and in others together too: the invoice's first,
 * then the others of what those leave, so neither hides behind the worth of the other. Null: more
 * than is left.
 */
export function offlineUse(refunding: Refunding): OfflineUse | null {
  const { cap, invoice, lines, own, whole } = refunding;
  const mine = lines.filter((l) => l.currency === invoice?.currency);
  const others = lines.filter((l) => l.currency !== invoice?.currency);
  if (!invoice || mine.length === 0 || others.length === 0 || allLeft(refunding)) {
    return onePart(refunding);
  }
  const first = onePart({ ...refunding, lines: mine });
  const worth = worthOf(others, refunding.worth);
  if (first === null || worth === null) return null;
  const cash = (cap.perCurrency.get(invoice.currency) ?? 0n) - sumOf(mine);
  const perCurrency = new Map(cap.perCurrency);
  if (cash > 0n) perCurrency.set(invoice.currency, cash);
  else perCurrency.delete(invoice.currency);
  const second = onePart({
    ...refunding,
    cap: {
      ...cap,
      base: cap.base > first.used ? cap.base - first.used : 0n,
      perCurrency,
      exact: cap.exact && cash >= 0n,
    },
    whole: whole - first.used,
    invoice: { ...invoice, paidMinor: invoice.paidMinor - first.paidDrop },
    own: own - first.paidDrop,
    lines: others,
    total: toMinor(worth),
  });
  return second && { used: first.used + second.used, paidDrop: first.paidDrop + second.paidDrop };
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
