// What work with no price of the clinic is called (slice B-02-08): by Shifa's ready list, only as far as the
// chart says it.
import { describe, expect, it } from 'vitest';
import { type PlannedUnit, readyNameOf } from '../src/index.ts';

const unit = (
  item: PlannedUnit['values']['item'],
  tooth: number | null,
  detail: string | null = null,
): PlannedUnit => ({ tooth, area: null, values: { item, detail } });

describe('readyNameOf', () => {
  it('names the one ready treatment that fits', () => {
    expect(readyNameOf([unit('veneer', 21, 'porcelain')])).toBe('وجه خزفي');
    expect(readyNameOf([unit('crown', 46, 'zirconia')])).toBe('تاج زيركون');
    const bridge = [35, 36, 37].map((tooth) => unit('bridge', tooth, 'metal'));
    expect(readyNameOf(bridge)).toBe('جسر معدني');
  });
  it('of several, says what they have in common and guesses nothing', () => {
    expect(readyNameOf([unit('extracted', 46)])).toBe('قلع');
    expect(readyNameOf([unit('filling', 26, 'composite')])).toBe('حشوة ضوئية');
    expect(readyNameOf([unit('crown', 46)])).toBe('تاج');
    // The first treatment or the second one: the chart does not say.
    expect(readyNameOf([unit('root_canal', 46)])).toBe('معالجة لبّية');
  });
  it('is null where nothing of the list fits', () => {
    expect(readyNameOf([])).toBeNull();
    expect(readyNameOf([unit('caries', 46)])).toBeNull();
  });
});
