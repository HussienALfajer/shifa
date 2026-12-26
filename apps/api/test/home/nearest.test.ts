// Which appointment to move the home page dates (spec A-13 criterion 31): over several branches too.
import { describe, expect, it } from 'vitest';
import { nearestOf } from '../../src/modules/home/home-waiting.ts';

const day = (n: number) => new Date(Date.UTC(2029, 0, n));

describe('the nearest appointment to move', () => {
  it('is the first to come, whatever was missed before', () => {
    expect(nearestOf([day(20), day(12), day(3)], day(10))).toEqual(day(12));
  });
  it('is the last one missed when none is to come', () => {
    expect(nearestOf([day(3), day(8)], day(10))).toEqual(day(8));
    expect(nearestOf([], day(10))).toBeNull();
  });
});
