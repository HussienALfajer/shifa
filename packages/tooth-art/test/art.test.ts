// Every tooth has a drawing.
import { MILK_TEETH, PERMANENT_TEETH } from '@shifa/dental-chart';
import { describe, expect, it } from 'vitest';
import { toothArt } from '../src/index.ts';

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
});
