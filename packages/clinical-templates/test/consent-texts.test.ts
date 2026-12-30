// Spec B-02c criterion 2 (DEN-27; slice B-02-09): Shifa's texts of consents. A published version is
// frozen by its content hash; it has a text of every kind, each part of it said and within what a
// consent holds.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CONSENT_TEXT_KINDS, PUBLISHED_CONSENT_TEXTS } from '../src/index.ts';

/** Each published version's content hash; a published one never changes. */
const FROZEN: Readonly<Record<string, string>> = {
  '2026.1': 'fc952203854ab0a0ab7b8f73b8e7637356553631424c7b85392d9bf59abd4e49',
};
const hashOf = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

describe('the published texts of consents', () => {
  it('are frozen by version', () => {
    expect(
      Object.fromEntries(PUBLISHED_CONSENT_TEXTS.map((l) => [l.version, hashOf(l.items)])),
    ).toEqual(FROZEN);
  });

  it.each(PUBLISHED_CONSENT_TEXTS)('$version: one of each kind, whole', ({ items }) => {
    expect(items.map((i) => i.kind)).toEqual([...CONSENT_TEXT_KINDS]);
    for (const { title, parts, statement } of items) {
      const limits = [
        [title, 120],
        [statement, 1000],
        ...Object.values(parts).map((p) => [p, 2000] as const),
      ] as const;
      for (const [text, most] of limits) {
        expect(text).toMatch(/\p{Script=Arabic}/u);
        expect(text).toBe(text.normalize('NFC').trim());
        expect(text).not.toMatch(/\p{Cf}| {2}|\n\n/u);
        expect(text.length).toBeLessThanOrEqual(most);
      }
      expect(parts.risks.split('\n').length).toBeGreaterThan(2);
      // Read or heard, understood, and that it can be taken back.
      expect(statement).toMatch(/قُرئ لي وفهمته.*أن أتراجع/);
    }
  });
});
