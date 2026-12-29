// The money of a plan (spec B-02a criteria 6–9): totals by currency, choices, and a property test that
// the parts of a discount add up exactly in each currency.
import { CURRENCIES, dec } from '@shifa/money';
import { describe, expect, it } from 'vitest';
import {
  askedTotal,
  counted,
  discountShareOf,
  isAsked,
  netOf,
  ownNetOf,
  type PricedItem,
  spread,
  type TotalDiscount,
  totalsOf,
} from '../src/index.ts';

const item = (id: string, more: Partial<PricedItem> = {}): PricedItem => ({
  id,
  currency: 'USD',
  unitPrice: 10_000n,
  count: 1,
  discount: null,
  part: 0n,
  choice: null,
  state: 'draft',
  ...more,
});
const withParts = (items: readonly PricedItem[], discounts: readonly TotalDiscount[]) => {
  const parts = spread(items, discounts);
  return items.map((i) => ({ ...i, part: i.part + (parts.get(i.id) ?? 0n) }));
};

describe('amounts', () => {
  it('takes the own discount off unit times count', () => {
    const bridge = item('b', { unitPrice: 12_000n, count: 3 });
    expect(ownNetOf(bridge)).toBe(36_000n);
    expect(ownNetOf({ ...bridge, discount: { kind: 'percent', value: '10' } })).toBe(32_400n);
    expect(ownNetOf({ ...bridge, discount: { kind: 'amount', value: '500' } })).toBe(35_500n);
  });

  it('is never less than nothing when the list went below the discount', () => {
    expect(ownNetOf(item('a', { discount: { kind: 'amount', value: '99999' } }))).toBe(0n);
  });

  it('counts the taken choice, until then the recommended one', () => {
    const choice = (recommended: boolean) => ({ groupId: 'g', recommended });
    const implant = item('implant', { choice: choice(true) });
    const bridge = item('bridge', { choice: choice(false) });
    const ids = (items: readonly PricedItem[]) => counted(items).map((i) => i.id);
    expect(ids([bridge, implant])).toEqual(['implant']);
    expect(ids([{ ...bridge, state: 'accepted' }, implant])).toEqual(['bridge']);
    expect(ids([bridge, { ...implant, state: 'impossible' }])).toEqual(['bridge']);
    expect(ids([bridge, { ...implant, state: 'declined' }])).toEqual(['bridge']);
    expect(ids([item('x', { state: 'cancelled' }), item('y')])).toEqual(['y']);
  });

  it('makes one total for each currency, never one of two', () => {
    const items = [
      item('crown', { state: 'accepted', unitPrice: 12_000n }),
      item('root', { unitPrice: 6_000n, state: 'offered' }),
      item('fill', { currency: 'TRY', unitPrice: 90_000n, state: 'offered' }),
      item('clean', { currency: 'TRY', unitPrice: 70_000n, state: 'declined' }),
    ];
    expect(totalsOf(items)).toEqual([
      { currency: 'TRY', before: 90_000n, net: 90_000n, accepted: 0n },
      { currency: 'USD', before: 18_000n, net: 18_000n, accepted: 12_000n },
    ]);
  });

  it('shares a discount on the total over what is asked alone', () => {
    const items = [
      item('taken', { state: 'accepted' }),
      item('a', { unitPrice: 6_000n }),
      item('b', { unitPrice: 3_000n }),
      item('lira', { currency: 'TRY' }),
    ];
    const parts = spread(items, [{ currency: 'USD', kind: 'amount', value: '1000' }]);
    expect(Object.fromEntries(parts)).toEqual({ a: 667n, b: 333n });
  });

  it('adds a new discount to the part a treatment has from an offer before', () => {
    const items = [
      item('a', { unitPrice: 6_000n, part: 1_000n }),
      item('b', { unitPrice: 5_000n }),
    ];
    const done = withParts(items, [{ currency: 'USD', kind: 'percent', value: '10' }]);
    expect(done.map((i) => i.part)).toEqual([1_500n, 500n]);
    expect(discountShareOf(items, []).toFixed(2)).toBe('9.09');
  });

  it('gives a choice that does not count the same share of its own price', () => {
    const items = [
      item('implant', { unitPrice: 45_000n, choice: { groupId: 'g', recommended: true } }),
      item('bridge', {
        unitPrice: 12_000n,
        count: 3,
        choice: { groupId: 'g', recommended: false },
      }),
    ];
    const parts = spread(items, [{ currency: 'USD', kind: 'percent', value: '10' }]);
    expect(Object.fromEntries(parts)).toEqual({ implant: 4_500n, bridge: 3_600n });
  });

  it('has nothing to share where nothing is asked in the currency', () => {
    const items = [item('a', { state: 'accepted' })];
    expect(spread(items, [{ currency: 'USD', kind: 'percent', value: '10' }]).size).toBe(0);
    expect(askedTotal(items, 'USD')).toBe(0n);
  });

  it('measures the discounts as an invoice does, before rounding', () => {
    const share = (items: readonly PricedItem[], discounts: readonly TotalDiscount[] = []) =>
      discountShareOf(items, discounts).toString();
    const off = (value: string) => ({ discount: { kind: 'percent', value } as const });
    expect(share([item('a')])).toBe('0');
    expect(share([item('a', { unitPrice: 1_155n, ...off('10') })])).toBe('10');
    expect(share([item('a', off('10')), item('b')])).toBe('10');
    const ten = [{ currency: 'USD', kind: 'percent', value: '10' }] as const;
    expect(share([item('a', off('10'))], ten)).toBe('19');
    // Of the taken nothing is asked any more.
    expect(share([item('a', { ...off('50'), state: 'accepted' }), item('b')])).toBe('0');
    // The choice that does not count may still be taken.
    const choice = (recommended: boolean) => ({ choice: { groupId: 'g', recommended } });
    expect(
      share([item('a', choice(true)), item('b', { ...choice(false), ...off('10') })], ten),
    ).toBe('19');
    // Never one share over two currencies.
    expect(share([item('a', off('10')), item('b', { currency: 'TRY', ...off('5') })])).toBe('10');
  });
});

