// A-03-05 security review H1: a short custom pattern must not compile to a program that costs
// memory to keep or seconds to match. Repeat counts above the longest value (200) and compiled
// programs above the cap are refused; the worst accepted pattern matches a 200-character value
// quickly.
import { RE2JS } from 're2js';
import { describe, expect, it } from 'vitest';
import { checkPatientFieldPattern, checkPatientFieldValue } from '../src/patient-fields.ts';
import { costAgainst } from './cost.ts';

const NONE = { minLength: null, maxLength: null, min: null, max: null } as const;

describe('the cost of a custom pattern (security review H1)', () => {
  it('refuses a wide body repeated a thousand times, within the 100-character cap', () => {
    const wide = `(${'a?'.repeat(42)}){1000}`;
    expect(wide.length).toBeLessThanOrEqual(100);
    expect(checkPatientFieldPattern(wide)).toBe(false);
    expect(checkPatientFieldPattern(`(?s)(ab${'.?'.repeat(43)}){1000}`)).toBe(false);
  });

  it('refuses repeat counts above the longest value, and a program past the cap', () => {
    expect(checkPatientFieldPattern('a{201}')).toBe(false);
    expect(checkPatientFieldPattern('a{1,999}')).toBe(false);
    expect(checkPatientFieldPattern(`(${'[a-z]?'.repeat(12)}){150}`)).toBe(false);
  });

  it('keeps real shapes', () => {
    for (const expression of [
      '[A-Z]{2}-[0-9]{4}',
      '[\\p{Arabic} ]{1,200}',
      '\\d{1,200}',
      'x{3,}',
    ]) {
      expect(checkPatientFieldPattern(expression), expression).toBe(true);
    }
  });

  // The same value matched by a tiny program: what a check costs on this machine, right now.
  const VALUE = `${'ب'.repeat(199)}x`;
  const check = (expression: string) => () =>
    checkPatientFieldValue(
      {
        type: 'text',
        required: false,
        validation: { ...NONE, pattern: { preset: 'custom', expression } },
        options: [],
      },
      VALUE,
    );
  const small = check('[\\p{Arabic} ]+');
  /** Measured: about 1 and 2 for the accepted ones, thousands for a program past the cap. */
  const TIMES_SMALL = 20;

  it('matches the worst accepted patterns against a 200-character value about as fast as a small one', () => {
    for (const [expression, answer] of [
      ['[\\p{Arabic} ]{1,200}', 'invalid_format'],
      [`(${'.?'.repeat(20)}){22}`, null],
    ] as const) {
      expect(checkPatientFieldPattern(expression), expression).toBe(true);
      expect(check(expression)(), expression).toBe(answer);
      expect(costAgainst(small, check(expression)), expression).toBeLessThan(TIMES_SMALL);
    }
  });

  it('would catch a program past the cap, were it accepted', () => {
    const expression = `(${'.?'.repeat(42)}){100}`;
    expect(checkPatientFieldPattern(expression)).toBe(false);
    const huge = RE2JS.compile(expression);
    expect(costAgainst(small, () => huge.matches(VALUE))).toBeGreaterThan(5 * TIMES_SMALL);
  });
});
