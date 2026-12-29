// Spec B-01a criterion 17 (DEN-24; slice B-01-03): the diagnoses of the tooth card. A published
// version is frozen by its content hash; every kind the chart knows has some.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DENTAL_DIAGNOSIS_KINDS, PUBLISHED_DENTAL_DIAGNOSES } from '../src/index.ts';

/** Each published version's content hash; a published one never changes. */
const FROZEN: Readonly<Record<string, string>> = {
  '2026.1': '2ba874210b55eb27ef421c57c95629af4c02242d3213b09358e3d1424330b8b6',
};
const hashOf = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

describe('the published dental diagnoses', () => {
  it('are frozen by version', () => {
    expect(
      Object.fromEntries(PUBLISHED_DENTAL_DIAGNOSES.map((l) => [l.version, hashOf(l.items)])),
    ).toEqual(FROZEN);
  });

  it.each(PUBLISHED_DENTAL_DIAGNOSES)('$version: each once, with both names', ({ items }) => {
    for (const field of ['id', 'nameAr', 'nameEn'] as const) {
      const values = items.map((i) => i[field]);
      expect(values).toEqual([...new Set(values)]);
    }
    expect([...new Set(items.map((i) => i.kind))]).toEqual([...DENTAL_DIAGNOSIS_KINDS]);
    for (const { id, kind, nameAr, nameEn } of items) {
      expect(id).toMatch(/^[a-z]+:[a-z]+(-[a-z]+)*$/);
      expect(id.startsWith(`${kind}:`)).toBe(true);
      expect(id.length).toBeLessThanOrEqual(60);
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
