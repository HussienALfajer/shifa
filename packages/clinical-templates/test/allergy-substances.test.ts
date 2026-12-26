// Spec A-08 criterion 14 (audit PAT-01, third look): a drug is compared by every substance it holds,
// not by its group alone. A clinic files its own combination under one group, «Lansoprazole +
// Amoxicillin + Clarithromycin» under proton-pump inhibitors: the penicillin in it still counts. And
// single substances of one kind that the list keeps in different groups warn about each other.
import { describe, expect, it } from 'vitest';
import { type AllergyTables, allergyChecker } from '../src/allergy-check.ts';
import { ALLERGENS_2026_1, DRUGS_2026_1 } from '../src/index.ts';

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
const stateOf = (names: readonly string[], group: string | null, agent: string) =>
  checker.check({ names, group, free: false }, [{ agent }], true).state;

function listed(name: string, agent: string) {
  const items = DRUGS_2026_1.items.filter((d) => d.nameLatin === name);
  if (items.length === 0) throw new Error(`not in the list: ${name}`);
  const states = items.map((d) => stateOf([d.nameLatin, d.nameAr], d.group, agent));
  return [...new Set(states)].join();
}

/**
 * A false warning kept as it is (docs/backlog): «ميتيمازول» is read as «ميتاميزول», so an allergy to a
 * thyroid medicine meets the anti-inflammatories. It is not answered the other way.
 */
const MISREAD = / · (?:Levothyroxine|Methimazole|Propylthiouracil)$/u;

const TRIPLE = 'Lansoprazole + Amoxicillin + Clarithromycin';

describe('a clinic’s own combination, whatever group it is filed under', () => {
  it.each([
    [TRIPLE, 'proton-pump-inhibitors', 'بنسلين', 'match'],
    [TRIPLE, 'proton-pump-inhibitors', 'ماكروليدات', 'match'],
    [TRIPLE, 'proton-pump-inhibitors', 'السيفالوسبورينات', 'related'],
    ['لانسوبرازول / أموكسيسيلين / كلاريثروميسين', 'proton-pump-inhibitors', 'Penicillin', 'match'],
    ['Aspirin + Clopidogrel', 'antiplatelets', 'ساليسيلات', 'match'],
    ['Aspirin + Clopidogrel', 'antiplatelets', 'Ibuprofen', 'related'],
    ['Ibuprofen + Paracetamol', 'paracetamol', 'Aspirin', 'related'],
    ['Ibuprofen + Paracetamol', 'paracetamol', 'Naproxen', 'related'],
    ['Betamethasone + Gentamicin', 'topical-steroids', 'أمينوغليكوزيدات', 'match'],
    // Its own group still counts, and a group of substances it has not is still clear.
    [TRIPLE, 'proton-pump-inhibitors', 'Omeprazole', 'related'],
    ['Betamethasone + Gentamicin', 'topical-steroids', 'بنسلين', 'clear'],
  ])('%s (%s) · %s: %s', (name, group, agent, state) => {
    expect(stateOf([name], group, agent)).toBe(state);
  });

  it('is found by a trade name too', () => {
    expect(stateOf(['علاج الجرثومة', 'Augmentin'], 'proton-pump-inhibitors', 'بنسلين')).toBe(
      'match',
    );
  });
});

describe('two groups that one agent stands for', () => {
  it.each(['باكتريم', 'Silver sulfadiazine', 'Sulfamethoxazole + Trimethoprim', 'سلفا'])(
    'sulfasalazine meets «%s»',
    (agent) => {
      expect(listed('Sulfasalazine', agent)).toBe('match');
    },
  );

  it('and they meet sulfasalazine', () => {
    for (const drug of ['Sulfamethoxazole + Trimethoprim', 'Silver sulfadiazine']) {
      expect([drug, listed(drug, 'Sulfasalazine')]).toEqual([drug, 'match']);
    }
  });
});

describe('substances of one kind in different groups', () => {
  it.each([
    ['Diphenhydramine', 'Dimenhydrinate'],
    ['Sulfasalazine', 'Mesalazine'],
    ['Prednisolone', 'Budesonide'],
    ['Prednisolone', 'Clobetasol'],
    ['Dexamethasone', 'Budesonide + Formoterol'],
    ['Bisoprolol', 'Timolol'],
    ['Propranolol', 'Timolol'],
  ])('%s and %s warn about each other', (one, two) => {
    expect([listed(one, two), listed(two, one)]).toEqual(['related', 'related']);
  });

  it('are read in Arabic and by a trade name, and reach no neighbour in their groups', () => {
    const arabic = (latin: string) =>
      DRUGS_2026_1.items.find((d) => d.nameLatin === latin)?.nameAr ?? '';
    expect(listed('Timolol', arabic('Bisoprolol'))).toBe('related');
    expect(stateOf([arabic('Clobetasol')], null, arabic('Prednisolone'))).toBe('related');
    expect(listed('Metoclopramide', 'Diphenhydramine')).toBe('clear');
    expect(listed('Latanoprost', 'Bisoprolol')).toBe('clear');
    expect(listed('Bisoprolol', 'Latanoprost')).toBe('clear');
  });
});

describe('a warning goes both ways', () => {
  it.each([
    ['Mesalazine', 'Aspirin'],
    ['Sulfasalazine', 'Aspirin'],
    ['Furosemide', 'Sulfamethoxazole + Trimethoprim'],
    ['Celecoxib', 'Silver sulfadiazine'],
    ['Glimepiride', 'Sulfasalazine'],
    ['Amiodarone', 'Povidone-iodine'],
  ])('%s and %s', (one, two) => {
    expect([listed(one, two), listed(two, one)]).toEqual(['related', 'related']);
  });

  it('between every two medicines of the list', () => {
    const latin = [...new Set(DRUGS_2026_1.items.map((d) => d.nameLatin))];
    const said = latin.map((agent) => ({ agent }));
    const drugs = new Map(DRUGS_2026_1.items.map((d) => [`${d.nameLatin} ${d.group}`, d]));
    const meets = new Set(
      [...drugs.values()].flatMap((d) =>
        checker
          .check({ names: [d.nameLatin, d.nameAr], group: d.group, free: false }, said, true)
          .met.map(({ agent }) => `${d.nameLatin} · ${agent}`),
      ),
    );
    const oneWay = [...meets].filter((pair) => !meets.has(pair.split(' · ').reverse().join(' · ')));
    expect(oneWay.filter((pair) => !MISREAD.test(pair))).toEqual([]);
  }, 60_000);
});
