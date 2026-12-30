// The arithmetic of a doctor's share and of paying it, without a database (spec A-12 criteria 16, 20,
// 21, 45, 46; slice A-12-03).
import { describe, expect, it } from 'vitest';
import {
  type Allocated,
  givenBack,
  inUnits,
  payoutParts,
  ruleOn,
  type ShareRule,
  shareOf,
  splitBy,
  underUnit,
} from '../../src/modules/reports/statement-math.ts';
import { randomOf } from './random.ts';

const rule = (over: Partial<ShareRule> = {}): ShareRule => ({
  id: 'r',
  effectiveFrom: '2026-01-01',
  pct: '40',
  labMode: 'full',
  labPct: null,
  ...over,
});

describe('the rule of a day', () => {
  const rules = ['2026-03-10', '2026-01-01', '2026-03-01'].map((effectiveFrom) =>
    rule({ id: effectiveFrom, effectiveFrom }),
  );
  it.each([
    ['2025-12-31', undefined],
    ['2026-01-01', '2026-01-01'],
    ['2026-03-09', '2026-03-01'],
    ['2026-03-10', '2026-03-10'],
    ['2027-01-01', '2026-03-10'],
  ])('on %s', (day, id) => {
    expect(ruleOn(rules, day)?.id).toBe(id);
  });
});

describe('a share', () => {
  const line = { net: 10_000n, labCost: 3_000n };
  it('takes the lab cost off by the rule’s mode, in proportion to what was collected', () => {
    // 100 with a cost of 30: 70 × 40 %.
    expect(shareOf(10_000n, line, rule())).toEqual({ lab: 3_000n, share: 2_800n });
    expect(shareOf(5_000n, line, rule())).toEqual({ lab: 1_500n, share: 1_400n });
    expect(shareOf(5_000n, line, rule({ labMode: 'off' }))).toEqual({ lab: 0n, share: 2_000n });
    // Half of the cost only: 5,000 − 750 = 4,250 × 40 %.
    const half = rule({ labMode: 'percent', labPct: '50' });
    expect(shareOf(5_000n, line, half)).toEqual({ lab: 750n, share: 1_700n });
    expect(shareOf(5_000n, line, null)).toEqual({ lab: 0n, share: 0n });
  });

  it('never takes off more than was collected', () => {
    const dear = { net: 10_000n, labCost: 25_000n };
    expect(shareOf(4_000n, dear, rule())).toEqual({ lab: 4_000n, share: 0n });
  });

  it('a line of nothing has no cost to divide', () => {
    expect(shareOf(0n, { net: 0n, labCost: 500n }, rule())).toEqual({ lab: 0n, share: 0n });
  });

  it('giving back a whole collection takes back exactly what it gave', () => {
    const { below } = randomOf(12);
    for (let i = 0; i < 500; i += 1) {
      const net = BigInt(1 + below(100_000));
      const labCost = BigInt(below(120_000));
      const base = BigInt(1 + below(100_000));
      const r = rule({ pct: String(below(101)), labMode: 'percent', labPct: '33.3' });
      const gave = shareOf(base, { net, labCost }, r);
      const back = shareOf(-base, { net, labCost }, r);
      expect([back.lab + gave.lab, back.share + gave.share]).toEqual([0n, 0n]);
    }
  });
});

