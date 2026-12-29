// The arches of the patient's drawing (slice B-01-07): every tooth outwards on half an ellipse, from the
// patient's right to the left, none over its neighbour.
import { toothArt } from '@shifa/tooth-art';
import { describe, expect, it } from 'vitest';
import { placesOn } from '../src/patient/arch.ts';

const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER = UPPER.map((n) => n + (n < 20 ? 30 : 10));

describe.each([
  ['upper', UPPER, true],
  ['lower', LOWER, false],
  ['a child’s', [55, 54, 53, 52, 51, 61, 62, 63, 64, 65], true],
] as const)('%s', (_, teeth, upper) => {
  const { places, w, h } = placesOn(teeth, upper);

  it('goes from the patient’s right to the left, and bends the way its jaw does', () => {
    const xs = places.map((p) => p.x);
    expect(xs).toEqual(xs.toSorted((a, b) => a - b));
    const front = places[teeth.length / 2];
    const back = places[0];
    expect(Math.sign((front?.y ?? 0) - (back?.y ?? 0))).toBe(upper ? -1 : 1);
    for (const { x, y } of places) {
      expect(Math.abs(x)).toBeLessThanOrEqual(w / 2);
      expect(Math.abs(y)).toBeLessThanOrEqual(h);
    }
  });

  it('leaves each tooth its own place', () => {
    for (const [i, p] of places.entries()) {
      const q = places[i + 1];
      if (q === undefined) continue;
      const need = toothArt(teeth[i] ?? 0).half + toothArt(teeth[i + 1] ?? 0).half;
      expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeGreaterThan(need * 0.85);
    }
  });
});
