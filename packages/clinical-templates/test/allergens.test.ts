// Spec A-07 criteria 51, 60 (slice A-07-05): the common agents of the allergy editor. A published
// version is frozen by its content hash.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { PUBLISHED_ALLERGENS } from '../src/index.ts';

/** Each published version's content hash; a published one never changes. */
const FROZEN: Readonly<Record<string, string>> = {
  '2026.1': 'e8a0185d6e3d6519aa1165f680f88d2a8f0ff773d626dfa04740ded89ebe555f',
};
const hashOf = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

describe('the published allergen lists', () => {
  it('are frozen by version', () => {
    expect(
      Object.fromEntries(PUBLISHED_ALLERGENS.map((l) => [l.version, hashOf(l.items)])),
    ).toEqual(FROZEN);
  });

  it.each(PUBLISHED_ALLERGENS)('$version: every agent once, with both names', ({ items }) => {
    for (const field of ['id', 'nameAr', 'nameEn'] as const) {
      const values = items.map((i) => i[field]);
      expect(values).toEqual([...new Set(values)]);
    }
    for (const { id, nameAr, nameEn } of items) {
      expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(nameAr).toMatch(/\p{Script=Arabic}/u);
      expect(nameEn).toMatch(/^[A-Z]/);
      for (const name of [nameAr, nameEn]) {
        expect(name).toBe(name.normalize('NFC').trim());
        expect(name).not.toMatch(/\p{Cf}|\s{2}/u);
        expect(name.length).toBeLessThanOrEqual(80);
      }
    }
  });
});