describe('what a refund gives back', () => {
  const row = (id: string, day: string, own: bigint, refunds: string | null = null): Allocated => ({
    allocationId: id,
    receiptId: `of-${id}`,
    doctor: 'd',
    refunds,
    day,
    own,
  });
  it('the last collections first, unless it names a receipt', () => {
    const history = [row('a', '2026-01-05', 100n), row('b', '2026-02-05', 50n)];
    expect(givenBack([...history, row('x', '2026-03-01', -70n)]).get('x')).toEqual([
      { from: { allocationId: 'b', day: '2026-02-05' }, own: 50n },
      { from: { allocationId: 'a', day: '2026-01-05' }, own: 20n },
    ]);
    expect(givenBack([...history, row('x', '2026-03-01', -70n, 'of-a')]).get('x')).toEqual([
      { from: { allocationId: 'a', day: '2026-01-05' }, own: 70n },
    ]);
  });

  it('nothing is given back twice', () => {
    const found = givenBack([
      row('a', '2026-01-05', 100n),
      row('x', '2026-02-01', -60n),
      row('y', '2026-02-02', -60n),
    ]);
    expect(found.get('y')).toEqual([
      { from: { allocationId: 'a', day: '2026-01-05' }, own: 40n },
      { from: null, own: 20n },
    ]);
  });

  it('is split into parts that add up to it', () => {
    const parts = [1n, 1n, 1n].map((own) => ({ from: null, own }));
    const split = splitBy(-100n, parts);
    expect(split.reduce((n, x) => n + x, 0n)).toBe(-100n);
    expect(split).toHaveLength(3);
  });
});

describe('a payment', () => {
  const syp = { rate: '128', unit: 1_000n };
  it('of all that is left closes it, with what the notes leave out', () => {
    expect(payoutParts({ left: 4_400n, ...syp, amount: null })).toEqual({
      rounded: 563_000n,
      base: 4_398n,
      fraction: 2n,
      closes: true,
    });
  });

  it('of all that is left closes it where the cents or half a note would not', () => {
    const all = (left: bigint, at: { rate: string; unit: bigint } = syp) => {
      const { rounded, base, fraction, closes } = payoutParts({ left, ...at, amount: null }) ?? {};
      return [rounded, base, fraction, closes];
    };
    // 44.02 × 128 = 5,634.56 → 5,630 = 43.98; 44.18 × 128 = 5,655.04 → 5,660 = 44.22.
    expect(all(4_402n)).toEqual([563_000n, 4_398n, 4n, true]);
    expect(all(4_418n)).toEqual([566_000n, 4_422n, -4n, true]);
    // The base currency itself, at exactly half a note.
    expect(all(1_250n, { rate: '1', unit: 500n })).toEqual([1_500n, 1_500n, -250n, true]);
    // The same amount sent back pays the same.
    expect(payoutParts({ left: 4_418n, ...syp, amount: 566_000n })).toMatchObject({ closes: true });
    expect(underUnit({ left: 3n, ...syp, amount: null })).toBe(true);
    expect(underUnit({ left: 4_400n, ...syp, amount: 565_000n })).toBe(false);
  });

  it('of a part leaves the rest, and above it is none', () => {
    expect(payoutParts({ left: 4_400n, ...syp, amount: 123_456n })).toEqual({
      rounded: 123_000n,
      base: 961n,
      fraction: 0n,
      closes: false,
    });
    expect(payoutParts({ left: 4_400n, ...syp, amount: 565_000n })).toBeNull();
    expect(payoutParts({ left: 4_400n, ...syp, amount: 100n })).toBeNull();
    expect(payoutParts({ left: 0n, ...syp, amount: null })).toBeNull();
  });

  it('whatever is paid: what was due is paid, left, or the fraction', () => {
    const { below } = randomOf(7);
    for (let i = 0; i < 500; i += 1) {
      const left = BigInt(1 + below(500_000));
      const unit = [1n, 500n, 1_000n][below(3)] ?? 1n;
      const rate = ['1', '39.5', '128'][below(3)] ?? '1';
      const amount = below(2) === 0 ? null : BigInt(1 + below(50_000_000));
      const p = payoutParts({ left, rate, unit, amount });
      // All that is left is always payable, but for less than half a note, and always closes it.
      if (amount === null) {
        expect(p === null).toBe(underUnit({ left, rate, unit, amount }));
        if (p) expect(p.closes).toBe(true);
      }
      if (!p) continue;
      expect(inUnits(p.rounded, unit)).toBe(true);
      expect(p.rounded > 0n).toBe(true);
      if (p.closes) expect(p.base + p.fraction).toBe(left);
      else {
        expect(p.fraction).toBe(0n);
        expect(p.base < left).toBe(true);
      }
    }
  });
});
