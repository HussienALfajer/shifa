// Spec A-07 criteria 6, 60 (slice A-07-06): the platform's quick-pick phrases. A published version
// is frozen by its content hash; every phrase belongs to a section of the visit note.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { PUBLISHED_PHRASES, visitNoteTemplate } from '../src/index.ts';

/** Each published version's content hash; a published one never changes. */
const FROZEN: Readonly<Record<string, string>> = {
  '2026.1': '69db4abebbefa1c5d99d323ea012a853871371fbb1bf47928dc1015af582575c',
};
const hashOf = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

describe('the published phrases', () => {
  it('are frozen by version', () => {
    expect(Object.fromEntries(PUBLISHED_PHRASES.map((l) => [l.version, hashOf(l.items)]))).toEqual(
      FROZEN,
    );
  });

  it.each(PUBLISHED_PHRASES)('$version: every section has some, each once', ({ items }) => {
    const sections = visitNoteTemplate().sections.map((s) => s.linkId);
    expect([...new Set(items.map((i) => i.linkId))]).toEqual(sections);
    const ids = items.map((i) => i.id);
    expect(ids).toEqual([...new Set(ids)]);
    for (const linkId of sections) {
      const texts = items.filter((i) => i.linkId === linkId).map((i) => i.text);
      expect(texts).toEqual([...new Set(texts)]);
    }
    for (const { id, linkId, text } of items) {
      expect(id).toMatch(/^[a-z0-9_:-]{1,80}$/);
      expect(id.startsWith(`${linkId}:`)).toBe(true);
      expect(text).toMatch(/\p{Script=Arabic}/u);
      expect(text).toBe(text.normalize('NFC').trim());
      expect(text).not.toMatch(/\p{Cf}|\s{2}/u);
      expect(text.length).toBeLessThanOrEqual(120);
    }
  });
});
