// Spec A-07 criterion 9 (slice A-07-02): the age on the clinical screens. Whole years, months under
// two years, never negative, and the band the vitals ranges use.
import { describe, expect, it } from 'vitest';
import { ageBandOf, clinicalAge, monthsOn } from '../../src/modules/clinical/age.ts';

describe('the clinical age', () => {
  it.each([
    ['2026-12-23', '2026-12-23', 0],
    ['2026-11-24', '2026-12-23', 0],
    ['2026-11-23', '2026-12-23', 1],
    ['2024-02-29', '2025-02-28', 11],
    ['2024-02-29', '2025-03-01', 12],
    ['2026-12-24', '2026-12-23', 0],
  ])('from %s to %s is %i whole months', (birth, day, months) => {
    expect(monthsOn(birth, day)).toBe(months);
  });

  it('shows months under two years only', () => {
    expect(clinicalAge('2024-12-24', '2026-12-23', false)).toEqual({
      years: 1,
      months: 23,
      estimated: false,
    });
    expect(clinicalAge('2024-12-23', '2026-12-23', true)).toEqual({
      years: 2,
      months: null,
      estimated: true,
    });
  });

  it('bands under 1, 1–17, and 18 and over', () => {
    const band = (birth: string) => ageBandOf(clinicalAge(birth, '2026-12-23', false));
    expect(band('2025-12-24')).toBe('infant');
    expect(band('2025-12-23')).toBe('child');
    expect(band('2008-12-24')).toBe('child');
    expect(band('2008-12-23')).toBe('adult');
  });
});
