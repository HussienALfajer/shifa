// Spec A-08 criteria 14, 15, 41 (slice A-08-03): a drug against the recorded allergies by name, group
// and related group, with Arabic variants; what was not compared says so, and is never «clear».
import { describe, expect, it } from 'vitest';
import { type AllergyTables, allergyChecker } from '../src/allergy-check.ts';
import { ALLERGENS_2026_1, DRUGS_2026_1 } from '../src/index.ts';

/** Enough of ADR-0034's folding for the words below; the API passes the whole one. */
const fold = (text: string) =>
  text
    .normalize('NFC')
    .replace(/[\u064B-\u0652]/gu, '')
    .replace(/[أإآ]/gu, 'ا')
    .replace(/ة(?!\p{L})/gu, 'ه')
    .toLowerCase();

const TABLES: AllergyTables = {
  agents: ALLERGENS_2026_1.items,
  drugs: DRUGS_2026_1.items,
  groups: DRUGS_2026_1.groups,
  namesOnly: false,
  fold,
};
const checker = allergyChecker(TABLES);
const hidden = allergyChecker({ ...TABLES, drugs: [], groups: [], namesOnly: true });

/** A drug of the list by its Latin name. */
function listed(name: string) {
  const item = DRUGS_2026_1.items.find((d) => d.nameLatin === name);
  if (!item) throw new Error(`not in the list: ${name}`);
  return {
    names: [item.nameLatin, item.nameAr, ...item.tradeNames],
    group: item.group,
    free: false,
  };
}
const said = (agents: readonly string[]) => agents.map((agent) => ({ agent }));
const found = (name: string, ...agents: string[]) =>
  checker.check(listed(name), said(agents), true);

describe('a drug that meets an allergy', () => {
  it.each([
    ['Amoxicillin', 'البنسلين', 'match'],
    ['Amoxicillin', 'بنسيلين', 'match'],
    ['Amoxicillin', 'حساسية من البنسلين', 'match'],
    ['Amoxicillin', 'PENICILLIN', 'match'],
    ['Amoxicillin', 'أموكسيسلين', 'match'],
    ['Amoxicillin', 'Augmentin', 'match'],
    ['Amoxicillin', 'أوغمنتين 625', 'match'],
    ['Amoxicillin + Clavulanic acid', 'Clavulanic acid', 'match'],
    ['Amoxicillin + Clavulanic acid', 'amoxicillin', 'match'],
    ['Cefalexin', 'السيفالوسبورينات', 'match'],
    ['Cefalexin', 'Cefixime', 'match'],
    ['Cefalexin', 'البنسلين', 'related'],
    ['Cefalexin', 'Augmentin', 'related'],
    ['Amoxicillin', 'السيفالوسبورينات', 'related'],
    ['Amoxicillin', 'Cefixime', 'related'],
    ['Aspirin', 'أسبرين', 'match'],
    ['Aspirin', 'الأسبيرين', 'match'],
    ['Aspirin', 'Ibuprofen', 'related'],
    ['Aspirin', 'Naproxen', 'related'],
    ['Naproxen', 'Ibuprofen', 'related'],
    ['Naproxen', 'Aspirin', 'related'],
    ['Naproxen', 'مضادات الالتهاب غير الستيروئيدية', 'match'],
    // A group no allergen stands for: another of it may share, and its own name is the group.
    ['Enalapril', 'Captopril', 'related'],
    ['Enalapril', 'ACE inhibitors', 'match'],
    ['Enalapril', 'مثبطات الخميرة المحولة', 'match'],
    ['Metronidazole', 'Tinidazole', 'related'],
    ['Metronidazole', 'النتروإيميدازولات', 'match'],
    ['Gentamicin', 'Aminoglycosides', 'match'],
    ['Atorvastatin', 'Rosuvastatin', 'related'],
    ['Naproxen', 'نابروكسين', 'match'],
    ['Sulfamethoxazole + Trimethoprim', 'السلفا', 'match'],
    ['Sulfamethoxazole + Trimethoprim', 'البنسلين والسلفا', 'match'],
    ['Paracetamol', 'باراسيتامول', 'match'],
    ['Azithromycin', 'الماكروليدات', 'match'],
  ])('%s · %s: %s', (drug, agent, state) => {
    expect(found(drug, agent)).toEqual({ state, cause: null, met: [{ agent }] });
  });

  it('names every allergy it meets, the stronger state first', () => {
    const agents = ['السيفالوسبورينات', 'البيض', 'البنسلين'];
    expect(found('Amoxicillin', ...agents)).toEqual({
      state: 'match',
      cause: null,
      met: said(['السيفالوسبورينات', 'البنسلين']),
    });
  });

  it('is found under a typed name and a drug without a group', () => {
    const free = { names: ['أموكسيسيلين شراب'], group: null, free: true };
    expect(checker.check(free, said(['البنسلين']), true).state).toBe('match');
    const clinic = { names: ['Augmentin Duo'], group: null, free: false };
    expect(checker.check(clinic, said(['penicillin']), true).state).toBe('match');
  });
});

