// How a doctor's share is worked out (spec A-12 criteria 16, 21, 45, 46; slice A-12-03), pure and
// exact in bigint minor units:
// * the rule of a collection is the last in force on its day; without one the share is 0;
// * the lab cost is taken off in proportion to what was collected of the line: collecting half of
//   a line takes half of its lab cost off, by the rule's mode (off, in full, a percentage of it),
//   and never more than was collected;
// * lab cost and share are each rounded once, half away from zero, so giving back a whole
//   collection takes back exactly what it gave;
// * what is given back is taken from the line's last collections (first from the receipt the refund
//   names), each part at the rule of the day it was collected.
import type { LabMode } from '@shifa/contracts';
import { Decimal, dec } from '@shifa/money';
import { shareByWeight } from './shares.ts';

/** A commission rule as the share needs it. */
export interface ShareRule {
  id: string;
  effectiveFrom: string;
  pct: string;
  labMode: LabMode;
  labPct: string | null;
}

/** The rule in force on `day`, of rules in any order. */
export function ruleOn<R extends { effectiveFrom: string }>(
  rules: readonly R[],
  day: string,
): R | null {
  let found: R | null = null;
  for (const r of rules) {
    if (r.effectiveFrom <= day && (found === null || r.effectiveFrom > found.effectiveFrom)) {
      found = r;
    }
  }
  return found;
}

const rounded = (n: Decimal): bigint =>
  BigInt(n.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));

export interface Shared {
  lab: bigint;
  share: bigint;
}

/**
 * What `base` (collected, in the base currency; negative when given back) leaves the doctor.
 * `net` is the whole line after discounts and `labCost` its lab cost, both in the invoice's currency.
 */
export function shareOf(
  base: bigint,
  { net, labCost }: { net: bigint; labCost: bigint },
  rule: ShareRule | null,
): Shared {
  if (rule === null) return { lab: 0n, share: 0n };
  let lab = 0n;
  if (rule.labMode !== 'off' && labCost > 0n && net > 0n) {
    const part = rule.labMode === 'percent' ? dec(rule.labPct ?? '0').div(100) : dec('1');
    const ratio = Decimal.min(dec('1'), dec(labCost).mul(part).div(dec(net)));
    lab = rounded(dec(base).mul(ratio));
  }
  return {
    lab,
    share: rounded(
      dec(base - lab)
        .mul(dec(rule.pct))
        .div(100),
    ),
  };
}

/** One allocation of an invoice line, in the order it happened. */
export interface Allocated {
  allocationId: string;
  receiptId: string;
  /** The doctor it was collected for, or is given back by. */
  doctor: string;
  /** The receipt a refund names, if it does. */
  refunds: string | null;
  day: string;
  /** In the invoice's currency, negative when given back. */
  own: bigint;
}

/** A part of what was given back, and the collection it came from. */
export interface GivenBack {
  /** The collection's own allocation and day; null: nothing collected was left to take it from. */
  from: { allocationId: string; day: string } | null;
  /** Positive. */
  own: bigint;
}

/** What each refund of one line took back, by its allocation: of what its doctor collected on it. */
export function givenBack(history: readonly Allocated[]): Map<string, GivenBack[]> {
  const held: (Pick<Allocated, 'receiptId' | 'doctor' | 'allocationId' | 'day'> & {
    left: bigint;
  })[] = [];
  const out = new Map<string, GivenBack[]>();
  for (const a of history) {
    if (a.own > 0n) {
      held.push({
        receiptId: a.receiptId,
        doctor: a.doctor,
        allocationId: a.allocationId,
        day: a.day,
        left: a.own,
      });
      continue;
    }
    let left = -a.own;
    const parts: GivenBack[] = [];
    const own = held.filter((h) => h.doctor === a.doctor);
    const named = own.filter((h) => h.receiptId === a.refunds);
    const others = own.filter((h) => h.receiptId !== a.refunds);
    for (const h of [...named.reverse(), ...others.reverse()]) {
      if (left === 0n) break;
      if (h.left === 0n) continue;
      const take = h.left < left ? h.left : left;
      h.left -= take;
      left -= take;
      parts.push({ from: { allocationId: h.allocationId, day: h.day }, own: take });
    }
    if (left > 0n) parts.push({ from: null, own: left });
    out.set(a.allocationId, parts);
  }
  return out;
}

/** `total` split by the parts of what was given back; the parts add up to it exactly. */
export const splitBy = (total: bigint, parts: readonly GivenBack[]): bigint[] =>
  shareByWeight(
    total,
    parts.map((p) => p.own),
  );

export interface PayoutAsk {
  /** What is left to pay, in the base currency. */
  left: bigint;
  /** Units of the currency per base unit, at the give rate. */
  rate: string;
  /** The cash unit in minor units (1: exactly). */
  unit: bigint;
  /** Minor units of the currency; null: all that is left. */
  amount: bigint | null;
}

export interface PayoutParts {
  rounded: bigint;
  base: bigint;
  fraction: bigint;
  closes: boolean;
}

const toUnit = (n: Decimal, unit: bigint): bigint => rounded(n.div(dec(unit))) * unit;

/**
 * A payment as it would be made; null when it is nothing or above what is left. It closes the
 * statement when it is all that is left in the currency's notes, or when what would remain is less
 * than they can pay; `fraction` is that rest: + kept by the clinic, − added by it.
 */
export function payoutParts({ left, rate, unit, amount }: PayoutAsk): PayoutParts | null {
  const inCurrency = (base: bigint) => toUnit(dec(base).mul(dec(rate)), unit);
  const paid = amount === null ? inCurrency(left) : toUnit(dec(amount), unit);
  if (left <= 0n || paid <= 0n) return null;
  const base = rounded(dec(paid).div(dec(rate)));
  const rest = left - base;
  // The rest alone does not tell: `base` is rounded to whole cents, which can push it past half a
  // note, and paying everything must never be refused or leave some.
  const closes = paid === inCurrency(left) || inCurrency(rest) === 0n;
  if (rest < 0n && !closes) return null;
  return { rounded: paid, base, fraction: closes ? rest : 0n, closes };
}

/** Whether the payment asked for is less than the smallest note. */
export const underUnit = ({ left, rate, unit, amount }: PayoutAsk): boolean =>
  left > 0n && toUnit(amount === null ? dec(left).mul(dec(rate)) : dec(amount), unit) <= 0n;

/** Whether an amount can be paid in notes of `unit`. */
export const inUnits = (amount: bigint, unit: bigint): boolean => amount % unit === 0n;
