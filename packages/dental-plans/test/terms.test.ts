// What the patient is asked again (spec B-02a criterion 11), the order of reading and printing, and
// how long a signature must be.
import { describe, expect, it } from 'vitest';
import { groupsIn, inkOf, isSignature, sameTerms, type Terms } from '../src/index.ts';

const terms: Terms = {
  serviceId: 's1',
  recordIds: ['r1', 'r2'],
  count: 2,
  currency: 'USD',
  unitPrice: 12_000n,
  discount: { kind: 'percent', value: '10' },
  choice: { groupId: 'g', recommended: true },
};

describe('the same terms', () => {
  it('are no new question: the order of the records and what is recommended are no terms', () => {
    const again = {
      ...terms,
      recordIds: ['r2', 'r1'],
      choice: { groupId: 'g', recommended: false },
    };
    expect(sameTerms(terms, again)).toBe(true);
  });
  it.each<[string, Partial<Terms>]>([
    ['treatment', { serviceId: 's2' }],
    ['records', { recordIds: ['r1', 'r3'] }],
    ['count', { count: 3 }],
    ['currency', { currency: 'TRY' }],
    ['price', { unitPrice: 12_001n }],
    ['discount', { discount: { kind: 'percent', value: '5' } }],
    ['no discount', { discount: null }],
    ['choice', { choice: null }],
  ])('another %s is', (_, change) => {
    expect(sameTerms(terms, { ...terms, ...change })).toBe(false);
  });
});

describe('the order of a phase', () => {
  it('keeps the choices for one place together', () => {
    const at = (id: string, phase: number, groupId?: string) => ({
      id,
      phase,
      choice: groupId === undefined ? null : { groupId },
    });
    const all = [at('a', 0), at('implant', 0, 'g'), at('b', 1), at('c', 0), at('bridge', 0, 'g')];
    const ids = groupsIn(all, 0).map((g) => g.map((i) => i.id));
    expect(ids).toEqual([['a'], ['implant', 'bridge'], ['c']]);
    expect(groupsIn(all, 2)).toEqual([]);
  });
});

describe('a signature', () => {
  it('is at least a fifth of the box long, over all its strokes', () => {
    expect(
      inkOf([
        [
          [0, 0],
          [30, 40],
        ],
        [
          [100, 0],
          [100, 10],
        ],
      ]),
    ).toBe(60);
    expect(
      isSignature([
        [
          [0, 0],
          [119, 0],
        ],
      ]),
    ).toBe(false);
    expect(
      isSignature([
        [
          [0, 0],
          [60, 0],
        ],
        [
          [0, 9],
          [60, 9],
        ],
      ]),
    ).toBe(true);
    expect(isSignature([])).toBe(false);
    expect(isSignature([[[5, 5]]])).toBe(false);
  });
});