describe('a drug that meets none', () => {
  it.each([
    ['Paracetamol', 'البنسلين'],
    ['Paracetamol', 'البيض'],
    ['Azithromycin', 'Augmentin'],
    ['Amoxicillin', 'السلفوناميدات'],
    ['Amoxicillin', 'Azithromycin'],
    ['Omeprazole', 'Metronidazole'],
  ])('%s · %s is clear', (drug, agent) => {
    expect(found(drug, agent)).toEqual({ state: 'clear', cause: null, met: [] });
  });

  it('is clear when the chart says there is no known allergy', () => {
    expect(checker.check(listed('Amoxicillin'), [], true).state).toBe('clear');
  });
});

describe('what was not compared', () => {
  const typed = { names: ['محلول ملحي دافئ'], group: null, free: true };
  it.each([
    ['a free line', typed, ['البنسلين'], true, 'free_text'],
    ['a free line without any allergy', typed, [], true, 'free_text'],
    ['no group', { ...typed, free: false }, ['البنسلين'], true, 'no_group'],
    ['a group the list has not', { ...typed, free: false, group: 'gone' }, [], true, 'no_group'],
    ['allergies never recorded', listed('Amoxicillin'), [], false, 'allergy_not_recorded'],
    ['an agent nobody knows', listed('Amoxicillin'), ['زعتر بري'], true, 'unknown_agent'],
  ] as const)('%s', (_, drug, agents, recorded, cause) => {
    expect(checker.check(drug, said(agents), recorded)).toEqual({
      state: 'unchecked',
      cause,
      met: [],
    });
  });

  it('says which agents no list knows', () => {
    expect(checker.knows('زعتر بري')).toBe(false);
    expect(checker.knows('ب')).toBe(false);
    for (const { nameAr, nameEn } of ALLERGENS_2026_1.items) {
      expect([nameAr, checker.knows(nameAr), checker.knows(nameEn)]).toEqual([nameAr, true, true]);
    }
  });
});

it('never calls a drug clear for an allergy to its own group', () => {
  const silent = DRUGS_2026_1.groups.flatMap(({ key, nameAr, nameEn }) => {
    const members = DRUGS_2026_1.items.filter((d) => d.group === key).map((d) => d.nameLatin);
    // A name no list has: the group alone is compared.
    const drug = { names: ['xyz'], group: key, free: false };
    return [...new Set([...members, nameAr, nameEn])]
      .filter((agent) => checker.check(drug, [{ agent }], true).state === 'clear')
      .map((agent) => `${key} · ${agent}`);
  });
  expect(silent).toEqual([]);
});

describe('while a list is hidden', () => {
  it('compares names only, in both languages, and says so', () => {
    const drug = listed('Amoxicillin');
    expect(hidden.check(drug, said(['الأموكسيسيلين']), true).state).toBe('match');
    expect(hidden.check(drug, said(['amoxicillin']), true).state).toBe('match');
    expect(hidden.check(drug, said(['البنسلين']), true)).toEqual({
      state: 'unchecked',
      cause: 'list_hidden',
      met: [],
    });
  });
});

describe('the words of the published list', () => {
  it('find every drug by its own names', () => {
    const lost = DRUGS_2026_1.items.filter((d) =>
      [d.nameLatin, d.nameAr].some(
        (agent) => checker.check(listed(d.nameLatin), [{ agent }], true).state !== 'match',
      ),
    );
    expect(lost.map((d) => d.nameLatin)).toEqual([]);
  });

  it('do not take one single substance for another', () => {
    const single = [...new Map(DRUGS_2026_1.items.map((d) => [d.nameLatin, d])).values()].filter(
      (d) => !d.nameLatin.includes('+'),
    );
    // Names alone are compared, all of them against one drug at a time.
    const confused = single.flatMap((b) => {
      const others = single.filter((a) => a !== b);
      const met = (agents: readonly { agent: string; ar: string }[]) =>
        hidden.check(listed(b.nameLatin), agents, true).met.map((m) => m.ar);
      const latin = met(others.map((a) => ({ agent: a.nameLatin, ar: a.nameAr })));
      return met(others.map((a) => ({ agent: a.nameAr, ar: a.nameAr })))
        .filter((ar) => !latin.includes(ar))
        .map((ar) => `${ar} · ${b.nameAr}`);
    });
    // Only a name that stands whole in the other's: one family, so a warning is right.
    expect(confused.sort()).toEqual(
      [
        'بنزاتين بنزيل بنسلين · فينوكسي ميثيل بنسلين (بنسلين V)',
        'فينوكسي ميثيل بنسلين (بنسلين V) · بنزاتين بنزيل بنسلين',
        'ميدروكسي بروجيستيرون · بروجيستيرون',
        'بروجيستيرون · ميدروكسي بروجيستيرون',
        'ميتيل بريدنيزولون · بريدنيزولون',
        'بريدنيزولون · ميتيل بريدنيزولون',
      ].sort(),
    );
  });
});
