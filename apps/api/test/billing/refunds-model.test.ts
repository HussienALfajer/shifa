// Spec A-06 criterion 20 (audit BIL-1, second correctness look): refunds given offline against a
// small model of what the patient paid, over random sequences. The payments come from the real
// calculator (`computePayment`), so the cash is not what the invoice says it was paid: change is
// rounded either way, goes out in another currency or to credit, credit pays a part, several
// receipts at different rates pay an invoice and one receipt pays several. The model below keeps
// only cash in, cash out and what the invoices were paid, and never asks refunds-use.ts.
import { type Currency, computePayment, dec, type RateTable, toBase, toMinor } from '@shifa/money';
import { describe, expect, it } from 'vitest';
import type { Cap } from '../../src/modules/billing/refunds-cap.ts';
import { dropShare, type Given, offlineUse } from '../../src/modules/billing/refunds-use.ts';

const SEQUENCES = 6_000;
const ALL: readonly Currency[] = ['SYP', 'TRY', 'USD'];
const UNITS = { SYP: 1_000n, TRY: 100n, USD: 100n };
/** The smallest invoice, about two dollars at the dearest rate drawn. */
const FLOOR = { SYP: 80_000n, TRY: 12_000n, USD: 200n };

// A seeded generator of integers only (no floats anywhere here).
let state = 20261226n;
function next(n: bigint): bigint {
  state = (state * 6364136223846793005n + 1442695040888963407n) % 2n ** 64n;
  return (state >> 33n) % n;
}
const chance = (oneIn: bigint) => next(oneIn) === 0n;
const pick = <T>(list: readonly T[]): T => list[Number(next(BigInt(list.length)))] as T;

/** Rates of a moment: the pound anywhere from 50 to 400 a dollar, receive and give split. */
function ratesNow(): RateTable {
  const [syp, tl] = [next(35_000n) + 5_000n, next(4_000n) + 2_000n];
  const split = (r: bigint) => ({
    receive: dec(r).dividedBy(100).toString(),
    give: dec(r - next(r / 50n))
      .dividedBy(100)
      .toString(),
  });
  return { base: 'USD', rates: { SYP: split(syp), TRY: split(tl) } };
}
const worth = (table: RateTable, currency: Currency, amount: bigint) =>
  toBase(table, currency, dec(amount), 'give');

interface Paid {
  /** Cash per currency, change taken off; the worth in base of what was applied; to credit too. */
  net: Map<Currency, bigint>;
  base: bigint;
  credit: boolean;
  toCredit: boolean;
  /** What it applied to each invoice, by its place. */
  parts: bigint[];
}
interface Back {
  lines: Given[];
  used: bigint;
  drop: bigint;
  receipt: number | null;
}
interface Invoice {
  currency: Currency;
  due: bigint;
  paid: bigint;
  backs: Back[];
}
const add = (map: Map<Currency, bigint>, c: Currency, amount: bigint) =>
  map.set(c, (map.get(c) ?? 0n) + amount);

/** One payment of what `invoices` still owe, or of a part of it, oldest first. */
function payment(invoices: Invoice[]): Paid {
  const currency = invoices[0]?.currency ?? 'SYP';
  const due = invoices.reduce((s, i) => s + i.due - i.paid, 0n);
  const table = ratesNow();
  const inBase = toBase(table, currency, dec(due), 'receive');
  const withCredit = chance(6n);
  const tenders = Array.from({ length: Number(next(2n)) + 1 }, () => {
    const c = chance(2n) ? currency : pick(ALL);
    const rate = c === 'USD' ? '1' : (table.rates[c]?.receive ?? '1');
    // From a half of what is owed to a third above it, in whole notes.
    const about = toMinor(
      inBase
        .times(rate)
        .times((next(80n) + 50n).toString())
        .dividedBy(100),
    );
    return { currency: c, minor: (about / UNITS[c] + 1n) * UNITS[c] };
  });
  const credit = withCredit ? toMinor(inBase.dividedBy(3)) : 0n;
  const change = [...new Set([currency, pick(ALL)])].slice(0, Number(next(3n)));
  const r = computePayment({
    invoiceCurrency: currency,
    due,
    tenders: [...tenders, ...(credit > 0n ? [{ currency: 'USD' as const, minor: credit }] : [])],
    rates: table,
    enabled: ALL,
    cashUnits: UNITS,
    change,
    residue: 'rounding',
  });
  const net = new Map<Currency, bigint>();
  for (const t of tenders) add(net, t.currency, t.minor);
  for (const c of r.change) add(net, c.currency, -c.minor);
  let left = r.applied;
  const parts = invoices.map((i) => {
    const part = i.due - i.paid < left ? i.due - i.paid : left;
    left -= part;
    i.paid += part;
    return part;
  });
  return {
    net,
    base:
      r.tenders.reduce((s, t) => s + t.baseEquivalent, 0n) -
      r.change.reduce((s, c) => s + c.baseEquivalent, 0n) -
      (r.rounding?.baseEquivalent ?? 0n) -
      (r.toCredit?.minor ?? 0n),
    credit: credit > 0n,
    toCredit: r.toCredit !== null,
    parts,
  };
}

