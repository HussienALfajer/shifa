// A typed amount never reads a thousands comma as a decimal mark (review of slice A-06-10).
import { describe, expect, it } from 'vitest';
import { parseAmount } from '../src/billing/format.ts';

describe('parseAmount', () => {
  it('drops grouping commas and keeps the decimal mark', () => {
    expect(parseAmount('15,000')).toBe('15000');
    expect(parseAmount('1,250,000.50')).toBe('1250000.50');
    expect(parseAmount('١٥٬٠٠٠٫٥')).toBe('15000.5');
    expect(parseAmount('146.5')).toBe('146.5');
  });

  it('refuses a comma that does not group thousands', () => {
    expect(parseAmount('15,5')).toBeNull();
    expect(parseAmount('1,00')).toBeNull();
    expect(parseAmount(',100')).toBeNull();
  });
});
