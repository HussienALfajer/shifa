// A plan's money on an invoice (spec B-02b): the golden cases of stopping worked by hand (17–21), and
// property tests that no money is lost: what is given back and what is moved add up to what was paid.
import { describe, expect, it } from 'vitest';
import {
  accountOf,
  type CutLine,
  costOf,
  cutLines,
  cutSchedule,
  equalParts,
  lineOfTerms,
  monthlyDates,
  scheduleGap,
  settleLines,
} from '../src/index.ts';

/** Five treatments of 200, 150, 120, 80 and 50 USD, the first two done; paid in the line's order. */
const five = (paid: bigint): CutLine[] => {
  let left = paid;
  return [20_000n, 15_000n, 12_000n, 8_000n, 5_000n].map((net, i) => {
    const held = left < net ? left : net;
    left -= held;
    return { id: `l${String(i + 1)}`, net, units: 1, gone: 0, held };
  });
};
const LAST_THREE = ['l3', 'l4', 'l5'].map((id) => ({ id, units: 1 }));
function stop(paid: bigint) {
  const lines = five(paid);
  const cuts = cutLines(lines, LAST_THREE);
  const reduction = cuts.reduce((n, c) => n + c.amount, 0n);
  const due = 60_000n - reduction;
  const excess = paid > due ? paid - due : 0n;
  const after = lines.map((l) => ({
    id: l.id,
    cost: cuts.some((c) => c.id === l.id) ? 0n : l.net,
    held: l.held,
  }));
  return { reduction, due, excess, ...settleLines(after, excess) };
}

describe('stopping after two of five treatments', () => {
  it('leaves 100 owed when 250 of 350 was paid', () => {
    const now = stop(25_000n);
    expect(now).toEqual({
      ...{ reduction: 25_000n, due: 35_000n, excess: 0n },
      ...{ back: [], moves: [] },
    });
  });
  it('leaves nothing when exactly 350 was paid', () => {
    expect(stop(35_000n)).toMatchObject({ excess: 0n, back: [], moves: [] });
  });
  it('gives 100 back when 450 was paid, from the treatment not done', () => {
    const now = stop(45_000n);
    expect(now).toMatchObject({ excess: 10_000n, moves: [] });
    expect(now.back).toEqual([{ id: 'l3', amount: 10_000n }]);
  });
  it('moves what was paid on what is taken off to what stays, the oldest first', () => {
    // The cashier put 100 on the fourth and 50 on the fifth; the first two hold 50 and nothing.
    const lines = [
      { id: 'l1', cost: 20_000n, held: 5_000n },
      { id: 'l2', cost: 15_000n, held: 0n },
      { id: 'l4', cost: 0n, held: 17_000n },
      { id: 'l5', cost: 0n, held: 5_000n },
    ];
    expect(settleLines(lines, 0n)).toEqual({
      back: [],
      moves: [
        { from: 'l4', to: 'l1', amount: 15_000n },
        { from: 'l4', to: 'l2', amount: 2_000n },
        { from: 'l5', to: 'l2', amount: 5_000n },
      ],
    });
  });
});

describe('units of a line', () => {
  it('takes its share for each unit, the last one the rest', () => {
    const bridge = { id: 'b', net: 10_000n, units: 3, gone: 0, held: 0n };
    const [one] = cutLines([bridge], [{ id: 'b', units: 1 }]);
    expect(one?.amount).toBe(3_333n);
    const [two] = cutLines([{ ...bridge, gone: 1 }], [{ id: 'b', units: 2 }]);
    expect(two?.amount).toBe(6_667n);
    expect(costOf({ ...bridge, gone: 3 })).toBe(0n);
  });
  it('refuses more than there are', () => {
    const line = { id: 'b', net: 10_000n, units: 3, gone: 2, held: 0n };
    expect(() => cutLines([line], [{ id: 'b', units: 2 }])).toThrow(RangeError);
    expect(() => cutLines([line], [{ id: 'x', units: 1 }])).toThrow(RangeError);
  });
  it('costs the agreed unit price, with the same share off, for another count', () => {
    const terms = { unitPrice: 10_000n, count: 3, off: 3_000n };
    expect(lineOfTerms(terms, 3)).toEqual({ gross: 30_000n, off: 3_000n, net: 27_000n });
    expect(lineOfTerms(terms, 4)).toEqual({ gross: 40_000n, off: 4_000n, net: 36_000n });
    expect(lineOfTerms(terms, 2)).toEqual({ gross: 20_000n, off: 2_000n, net: 18_000n });
    expect(lineOfTerms({ unitPrice: 0n, count: 1, off: 0n }, 2).net).toBe(0n);
  });
});

