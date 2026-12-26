// Spec A-08 criterion 15 (audit PAT-01, fourth look): a part of a clinic's own combination that no
// listed medicine is named after was compared with nothing. «Betamethasone + Neomycin» is never
// `clear`: it is `unchecked`, as a drug without a group. A strength, a form or a salt is no part, a
// single trade name in a known group is compared by its group, and the published names stay as they are.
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
const check = (names: readonly string[], group: string, ...agents: string[]) =>
  checker.check(
    { names, group, free: false },
    agents.map((agent) => ({ agent })),
    true,
  );
const NOT_COMPARED = { state: 'unchecked', cause: 'no_group', met: [] };

describe('a part no list knows', () => {
  it.each([
    ['Betamethasone + Neomycin', 'topical-steroids'],
    ['Betamethasone/Neomycin 0.1%/0.5% cream', 'topical-steroids'],
    ['Betamethasone and Neomycin', 'topical-steroids'],
    ['Betamethasone-Neomycin', 'topical-steroids'],
    ['بيتاميثازون + نيومايسين', 'topical-steroids'],
    ['بيتاميثازون ونيومايسين مرهم', 'topical-steroids'],
    ['بيتاميثازون و نيومايسين', 'topical-steroids'],
    ['بيتاميثازون مع نيومايسين', 'topical-steroids'],
    // Neither part is known, and the group is the clinic's word for one of them.
    ['Dermazol + Neomycin', 'topical-steroids'],
    // One substance of a listed combination, filed elsewhere: its group is known, and is not here.
    ['Lansoprazole + Sulfamethoxazole', 'proton-pump-inhibitors'],
    // An agent of the allergy list that is no listed medicine.
    ['Hyoscine butylbromide + Metamizole', 'antispasmodics'],
  ])('%s', (name, group) => {
    expect(check([name], group, 'التتراسيكلينات')).toEqual(NOT_COMPARED);
  });

  it('is said of the trade name beside a known one, and before an agent nobody knows', () => {
    expect(check(['بيتاميثازون', 'Betacort + Neomycin'], 'topical-steroids', 'بنسلين')).toEqual(
      NOT_COMPARED,
    );
    const both = check(['Betamethasone + Neomycin'], 'topical-steroids', 'بنسلين', 'زعتر بري');
    expect(both).toEqual(NOT_COMPARED);
  });

  it('hides no allergy that is met, and asks nothing of a chart without any', () => {
    const name = 'Betamethasone + Neomycin';
    expect(check([name], 'topical-steroids', 'أمينوغليكوزيدات')).toEqual(NOT_COMPARED);
    expect(check([name], 'topical-steroids', 'Hydrocortisone').state).toBe('related');
    expect(check([name], 'topical-steroids', 'Neomycin').state).toBe('match');
    expect(check([name], 'topical-steroids').state).toBe('clear');
  });
});

/** As clinics write them: a strength, a form, a salt, a trade name of one substance. */
const TYPICAL: readonly (readonly [name: string, group: string])[] = [
  ['Panadol Extra', 'paracetamol'],
  ['Panadol 500 mg/tablet', 'paracetamol'],
  ['Paracetamol 120 mg/5 mL syrup', 'paracetamol'],
  ['باراسيتامول شراب 120 ملغ/5 مل', 'paracetamol'],
  ['سيتامول 500 حبوب', 'paracetamol'],
  ['Paracetamol + Caffeine', 'paracetamol'],
  ['Diclofenac sodium 75 mg/3 mL', 'nsaids'],
  ['ديكلوفيناك صوديوم 50 ملغ', 'nsaids'],
  ['Voltaren Emulgel 1%', 'nsaids'],
  ['Naproxen sodium 550', 'nsaids'],
  ['Amoxicillin/Clavulanic acid 875/125 mg', 'penicillins'],
  ['Amoxicillin/Clavulanate 625', 'penicillins'],
  ['Amoxicillin-Clavulanate', 'penicillins'],
  ['أموكسيسيلين + كلافولانيك', 'penicillins'],
  ['أموكسيسيلين وكلافولانيك 625 ملغ', 'penicillins'],
  ['أموكسيسيلين مع حمض الكلافولانيك', 'penicillins'],
  ['Clavulanic acid + Amoxicillin', 'penicillins'],
  ['Augmentin ES 600 mg/5 mL', 'penicillins'],
  ['Solu-Medrol 40 mg', 'systemic-steroids'],
  ['Depo-Medrol', 'systemic-steroids'],
  ['Hydrocortisone sodium succinate 100 mg/2 mL', 'systemic-steroids'],
  ['Betamethasone valerate 0.1% ointment', 'topical-steroids'],
  ['مرهم بيتاميثازون', 'topical-steroids'],
  ['Fusidic acid + Betamethasone', 'topical-steroids'],
  ['Fluticasone/Salmeterol 250/50 mcg', 'inhaled-steroids'],
  ['Budesonide/Formoterol 160/4.5', 'inhaled-steroids'],
  ['Losartan + HCT', 'angiotensin-blockers'],
  ['Losartan/Hydrochlorothiazide 50/12.5', 'angiotensin-blockers'],
  ['Amlodipine + Valsartan', 'calcium-channel-blockers'],
  ['Amlodipine besylate 5 mg', 'calcium-channel-blockers'],
  ['Metformin HCl 500 mg', 'oral-antidiabetics'],
  ['Sitagliptin/Metformin 50/1000', 'oral-antidiabetics'],
  ['ميتفورمين وغليمبيريد', 'oral-antidiabetics'],
  ['Insulin human mixed 30/70', 'insulins'],
  ['Mixtard 30/70', 'insulins'],
  ['Omeprazole + Amoxicillin + Clarithromycin', 'proton-pump-inhibitors'],
  ['Esomeprazole magnesium 40 mg', 'proton-pump-inhibitors'],
  ['Ferrous sulfate + Folic acid', 'minerals'],
  ['Calcium carbonate + Vitamin D3 600 mg/400 IU', 'minerals'],
  ['وارفارين 5 ملغ', 'anticoagulants'],
];

describe('names as clinics write them', () => {
  it('stay compared, but for a shortened substance the list has only whole', () => {
    const lost = TYPICAL.filter(
      ([name, group]) => check([name], group, 'التتراسيكلينات').state !== 'clear',
    );
    expect(lost.map(([name]) => name)).toEqual(['Losartan + HCT']);
  });

  it('are every published name, alone, with its strength and its form', () => {
    const lost = DRUGS_2026_1.items.flatMap((d) =>
      [d.nameLatin, d.nameAr, ...d.tradeNames]
        .flatMap((n) => [n, `${n} ${d.strength} ${d.form.replaceAll('_', ' ')}`])
        .filter((n) => check([n], d.group, 'Latex').state === 'unchecked'),
    );
    expect(lost).toEqual([]);
  }, 60_000);
});
