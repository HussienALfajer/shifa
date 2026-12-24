// Spec A-11a criteria 10, 54 (slice A-11a-02): the price said before a branch is chosen is one the
// patient pays in every branch, and a type's name is called a first visit by whole words only.
import { describe, expect, it } from 'vitest';
import { feeAcross } from '../../src/modules/public-page/fees.ts';
import { hintOf } from '../../src/modules/public-page/public-site.service.ts';

const prices = (byBranch: [string, bigint][], active = true) =>
  new Map([
    [
      's',
      {
        id: 's',
        name: 'معاينة',
        currency: 'SYP' as const,
        priceMinor: 100n,
        active,
        byBranch: new Map(byBranch),
      },
    ],
  ]);
const amount = (byBranch: [string, bigint][], branches = ['a', 'b']) => {
  const fee = feeAcross(prices(byBranch), 's', branches);
  return fee.kind === 'service' ? fee.amount : null;
};

describe('the price before a branch is chosen', () => {
  it('is the one every branch asks, whatever the list says', () => {
    expect(amount([])).toBe('100');
    expect(
      amount([
        ['a', 150n],
        ['b', 150n],
      ]),
    ).toBe('150');
    expect(amount([['a', 150n]], ['a'])).toBe('150');
    expect(amount([], [])).toBe('100');
  });

  it('is said in the clinic when the branches differ, or the service left the list', () => {
    expect(amount([['a', 150n]])).toBeNull();
    expect(feeAcross(prices([], false), 's', ['a'])).toEqual({ kind: 'at_clinic' });
    expect(feeAcross(prices([]), null, ['a'])).toEqual({ kind: 'at_clinic' });
  });
});

describe('what a type is for', () => {
  it.each([
    ['زيارة أولى', 'first'],
    ['المعاينة الأولى', 'first'],
    ['مريض جديد', 'first'],
    ['مراجعة', 'follow_up'],
    ['معاينة أولاد', null],
    ['تجديد وصفة', null],
  ])('«%s»: %s', (name, hint) => {
    expect(hintOf(name)).toBe(hint);
  });
});
