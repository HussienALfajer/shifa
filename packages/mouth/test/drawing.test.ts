// B-01a criterion 21: which drawing a device gets.
import { describe, expect, it } from 'vitest';
import { BUDGET, drawingFor, tooSlow } from '../src/drawing.ts';

describe('drawingFor', () => {
  it.each([
    [{ webgl: true, slow: false, wish: null }, 'solid'],
    [{ webgl: true, slow: true, wish: null }, 'flat'],
    [{ webgl: false, slow: false, wish: null }, 'flat'],
    [{ webgl: true, slow: false, wish: 'flat' }, 'flat'],
    [{ webgl: true, slow: true, wish: 'solid' }, 'solid'],
    [{ webgl: false, slow: false, wish: 'solid' }, 'flat'],
  ] as const)('%j is drawn %s', (device, drawing) => {
    expect(drawingFor(device)).toBe(drawing);
  });
  it('leaves the page its part of the 3 seconds and of the 200 milliseconds', () => {
    expect(BUDGET.busy).toBeLessThan(3000);
    expect(BUDGET.frame).toBeLessThan(200);
    expect(tooSlow({ busy: 900, frame: 40 })).toBe(false);
    expect(tooSlow({ busy: 2900, frame: 40 })).toBe(true);
    expect(tooSlow({ busy: 900, frame: 190 })).toBe(true);
  });
});