/** What refunds-cap.ts reads for these receipts and refunds of the invoice at `at`. */
function capOf(receipts: readonly Paid[], at: number, backs: readonly Back[]): Cap {
  const net = new Map<Currency, bigint>();
  let base = 0n;
  for (const r of receipts) {
    const whole = r.parts.reduce((s, p) => s + p, 0n);
    const share = (n: bigint) => (r.parts[at] === whole ? n : (n * (r.parts[at] ?? 0n)) / whole);
    for (const [c, amount] of r.net) add(net, c, share(amount));
    base += share(r.base);
  }
  const given = new Map<Currency, bigint>();
  for (const b of backs) for (const l of b.lines) add(given, l.currency, l.amount);
  const credit = receipts.some((r) => r.credit);
  let exact = !credit && !receipts.some((r) => r.toCredit);
  if ([...given.keys()].some((c) => !net.has(c))) exact = false;
  const perCurrency = new Map<Currency, bigint>();
  for (const [c, amount] of net) {
    const left = amount - (given.get(c) ?? 0n);
    if (left > 0n) perCurrency.set(c, left);
    if (left < 0n) exact = false;
  }
  base -= backs.reduce((s, b) => s + b.used, 0n);
  return { base: base > 0n ? base : 0n, perCurrency, exact, credit };
}

const least = (a: bigint, b: bigint) => (a < b ? a : b);
const most = (a: bigint, b: bigint) => (a > b ? a : b);

class Sequence {
  readonly invoices: Invoice[];
  readonly receipts: Paid[] = [];
  /** Offline refunds in the invoice's currency that lowered it by exactly their cash. */
  exactly = 0;

  constructor() {
    const currency = pick(ALL);
    this.invoices = Array.from({ length: chance(3n) ? Number(next(2n)) + 2 : 1 }, () => ({
      currency,
      due: FLOOR[currency] + next(FLOOR[currency] * 20n),
      paid: 0n,
      backs: [],
    }));
    for (let n = next(3n) + 1n; n > 0n && this.invoices.some((i) => i.paid < i.due); n -= 1n) {
      this.receipts.push(payment(this.invoices));
    }
  }

  /** The receipts that paid the invoice at `at`, and what they put on it. */
  of(at: number) {
    const receipts = this.receipts.filter((r) => (r.parts[at] ?? 0n) > 0n);
    return { receipts, applied: receipts.reduce((s, r) => s + (r.parts[at] ?? 0n), 0n) };
  }

  /** The caps and the invoice's own money left of them; of a receipt when `receipt` names one. */
  read(at: number, receipt: number | null) {
    const inv = this.invoices[at];
    if (inv === undefined) throw new Error('no such invoice');
    const { receipts } = this.of(at);
    const whole = capOf(receipts, at, inv.backs);
    const row = receipt === null || receipts.length === 1 ? undefined : receipts[receipt];
    if (row === undefined) return { inv, whole, cap: whole, own: inv.paid };
    const named = inv.backs.filter((b) => b.receipt === receipt);
    const mine = capOf([row], at, named);
    const base = least(mine.base, whole.base);
    const unnamed = inv.backs.some((b) => b.receipt === null);
    const kept = (row.parts[at] ?? 0n) - named.reduce((s, b) => s + b.drop, 0n);
    return {
      inv,
      whole,
      cap: { ...mine, base, exact: mine.exact && !unnamed && base === mine.base },
      own: least(most(kept, 0n), inv.paid),
    };
  }

  /** One refund given offline, at the rates of its moment; whether it was taken. */
  give(at: number, lines: Given[], receipt: number | null = null): boolean {
    const { inv, whole, cap, own } = this.read(at, receipt);
    const table = ratesNow();
    const made = offlineUse({
      cap,
      whole: whole.base,
      own,
      invoice: { currency: inv.currency, paidMinor: inv.paid },
      lines,
      total: lines.reduce((s, l) => s + toMinor(worth(table, l.currency, l.amount)), 0n),
      worth: (g) => worth(table, g.currency, g.amount),
    });
    if (made === null) return false;
    const { used, paidDrop: drop } = made;
    expect(used >= 0n && used <= whole.base && drop >= 0n && drop <= inv.paid).toBe(true);
    if (lines.every((l) => l.currency === inv.currency)) {
      // In the invoice's currency it owes again exactly what was handed back; the last of the cash,
      // which the change's rounding left a little under or over what was due, settles all of it.
      const back = lines.reduce((sum, l) => sum + l.amount, 0n);
      const [last, ...more] = cap.perCurrency;
      const allCash =
        cap.exact && more.length === 0 && last?.[0] === inv.currency && last[1] === back;
      if (allCash) expect(drop).toBe(own);
      else if (back <= own) expect(drop).toBe(back);
      if (!allCash && back <= own) this.exactly += 1;
    }
    inv.paid -= drop;
    inv.backs.push({ lines, used, drop, receipt });
    return true;
  }

