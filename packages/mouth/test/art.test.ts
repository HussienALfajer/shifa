// Every tooth has a drawing, and the left side is the right one's mirror.
import { MILK_TEETH, PERMANENT_TEETH } from '@shifa/dental-chart';
import { describe, expect, it } from 'vitest';
import { toothArt } from '../src/art/tooth.ts';
import { crownOf } from '../src/solid/crown.ts';

const ALL = [...PERMANENT_TEETH, ...MILK_TEETH];

describe('the art', () => {
  it('has whole paths for all 52 teeth', () => {
    for (const n of ALL) {
      const art = toothArt(n);
      const paths = [
        art.crown,
        art.occlusal,
        art.pulp,
        ...art.roots,
        ...art.canals,
        ...Object.values(art.face),
        ...Object.values(art.surfaces),
      ];
      expect(art.roots.length, String(n)).toBeGreaterThan(0);
      for (const d of paths) expect(d, String(n)).toMatch(/^M[-\d.CLMZ ]+$/);
    }
  });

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
