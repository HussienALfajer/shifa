// Spec A-06 criteria 16, 30 and OD-201 (slice A-06-06): the pure rules that turn a payment into
// what each invoice and each line received, exact in bigint minor units.
// * A line's net due is its total less its share of the invoice discount (the lines' totals less
//   the invoice total), shared by largest remainder so the shares add up exactly.
// * Within an invoice, an amount fills its lines in position order, each up to its net less what
//   earlier receipts gave it.
// * Several invoices are worked out in the oldest invoice's currency: each balance is converted at
//   receive rates (cut to whole minor units), and the amount applied settles them oldest first; a
//   part payment goes back into its invoice's currency, never above its balance.
// * Property: over random payments and invoices, Σ per invoice = applied, Σ per line = each
//   invoice's share, nothing negative, nothing above what is owed, with no drift.
import { type Currency, computePayment, type RateTable } from '@shifa/money';
import { describe, expect, it } from 'vitest';
import {
  allocateToLines,
  balanceIn,
  netOfLines,
  type PlanInvoice,
  spreadOldestFirst,
} from '../../src/modules/billing/payment-rules.ts';

const RATES: RateTable = {
  base: 'USD',
  rates: { SYP: { receive: '130', give: '128' }, TRY: { receive: '40', give: '39.5' } },
};

const inv = (
  id: string,
  currency: Currency,
  lines: bigint[],
  total: bigint,
  paid = 0n,
  linePaid: Record<string, bigint> = {},
): PlanInvoice => ({
  id,
  currency,
  total,
  paid,
  lines: lines.map((t, i) => ({ id: `${id}-${String(i)}`, total: t })),
  linePaid: new Map(Object.entries(linePaid)),
});

describe('netOfLines', () => {
  it('takes nothing off when the invoice has no discount of its own', () => {
    expect([...netOfLines(inv('a', 'SYP', [150000n, 65000n], 215000n)).values()]).toEqual([
      150000n,
      65000n,
    ]);
  });

  it('shares the invoice discount in proportion, exactly', () => {
    // 10% of 2,150.00: 215.00 shared 150.00 and 65.00.
    expect([...netOfLines(inv('a', 'SYP', [150000n, 65000n], 193500n)).values()]).toEqual([
      135000n,
      58500n,
    ]);
  });

  it('gives the units left by the floors to the largest remainders, the first line on a tie', () => {
    // 100 off 1,666: 60.02, 19.98, 19.98 → floors 60, 19, 19 (98); the two units left go to the
    // .98 remainders: shares 60, 20, 20; nets 940, 313, 313.
    const nets = netOfLines(inv('a', 'SYP', [1000n, 333n, 333n], 1566n));
    expect([...nets.values()]).toEqual([940n, 313n, 313n]);
    // One unit over three equal lines goes to the first.
    expect([...netOfLines(inv('b', 'SYP', [100n, 100n, 100n], 299n)).values()]).toEqual([
      99n,
      100n,
      100n,
    ]);
  });
});

describe('allocateToLines', () => {
  it('fills the lines in position order on their net due', () => {
    expect(allocateToLines(inv('a', 'SYP', [1000n, 333n, 333n], 1566n), 1000n)).toEqual([
      { lineId: 'a-0', amount: 940n },
      { lineId: 'a-1', amount: 60n },
    ]);
  });

  it('starts after what earlier receipts gave each line', () => {
    const a = inv('a', 'SYP', [150000n, 65000n], 193500n, 150000n, {
      'a-0': 135000n,
      'a-1': 15000n,
    });
    expect(allocateToLines(a, 43500n)).toEqual([{ lineId: 'a-1', amount: 43500n }]);
  });

  it('allocates nothing for zero and refuses more than the invoice owes', () => {
    expect(allocateToLines(inv('a', 'SYP', [1000n], 1000n), 0n)).toEqual([]);
    expect(() => allocateToLines(inv('a', 'SYP', [1000n], 1000n), 1001n)).toThrow();
  });
});

describe('balanceIn', () => {
  it('converts a balance at receive rates through the base, cut to whole minor units', () => {
    // 1,500.00 SYP ÷ 130 = 11.538… USD → 11.54.
    expect(balanceIn(inv('a', 'SYP', [150000n], 150000n), 'USD', RATES)).toBe(1154n);
    // 200.00 TRY ÷ 40 × 130 = 650.00 SYP.
    expect(balanceIn(inv('a', 'TRY', [20000n], 20000n), 'SYP', RATES)).toBe(65000n);
    expect(balanceIn(inv('a', 'USD', [5000n], 5000n, 1000n), 'USD', RATES)).toBe(4000n);
  });
});

