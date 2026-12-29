// Which tooth the arrows go to, and the digits of three kinds of keyboard.
import { describe, expect, it } from 'vitest';
import { toothAfter } from '../src/tooth-button.tsx';
import { digitOf } from '../src/typed.ts';
import { adult, child, mixed } from './build.ts';

describe('toothAfter', () => {
  it('follows the arch as it lies on the sheet, across the middle, and stops at its ends', () => {
    expect(toothAfter(adult, 12, 'ArrowRight')).toBe(11);
    expect(toothAfter(adult, 11, 'ArrowRight')).toBe(21);
    expect(toothAfter(adult, 21, 'ArrowLeft')).toBe(11);
    expect(toothAfter(adult, 28, 'ArrowRight')).toBe(28);
    expect(toothAfter(adult, 48, 'ArrowLeft')).toBe(48);
  });
  it('crosses to the tooth across from it', () => {
    expect(toothAfter(adult, 16, 'ArrowDown')).toBe(46);
    expect(toothAfter(adult, 36, 'ArrowUp')).toBe(26);
    expect(toothAfter(adult, 16, 'ArrowUp')).toBe(16);
    expect(toothAfter(child, 55, 'ArrowDown')).toBe(85);
  });
  it('knows the first, the last and a mixed mouth', () => {
    expect(toothAfter(adult, 21, 'Home')).toBe(18);
    expect(toothAfter(adult, 41, 'End')).toBe(38);
    expect(toothAfter(mixed, 12, 'ArrowLeft')).toBe(53);
  });
  it('leaves other keys alone', () => {
    expect(toothAfter(adult, 16, 'a')).toBeNull();
    expect(toothAfter(adult, 55, 'ArrowRight')).toBeNull();
  });
});

describe('digitOf', () => {
  it('reads Western, Arabic-Indic and Persian digits', () => {
    expect(['3', '٣', '۳'].map(digitOf)).toEqual(['3', '3', '3']);
    expect(['a', 'Enter', '', ' '].map(digitOf)).toEqual([null, null, null, null]);
  });
});
