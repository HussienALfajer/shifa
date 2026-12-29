// The names of teeth and sides, and what a tooth's button says it has.
import { ITEMS, MILK_TEETH, PERMANENT_TEETH, SURFACES } from '@shifa/dental-chart';
import { describe, expect, it } from 'vitest';
import {
  itemName,
  mouthWords,
  plainSurface,
  surfaceName,
  toothLabel,
  toothName,
} from '../src/words.ts';
import { rec, say } from './build.ts';

describe('words', () => {
  it('has a text for every tooth, side and item', () => {
    const names = [...PERMANENT_TEETH, ...MILK_TEETH].map((n) => {
      for (const s of SURFACES)
        expect(surfaceName(say, n, s) + plainSurface(say, n, s)).not.toBe('');
      return toothName(say, n);
    });
    expect(new Set(names).size).toBe(52);
    for (const item of ITEMS) expect(itemName(say, item, true)).not.toBe('');
    expect(Object.values(mouthWords(say))).not.toContain('');
  });

  it('agrees with the gender of the tooth', () => {
    expect(toothName(say, 16)).toBe('الرحى الأولى العلوية اليمنى');
    expect(toothName(say, 34)).toBe('الضاحك الأول السفلي الأيسر');
    expect(toothName(say, 53)).toBe('الناب اللبني العلوي الأيمن');
  });

  it('names a side by the tooth it is on', () => {
    expect([16, 11].map((n) => surfaceName(say, n, 'O'))).toEqual(['الإطباقي', 'الحد القاطع']);
    expect([16, 11].map((n) => surfaceName(say, n, 'B'))).toEqual(['الدهليزي', 'الشفوي']);
    expect([16, 46].map((n) => surfaceName(say, n, 'L'))).toEqual(['الحنكي', 'اللساني']);
  });

  it('says the tooth and everything on it', () => {
    const records = [
      rec(16, 'caries', 'finding', ['O', 'D']),
      rec(16, 'crown', 'planned'),
      rec(16, 'mobility', 'finding'),
      rec(26, 'crown'),
      { ...rec(16, 'implant'), ended: {} },
    ];
    expect(toothLabel(say, 16, records)).toBe(
      'السن 16، الرحى الأولى العلوية اليمنى، نخر على الإطباقي والوحشي، في الخطة: تاج، حركة السن',
    );
    expect(toothLabel(say, 11, records, [11])).toBe('السن 11، الثنية العلوية اليمنى، ملاحظة');
    expect(toothLabel(say, 11, records)).toBe('السن 11، الثنية العلوية اليمنى');
    expect(toothLabel(say, 11, [rec(11, 'extracted', 'planned')])).toContain('في الخطة: قلع');
    expect(toothLabel(say, 11, [rec(11, 'bridge', 'existing', [], 'pontic')])).toContain(
      'دمية جسر',
    );
  });
});
