// Slice B-02-08, what another treatment of the list costs for the work that was done (spec B-02b criterion 6):
// counted on its teeth or on its area, and no amount where neither says how many.
import { describe, expect, it } from 'vitest';
import { listed } from '../src/clinical/charging/question.ts';
import { must } from './a03-support.ts';
import { TREATMENTS } from './b02-plans-support.ts';

const of = (per: 'tooth' | 'quadrant' | 'mouth') => {
  const one = must(TREATMENTS[0], 'a treatment');
  return {
    ...one,
    price: { currency: 'USD' as const, minor: '4000' },
    dental: { ...one.dental, per },
  };
};
const amount = (minor: string) => ({ currency: 'USD', minor });

describe('a treatment of the list', () => {
  it('is counted on the teeth of the work', () => {
    expect(listed(of('tooth'), { teeth: [14, 15], area: null })).toMatchObject({
      ...{ count: 2, amount: amount('8000') },
    });
  });
  it('or on its area: four quadrants of a mouth, two of a jaw', () => {
    expect(listed(of('quadrant'), { teeth: [], area: 'mouth' })).toMatchObject({
      ...{ count: 4, amount: amount('16000') },
    });
    expect(listed(of('quadrant'), { teeth: [], area: 'upper' })).toMatchObject({
      ...{ count: 2, amount: amount('8000') },
    });
    expect(listed(of('mouth'), { teeth: [], area: 'mouth' })).toMatchObject({
      ...{ count: 1, amount: amount('4000') },
    });
  });
  it('says no amount where neither says how many: the server counts', () => {
    const one = listed(of('quadrant'), { teeth: [14], area: null });
    expect(one.amount).toBeUndefined();
    expect(one.charge).toEqual({ serviceId: one.key });
  });
});