describe('the schedule', () => {
  const rows = ['2027-01-31', '2027-02-28', '2027-03-31'].map((dueDate, i) => ({
    ...{ id: String(i), dueDate, amount: 10_000n },
  }));
  it('loses its last rows, then part of one, the dates as they were', () => {
    expect(cutSchedule(5_000n, rows, 14_000n)).toEqual({
      downPayment: 5_000n,
      rows: [rows[0], { ...rows[1], amount: 6_000n }],
    });
  });
  it('loses the down payment last', () => {
    expect(cutSchedule(5_000n, rows, 32_000n)).toEqual({ downPayment: 3_000n, rows: [] });
    expect(cutSchedule(5_000n, rows, 0n)).toEqual({ downPayment: 5_000n, rows });
  });
  it('says how far it is from the total', () => {
    expect(scheduleGap(35_000n, 5_000n, rows)).toBe(0n);
    expect(scheduleGap(36_000n, 5_000n, rows)).toBe(1_000n);
    expect(scheduleGap(30_000n, 5_000n, rows)).toBe(-5_000n);
  });
  it('falls on the last day of a shorter month, and comes back after it', () => {
    expect(monthlyDates('2026-12-31', 4)).toEqual([
      ...['2026-12-31', '2027-01-31', '2027-02-28', '2027-03-31'],
    ]);
    expect(monthlyDates('2027-11-30', 4)).toEqual([
      ...['2027-11-30', '2027-12-30', '2028-01-30', '2028-02-29'],
    ]);
  });
  it('is split into whole units, the rest on the last', () => {
    expect(equalParts(100_000n, 3, 500n)).toEqual([33_000n, 33_000n, 34_000n]);
    expect(equalParts(10n, 3, 1n)).toEqual([3n, 3n, 4n]);
  });
});

it('tells what was paid ahead from what was done', () => {
  const lines = [
    { cost: 20_000n, held: 20_000n, done: true },
    { cost: 15_000n, held: 5_000n, done: false },
    { cost: 5_000n, held: 0n, done: true },
  ];
  expect(accountOf(lines)).toEqual({
    ...{ invoiced: 40_000n, paid: 25_000n, left: 15_000n, prepaid: 5_000n },
  });
});

/** The same numbers on every run. */
function numbers(seed: number) {
  let s = seed;
  return (max: number) => {
    s = (s * 48_271) % 2_147_483_647;
    return s % max;
  };
}
it('loses no money, whatever was paid and taken off', () => {
  const next = numbers(7);
  for (let round = 0; round < 2_000; round += 1) {
    const lines: CutLine[] = Array.from({ length: 1 + next(6) }, (_, i) => {
      const units = 1 + next(5);
      const net = BigInt(next(90_000));
      return { id: String(i), net, units, gone: 0, held: BigInt(next(Number(net) + 1)) };
    });
    const cuts = lines.flatMap((l) => (next(2) ? [{ id: l.id, units: 1 + next(l.units) }] : []));
    const parts = cutLines(lines, cuts);
    const after = lines.map((l) => {
      const part = parts.find((p) => p.id === l.id);
      return { id: l.id, cost: l.net - (part?.amount ?? 0n), held: l.held };
    });
    const total = (of: (l: (typeof after)[number]) => bigint) =>
      after.reduce((n, l) => n + of(l), 0n);
    const [paid, due] = [total((l) => l.held), total((l) => l.cost)];
    const excess = paid > due ? paid - due : 0n;
    const { back, moves } = settleLines(after, excess);
    expect(back.reduce((n, b) => n + b.amount, 0n)).toBe(excess);
    const now = after.map((l) => ({
      cost: l.cost,
      held:
        l.held -
        back.filter((b) => b.id === l.id).reduce((n, b) => n + b.amount, 0n) -
        moves.filter((m) => m.from === l.id).reduce((n, m) => n + m.amount, 0n) +
        moves.filter((m) => m.to === l.id).reduce((n, m) => n + m.amount, 0n),
    }));
    expect(now.reduce((n, l) => n + l.held, 0n)).toBe(paid - excess);
    expect(now.every((l) => l.held >= 0n && l.held <= l.cost)).toBe(true);
    const amount = BigInt(next(200_000));
    const rows = Array.from({ length: next(6) }, (_, i) => ({
      ...{ id: String(i), dueDate: '2027-01-01', amount: BigInt(1 + next(50_000)) },
    }));
    const whole = amount + rows.reduce((n, r) => n + r.amount, 0n);
    const off = BigInt(next(Number(whole) + 1));
    const cut = cutSchedule(amount, rows, off);
    expect(scheduleGap(whole - off, cut.downPayment, cut.rows)).toBe(0n);
    expect(cut.rows.every((r) => r.amount > 0n)).toBe(true);
  }
});