describe('any plan', () => {
  /** The same mouths on every run. */
  const random = (seed: number) => {
    let s = seed;
    return (most: number) => {
      s = (s * 1_103_515_245 + 12_345) % 2_147_483_648;
      return Math.floor((s / 2_147_483_648) * (most + 1));
    };
  };
  it('keeps every total: the parts add up exactly, none above its treatment', () => {
    for (let seed = 1; seed <= 2_000; seed += 1) {
      const next = random(seed);
      const items = Array.from({ length: next(14) + 1 }, (_, n): PricedItem => {
        const group = next(5);
        const states = ['draft', 'offered', 'accepted', 'declined', 'impossible', 'done'] as const;
        return item(String(n), {
          currency: CURRENCIES[next(2)] ?? 'USD',
          unitPrice: BigInt(next(3) === 0 ? next(9) : next(5_000_000)),
          count: next(3) + 1,
          discount:
            next(2) === 0
              ? { kind: 'percent', value: `${String(next(99))}.${String(next(9))}` }
              : null,
          part: 0n,
          choice: group < 2 ? { groupId: String(group), recommended: next(1) === 0 } : null,
          state: states[next(next(1) === 0 ? 1 : 5)] ?? 'draft',
        });
      });
      const discounts = CURRENCIES.map((currency): TotalDiscount => {
        const whole = askedTotal(items, currency);
        return next(1) === 0
          ? { currency, kind: 'percent', value: String(next(100)) }
          : { currency, kind: 'amount', value: String(next(Number(whole))) };
      });
      const done = withParts(items, discounts);
      const sums = new Set(counted(items).map((i) => i.id));
      for (const { currency, kind, value } of discounts) {
        const whole = askedTotal(items, currency);
        const parts = done
          .filter((i) => sums.has(i.id) && i.currency === currency)
          .reduce((n, i) => n + i.part, 0n);
        const asked =
          kind === 'amount'
            ? BigInt(value)
            : BigInt(dec(whole).times(value).dividedBy(100).toDecimalPlaces(0, 6).toFixed(0));
        expect(parts, `seed ${String(seed)}`).toBe(asked);
      }
      for (const i of done) {
        expect(i.part >= 0n && netOf(i) >= 0n, `seed ${String(seed)}`).toBe(true);
        if (!isAsked(i)) expect(i.part).toBe(0n);
      }
      const totals = totalsOf(done);
      expect(new Set(totals.map((t) => t.currency)).size).toBe(totals.length);
      for (const t of totals) expect(t.net <= t.before && t.accepted <= t.net).toBe(true);
    }
  });
});
