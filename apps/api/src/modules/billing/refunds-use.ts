// What a cash refund uses of its cap, and what the difference to its lines' worth is (spec A-06
// criteria 20, 48; A-12 criterion 14; audit BIL-1, BIL-8). Pure: refunds-plan.ts reads, this
// decides.
import type { Currency } from '@shifa/money';
import type { Cap } from './refunds-cap.ts';

export interface Given {
  currency: Currency;
  amount: bigint;
}

const sumOf = (lines: readonly Given[]) => lines.reduce((s, l) => s + l.amount, 0n);

/**
 * What an offline refund uses of `cap` (base minor units), or null when there is nothing left for
 * it. The cash is already in the patient's hand, so its worth at the give rate, which is above
 * what was paid as soon as the rates are split or moved, never refuses it: it is taken when each
 * currency is within what was paid in it and not yet given back (when the cap knows that by
 * currency alone, `exact`), or when it is all in the
 * invoice's currency (as the device offers it) and within what the invoice has paid. It uses at
 * most the cap, and all of it when all that was paid goes back.
 */
export function offlineUse(input: {
  cap: Cap;
  /** The invoice's cap, which `cap` (a receipt's) may be a part of; and what it has paid. */
  whole: bigint;
  invoice: { currency: Currency; paidMinor: bigint } | null;
  lines: readonly Given[];
  /** The lines' worth in base at the give rates. */
  total: bigint;
}): bigint | null {
  const { cap, whole, invoice, lines, total } = input;
  if (cap.base <= 0n || total <= 0n) return null;
  const given = new Map<Currency, bigint>();
  for (const l of lines) given.set(l.currency, (given.get(l.currency) ?? 0n) + l.amount);
  const paid = [...cap.perCurrency];
  const within =
    cap.exact && [...given].every(([c, amount]) => amount <= (cap.perCurrency.get(c) ?? 0n));
  const all = within && paid.every(([c, amount]) => given.get(c) === amount);
  // The part of what the invoice has paid that this cap stands for, raised to a minor unit.
  const own =
    invoice && whole > 0n && lines.every((l) => l.currency === invoice.currency)
      ? (invoice.paidMinor * cap.base + whole - 1n) / whole
      : 0n;
  const back = sumOf(lines);
  if (all || (own > 0n && back === own)) return cap.base;
  if (total <= cap.base) return total;
  return within || back <= own ? cap.base : null;
}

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
