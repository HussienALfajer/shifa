// Spec A-07 criteria 11, 12, 40, 60 (slice A-07-04): the curated diagnosis list. Its codes were
// checked one by one against WHO's ICD-10 (2019) browser when it was written; a published version
// is frozen by its content hash.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { PUBLISHED_DIAGNOSES } from '../src/index.ts';

/** Each published version's content hash; a published one never changes. */
const FROZEN: Readonly<Record<string, string>> = {
  '2026.1': '2bd4a661c4f1d9c2d3f5fc6506b76ac42355d4d5494bd427338c8df2cc970d89',
};
const hashOf = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

describe('the published diagnosis lists', () => {
  it('are frozen by version', () => {
    expect(
      Object.fromEntries(PUBLISHED_DIAGNOSES.map((l) => [l.version, hashOf(l.items)])),
    ).toEqual(FROZEN);
  });

  it.each(PUBLISHED_DIAGNOSES)('$version: every code once, in order, with both names', (list) => {
    const codes = list.items.map((i) => i.code);
    expect(codes).toEqual([...new Set(codes)].sort());
    expect(codes.length).toBeGreaterThanOrEqual(300);
    for (const { code, nameAr, nameEn } of list.items) {
      expect(code).toMatch(/^[A-Z][0-9]{2}(\.[0-9])?$/);
      expect(nameAr).toMatch(/\p{Script=Arabic}/u);
      expect(nameEn).toMatch(/^[A-Z]/);
      for (const name of [nameAr, nameEn]) {
        // As typed and as searched: composed, trimmed, no invisible characters.
        expect(name).toBe(name.normalize('NFC').trim());
        expect(name).not.toMatch(/\p{Cf}|\s{2}/u);
        expect(name.length).toBeLessThanOrEqual(80);
      }
    }
  });

  it.each(PUBLISHED_DIAGNOSES)('$version: no two items share a name', ({ items }) => {
    for (const field of ['nameAr', 'nameEn'] as const) {
      const names = items.map((i) => i[field]);
      expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
    }
  });

  it('mark the paired organs and limbs as having a side', () => {
    const lateral = (code: string) =>
      PUBLISHED_DIAGNOSES[0]?.items.find((i) => i.code === code)?.lateral;
    expect([lateral('M17.9'), lateral('H66.0'), lateral('N20.0')]).toEqual([true, true, true]);
    expect([lateral('I10'), lateral('E11.9'), lateral('J00')]).toEqual([false, false, false]);
  });
});