describe('spreadOldestFirst (OD-201)', () => {
  const usd = inv('usd', 'USD', [10000n], 10000n);
  const syp = inv('syp', 'SYP', [150000n], 150000n);

  it('settles the oldest first and gives the next its part in its own currency', () => {
    // Due 100.00 + 11.54 = 111.54 USD; 105.00 applied: the USD invoice in full, 5.00 USD to the
    // SYP invoice = 5.00 × 130 = 650.00 SYP.
    expect(spreadOldestFirst([usd, syp], 10500n, 'USD', RATES)).toEqual([
      { invoiceId: 'usd', appliedIn: 10000n, applied: 10000n },
      { invoiceId: 'syp', appliedIn: 500n, applied: 65000n },
    ]);
  });

  it('settles every balance exactly when the whole due is applied', () => {
    expect(spreadOldestFirst([usd, syp], 11154n, 'USD', RATES)).toEqual([
      { invoiceId: 'usd', appliedIn: 10000n, applied: 10000n },
      { invoiceId: 'syp', appliedIn: 1154n, applied: 150000n },
    ]);
  });

  it('leaves later invoices at zero when the oldest takes everything', () => {
    expect(spreadOldestFirst([usd, syp], 4000n, 'USD', RATES)).toEqual([
      { invoiceId: 'usd', appliedIn: 4000n, applied: 4000n },
      { invoiceId: 'syp', appliedIn: 0n, applied: 0n },
    ]);
  });
});

// A seeded generator of integers only (no floats anywhere in the property test).
function* lcg(seed: bigint): Generator<bigint> {
  let s = seed;
  for (;;) {
    s = (s * 6364136223846793005n + 1442695040888963407n) % 2n ** 64n;
    yield s >> 33n;
  }
}

describe('property: a payment is shared out exactly', () => {
  it('holds for 1,000 random payments over one to three invoices', () => {
    const rnd = lcg(20261213n);
    const next = (n: bigint) => (rnd.next().value as bigint) % n;
    const ALL: Currency[] = ['SYP', 'TRY', 'USD'];
    const pick = () => ALL[Number(next(3n))] ?? 'USD';
    for (let i = 0; i < 1_000; i += 1) {
      const invoices = Array.from({ length: Number(next(3n)) + 1 }, (_, k) => {
        const lines = Array.from({ length: Number(next(4n)) + 1 }, () => next(500_000n) + 1n);
        const sum = lines.reduce((a, b) => a + b, 0n);
        const total = sum - next(sum / 5n + 1n);
        return inv(`i${String(k)}`, pick(), lines, total);
      });
      const currency = invoices[0]?.currency ?? 'USD';
      const due = invoices.reduce((s, x) => s + balanceIn(x, currency, RATES), 0n);
      const tenders = Array.from({ length: Number(next(3n)) + 1 }, () => ({
        currency: pick(),
        minor: next(1_000_000n) + 1n,
      }));
      const result = computePayment({
        invoiceCurrency: currency,
        due,
        tenders,
        rates: RATES,
        enabled: ALL,
        cashUnits: { SYP: 1000n, TRY: 500n, USD: 100n },
        change: [pick()],
        residue: 'rounding',
      });
      const spread = spreadOldestFirst(invoices, result.applied, currency, RATES);
      expect(spread.reduce((s, x) => s + x.appliedIn, 0n)).toBe(result.applied);
      for (const [k, part] of spread.entries()) {
        const x = invoices[k];
        if (!x) throw new Error('invoice missing');
        expect(part.applied >= 0n && part.applied <= x.total - x.paid).toBe(true);
        const lines = allocateToLines(x, part.applied);
        expect(lines.reduce((s, l) => s + l.amount, 0n)).toBe(part.applied);
        expect(lines.every((l) => l.amount > 0n)).toBe(true);
        const nets = netOfLines(x);
        expect([...nets.values()].reduce((a, b) => a + b, 0n)).toBe(x.total);
        for (const l of lines) expect(l.amount <= (nets.get(l.lineId) ?? 0n)).toBe(true);
        // A fully settled invoice takes exactly its balance.
        if (part.appliedIn === balanceIn(x, currency, RATES)) expect(part.applied).toBe(x.total);
      }
    }
  });
});
