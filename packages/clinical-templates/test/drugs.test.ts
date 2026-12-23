// Spec A-08 criteria 1, 2, 14, 58 (slice A-08-02): the drug list, Shifa's prescription templates
// and the reports' wording. A published version is frozen by its content hash.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  ALLERGENS_2026_1,
  DRUG_FORM_ROUTES,
  PUBLISHED_DRUGS,
  PUBLISHED_REPORT_WORDING,
  PUBLISHED_RX_TEMPLATES,
} from '../src/index.ts';

/** Each published version's content hash; a published one never changes. */
const FROZEN = {
  drugs: { '2026.1': 'ee3f6026a1aee6500707d8928d32a0785a1ed5424ec9ddc218e1b9a636c99bba' },
  rxTemplates: { '2026.1': '1eda1f99c38c3e20ef292348c5890e0c644970c3e175a6a6340422a513ccfdeb' },
  reportWording: { '2026.1': '94232097ccca765777d88b18cd19a746db238e8760a6d7fe36fa92fbb6d4547d' },
};
const hashOf = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const hashes = (lists: readonly { version: string }[]) =>
  Object.fromEntries(lists.map((l) => [l.version, hashOf(l)]));

const unique = (values: readonly string[]) => {
  expect(values).toEqual([...new Set(values)]);
};
const clean = (text: string, max: number) => {
  expect(text).toBe(text.normalize('NFC').trim());
  expect(text).not.toMatch(/\p{Cf}|\s{2}/u);
  expect(text.length).toBeGreaterThan(0);
  expect(text.length).toBeLessThanOrEqual(max);
};
/** The shape of the classification codes that may not be stored (criterion 1): `N02BE01`. */
const CLASSIFICATION_CODE = /\b[A-Z]\d{2}[A-Z]{2}\d{2}\b/;

describe('the published drug lists', () => {
  it('are frozen by version, their groups included', () => {
    expect(hashes(PUBLISHED_DRUGS)).toEqual(FROZEN.drugs);
  });

  it.each(PUBLISHED_DRUGS)('$version: every drug once, whole, with its group', (list) => {
    const { groups, items } = list;
    expect(items.length).toBeGreaterThanOrEqual(400);
    unique(items.map((i) => i.id));
    unique(items.map((i) => [i.nameLatin, i.strength, i.form].join('|')));
    const keys = new Set(groups.map((g) => g.key));
    for (const item of items) {
      expect(item.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(item.id.length).toBeLessThanOrEqual(100);
      expect(keys).toContain(item.group);
      expect(item.route).toBe(DRUG_FORM_ROUTES[item.form]);
      expect(item.nameLatin).toMatch(/^[A-Z]/);
      expect(item.nameAr).toMatch(/\p{Script=Arabic}/u);
      clean(item.nameLatin, 80);
      clean(item.nameAr, 80);
      clean(item.strength, 40);
      for (const name of item.tradeNames) clean(name, 80);
    }
    expect(JSON.stringify(list)).not.toMatch(CLASSIFICATION_CODE);
  });

  it.each(PUBLISHED_DRUGS)('$version: every group is used and names known allergens', (list) => {
    unique(list.groups.map((g) => g.key));
    unique(list.groups.map((g) => g.nameAr));
    const used = new Set(list.items.map((i) => i.group));
    const allergens = new Set(ALLERGENS_2026_1.items.map((a) => a.id));
    for (const { key, nameAr, nameEn, agents, related } of list.groups) {
      expect(key).toMatch(/^[a-z]+(-[a-z0-9]+)*$/);
      expect(used).toContain(key);
      clean(nameAr, 60);
      clean(nameEn, 60);
      for (const id of [...agents, ...related]) expect(allergens).toContain(id);
      expect(agents.filter((a) => related.includes(a))).toEqual([]);
    }
  });

  it('marks the medicines that need a special prescription', () => {
    const special = PUBLISHED_DRUGS.at(-1)?.items.filter((i) => i.special) ?? [];
    for (const group of ['opioids', 'sedatives']) {
      expect(special.some((i) => i.group === group)).toBe(true);
    }
  });
});

describe('Shifa’s prescription templates', () => {
  it('are frozen by version', () => {
    expect(hashes(PUBLISHED_RX_TEMPLATES)).toEqual(FROZEN.rxTemplates);
  });

  it.each(PUBLISHED_RX_TEMPLATES)('$version: whole lines of drugs in the list', ({ items }) => {
    const drugs = new Map(PUBLISHED_DRUGS.at(-1)?.items.map((d) => [d.id, d]));
    unique(items.map((t) => t.id));
    unique(items.map((t) => t.nameAr));
    for (const { nameAr, lines } of items) {
      clean(nameAr, 80);
      expect(lines.length).toBeGreaterThan(0);
      unique(lines.map((l) => l.drugId));
      for (const { drugId, dose, note } of lines) {
        expect(drugs.has(drugId), drugId).toBe(true);
        expect(drugs.get(drugId)?.special).toBe(false);
        expect(dose.amount).toMatch(/^(0|[1-9][0-9]*)(\.[0-9]*[1-9])?$/);
        const { frequency, duration } = dose;
        expect(frequency.value === null).toBe(frequency.kind === 'once');
        expect(duration.count === null).toBe(duration.unit === 'ongoing');
        if (note !== null) clean(note, 200);
      }
    }
  });
});

describe('the reports’ wording', () => {
  it('is frozen by version', () => {
    expect(hashes(PUBLISHED_REPORT_WORDING)).toEqual(FROZEN.reportWording);
  });

  it.each(PUBLISHED_REPORT_WORDING)('$version: every sentence once in its field', ({ items }) => {
    unique(items.map((i) => i.id));
    for (const { id, kind, field, text } of items) {
      expect(id.startsWith(`${kind}:${field}:`)).toBe(true);
      expect(text).toMatch(/\p{Script=Arabic}/u);
      clean(text, 200);
    }
  });
});