  /** An online refund: by its worth, within the cap, in whatever currency. */
  online(at: number, currency: Currency, amount: bigint): void {
    const { inv, whole } = this.read(at, null);
    const used = toMinor(worth(ratesNow(), currency, amount));
    if (used <= 0n || used >= whole.base) return;
    const drop = dropShare(inv.paid, used, whole.base);
    inv.paid -= drop;
    inv.backs.push({ lines: [{ currency, amount }], used, drop, receipt: null });
  }
}

/** Cash given back on the invoice in `currency`. */
const backIn = (inv: Invoice, currency: Currency) =>
  inv.backs
    .flatMap((b) => b.lines)
    .reduce((s, l) => s + (l.currency === currency ? l.amount : 0n), 0n);

describe('property: refunds given offline against what was really paid', () => {
  const seen = {
    invoices: 0,
    taken: 0,
    refused: 0,
    full: 0,
    asTaken: 0,
    rounded: 0,
    shared: 0,
    mixed: 0,
    exactly: 0,
  };

  it('never gives back more than was paid, never refuses a right one, and closes to zero', () => {
    for (let i = 0; i < SEQUENCES; i += 1) {
      const s = new Sequence();
      if (s.receipts.some((r) => r.parts.filter((p) => p > 0n).length > 1)) seen.shared += 1;
      for (const [at, inv] of s.invoices.entries()) {
        const { receipts, applied } = s.of(at);
        const first = capOf(receipts, at, []);
        // Less than half a cent of it paid is nothing to give back.
        if (first.base === 0n) continue;
        seen.invoices += 1;
        // The cash paid in one currency only: at most this goes back in it (none when credit paid).
        const [sole, ...more] = first.perCurrency;
        const only = more.length === 0 && !first.credit ? sole : undefined;
        // In the invoice's currency, for each receipt: what it put on the invoice, or its cash when
        // the change's rounding took a little more. Not cash whose change went out in another
        // currency, or to credit.
        const cashOf = (cap: Cap) => (cap.exact ? (cap.perCurrency.get(inv.currency) ?? 0n) : 0n);
        const cash = cashOf(first);
        const limit = receipts.reduce(
          (sum, r) => sum + most(r.parts[at] ?? 0n, cashOf(capOf([r], at, []))),
          0n,
        );
        if (first.exact && more.length === 0 && cash > 0n && cash !== applied) seen.rounded += 1;
        const count = (taken: boolean) => {
          if (taken) seen.taken += 1;
          else seen.refused += 1;
          expect(backIn(inv, inv.currency) <= limit).toBe(true);
          if (only) expect(backIn(inv, only[0]) <= most(only[1], limitOf(only[0]))).toBe(true);
          return taken;
        };
        const limitOf = (c: Currency) => (c === inv.currency ? limit : 0n);

        // The cash as it was taken, which the change's rounding made more or less than was due.
        if (first.exact && more.length === 0 && cash > 0n && chance(5n)) {
          const amount = cash > applied ? cash - next(cash - applied) : cash;
          expect(count(s.give(at, [{ currency: inv.currency, amount }]))).toBe(true);
          if (amount === cash) expect(inv.paid).toBe(0n);
          seen.asTaken += 1;
        }
        for (let n = next(6n); n > 0n && inv.paid > 0n; n -= 1n) {
          const kind = next(7n);
          const mine = (amount: bigint) => [{ currency: inv.currency, amount }];
          const other = (c: Currency) => ({ currency: c, amount: next(FLOOR[c] * 10n) + 1n });
          const receipt = Number(next(BigInt(receipts.length)));
          const { own: named, cap } = s.read(at, receipt);
          if (kind <= 1n) {
            expect(count(s.give(at, mine(next(inv.paid) + 1n)))).toBe(true);
          } else if (kind === 2n && named > 0n && cap.base > 0n) {
            expect(count(s.give(at, mine(next(named) + 1n), receipt))).toBe(true);
          } else if (kind === 3n) {
            const over = most(limit - backIn(inv, inv.currency), inv.paid) + next(500_000n) + 1n;
            expect(count(s.give(at, mine(over)))).toBe(false);
          } else if (kind === 4n) {
            count(s.give(at, [other(pick(ALL))], chance(2n) ? receipt : null));
          } else if (kind === 5n) {
            // Two currencies at once.
            const c = pick(ALL.filter((x) => x !== inv.currency));
            const both = [other(c), ...mine(next(inv.paid) + 1n)];
            if (count(s.give(at, both, chance(2n) ? receipt : null))) seen.mixed += 1;
          } else {
            const c = pick(ALL);
            if (c !== inv.currency && !first.perCurrency.has(c)) s.online(at, c, next(FLOOR[c]));
          }
        }
        // «استرداد» as the device fills it: all the invoice still has.
        if (inv.paid > 0n) {
          // Also from the receipt that is all of it, when the others were given back.
          const last = receipts.findIndex((_, r) => {
            const { own, cap } = s.read(at, r);
            return own === inv.paid && cap.base > 0n;
          });
          const from = last >= 0 && chance(2n) ? last : null;
          expect(count(s.give(at, [{ currency: inv.currency, amount: inv.paid }], from))).toBe(
            true,
          );
          seen.full += 1;
        }
        expect(inv.paid).toBe(0n);
        expect(inv.backs.reduce((sum, b) => sum + b.drop, 0n)).toBe(applied);
        expect(inv.backs.reduce((sum, b) => sum + b.used, 0n)).toBe(first.base);
        for (const currency of ALL) {
          expect(count(s.give(at, [{ currency, amount: 1n + next(FLOOR[currency]) }]))).toBe(false);
        }
      }
      seen.exactly += s.exactly;
    }
    // The hard payments were really among them.
    expect(seen.rounded).toBeGreaterThan(300);
    expect(seen.shared).toBeGreaterThan(1_000);
    expect(seen.mixed).toBeGreaterThan(300);
    expect(seen.exactly).toBeGreaterThan(5_000);
    expect(seen.taken).toBeGreaterThan(10_000);
  });

  // What is built today, for the owner (OD-309), not what is right: a part refunded ONLINE in the
  // invoice's currency lowers the invoice by its worth now (`dropShare`), not by what was handed
  // back. After the pound fell, the invoice still counts as paid what already went back, and the
  // offline refund of all of it gives it a second time. Answered as recommended, `over` is 0.
  it('today: after an online part refund and a fallen rate, more can go back than was paid', () => {
    // 1,500.00 paid at 130; 750.00 back online at 256: 2.93 of 11.54 dollars, so 380.85 of it.
    const table = { base: 'USD', rates: { SYP: { receive: '256', give: '256' } } } as const;
    const mine = (amount: bigint) => ({ currency: 'SYP' as const, amount });
    const used = toMinor(worth(table, 'SYP', 75_000n));
    const paidMinor = 150_000n - dropShare(150_000n, used, 1_154n);
    expect(paidMinor).toBe(111_915n);
    const cap: Cap = {
      base: 1_154n - used,
      perCurrency: new Map([['SYP', 75_000n]]),
      exact: true,
      credit: false,
    };
    const made = offlineUse({
      cap,
      whole: cap.base,
      own: paidMinor,
      invoice: { currency: 'SYP', paidMinor },
      lines: [mine(paidMinor)],
      total: toMinor(worth(table, 'SYP', paidMinor)),
      worth: (g) => worth(table, g.currency, g.amount),
    });
    // 750.00 and 1,119.15 back for 1,500.00.
    expect(made).toEqual({ used: cap.base, paidDrop: paidMinor });

    let [over, within] = [0, 0];
    for (let i = 0; i < 1_000; i += 1) {
      const s = new Sequence();
      for (const [at, inv] of s.invoices.entries()) {
        const { receipts, applied } = s.of(at);
        const first = capOf(receipts, at, []);
        if (first.base === 0n) continue;
        s.online(at, inv.currency, next(inv.paid) + 1n);
        if (inv.backs.length === 0 || inv.paid === 0n) continue;
        expect(s.give(at, [{ currency: inv.currency, amount: inv.paid }])).toBe(true);
        // The base cap still closes to zero, and nothing is taken after it.
        expect(inv.paid).toBe(0n);
        expect(inv.backs.reduce((sum, b) => sum + b.used, 0n)).toBe(first.base);
        expect(s.give(at, [{ currency: inv.currency, amount: 1n }])).toBe(false);
        if (backIn(inv, inv.currency) > applied) over += 1;
        else within += 1;
      }
    }
    expect(over).toBeGreaterThan(100);
    expect(within).toBeGreaterThan(100);
  });
});
