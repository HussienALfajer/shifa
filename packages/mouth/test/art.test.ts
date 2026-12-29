// Every tooth has a solid crown, and the left side is the right one's mirror.
import { MILK_TEETH, PERMANENT_TEETH } from '@shifa/dental-chart';
import { describe, expect, it } from 'vitest';
import { crownOf } from '../src/solid/crown.ts';

const ALL = [...PERMANENT_TEETH, ...MILK_TEETH];

describe('the art', () => {
  it('builds a solid crown for each, one for both sides, with its five surfaces', () => {
    for (const n of ALL) {
      const { geometry, surfaces, height } = crownOf(n);
      expect(height, String(n)).toBeGreaterThan(3);
      expect(new Set(surfaces), String(n)).toEqual(new Set(['M', 'O', 'D', 'B', 'L']));
      expect(geometry.getAttribute('position').count).toBe(surfaces.length);
      const places = geometry.getAttribute('position').array;
      expect(places.every((x) => Number.isFinite(x))).toBe(true);
    }
    expect(crownOf(26)).toBe(crownOf(16));
  });
});
