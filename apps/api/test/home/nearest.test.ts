// Which appointment to move the home page dates (spec A-13 criterion 31): over several branches too.
import { describe, expect, it } from 'vitest';
import { nearestOf } from '../../src/modules/home/home-waiting.ts';

const on = (n: number, past = false) => ({ at: new Date(Date.UTC(2029, 0, n)), past });

describe('the nearest appointment to move', () => {
  it('is the first to come, whatever was missed before', () => {
    expect(nearestOf([on(20), on(12), on(3, true)])).toEqual(on(12).at);
  });
  it('is a number in a shift that has begun: the list still counts it as to come', () => {
    expect(nearestOf([on(11), on(9), on(10, true)])).toEqual(on(9).at);
  });
  it('is the last one missed when none is to come', () => {
    expect(nearestOf([on(3, true), on(8, true)])).toEqual(on(8).at);
    expect(nearestOf([])).toBeNull();
  });
});
