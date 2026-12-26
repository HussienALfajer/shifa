// Spec A-08 criteria 14, 15 (audit PAT-01, second look): people name an allergy by a family that is
// often wider than Shifa's group of that name: «سلفا» is also furosemide, «يود» amiodarone. A drug
// of the family outside the group is `related` or `unchecked`, never `clear`. Asked of every group.
import { describe, expect, it } from 'vitest';
import { type AllergyTables, allergyChecker } from '../src/allergy-check.ts';
import { RELATED_DRUGS, RELATED_SUBSTANCES, WHOLE_GROUPS } from '../src/allergy-families.ts';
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
const drugs = [...new Map(DRUGS_2026_1.items.map((d) => [d.nameLatin, d])).values()];

function stateOf(name: string, agent: string) {
  const item = drugs.find((d) => d.nameLatin === name);
  if (!item) throw new Error(`not in the list: ${name}`);
  const drug = { names: [item.nameLatin, item.nameAr], group: item.group, free: false };
  return checker.check(drug, [{ agent }], true).state;
}

const SULFONAMIDES_ELSEWHERE = [
  'Furosemide',
  'Hydrochlorothiazide',
  'Losartan + Hydrochlorothiazide',
  'Valsartan + Hydrochlorothiazide',
  'Indapamide',
  'Glibenclamide',
  'Gliclazide',
  'Glimepiride',
  'Celecoxib',
  'Sumatriptan',
  'Tamsulosin',
];

/** Everyday names, and drugs they reach that stand in other groups. */
const REACHES: readonly (readonly [names: readonly string[], drugs: readonly string[]])[] = [
  [
    [
      'سلفا',
      'السلفوناميدات (السلفا)',
      'Sulfonamides',
      'sulfa',
      'مركبات السلفا',
      'السلفا ومشتقاتها',
      'مشتقات السلفا',
      'باكتريم',
      'Sulfasalazine',
    ],
    [...SULFONAMIDES_ELSEWHERE, 'Sulfasalazine', 'Silver sulfadiazine'],
  ],
  [
    [
      'يود',
      'اليود',
      'Iodine',
      'Iodine compounds',
      'مركبات اليود',
      'اليود ومشتقاته',
      'اليود الموضعي (البوفيدون)',
      'اليود الموضعي ومشتقاته',
      'المواد الظليلة اليودية',
    ],
    ['Amiodarone'],
  ],
  [['المواد الظليلة اليودية', 'Iodinated contrast media'], ['Povidone-iodine']],
  [
    ['مضادات الالتهاب', 'مضادات الالتهاب غير الستيروئيدية', 'Non-steroidal anti-inflammatories'],
    ['Aspirin', 'Mesalazine', 'Sulfasalazine'],
  ],
  [
    ['مسكنات', 'المسكنات', 'painkillers'],
    ['Paracetamol', 'Diclofenac', 'Tramadol'],
  ],
  [
    ['المسكنات الأفيونية', 'Opioids'],
    ['Dextromethorphan', 'Loperamide'],
  ],
  [
    ['مضادات حيوية', 'المضادات الحيوية', 'antibiotics', 'مضادات جرثومية أخرى'],
    ['Amoxicillin', 'Azithromycin', 'Ciprofloxacin', 'Metronidazole', 'Isoniazid'],
  ],
  [
    ['كورتيزون', 'الكورتيزون ومشتقاته', 'cortisone', 'steroids', 'الستيروئيدات الجهازية'],
    ['Budesonide', 'Clobetasol', 'Mometasone', 'Dexamethasone + Tobramycin'],
  ],
  [
    ['أسبرين', 'أسبرين ومشتقاته', 'مشتقات الأسبرين', 'الساليسيلات', 'Salicylates'],
    ['Ibuprofen', 'Diclofenac', 'Naproxen', 'Mesalazine', 'Sulfasalazine'],
  ],
  [
    ['بنسلين', 'البنسلين ومشتقاته', 'البنسلينات', 'Penicillins', 'أموكسيسيلين ومشتقاته'],
    ['Cefalexin', 'Ceftriaxone', 'Cefixime'],
  ],
  [
    ['السيفالوسبورينات', 'السيفالوسبورينات ومشتقاتها', 'Cephalosporins'],
    ['Amoxicillin', 'Flucloxacillin', 'Benzathine benzylpenicillin'],
  ],
  [['حاصرات بيتا', 'Beta blockers'], ['Timolol']],
  [
    ['مضادات الهيستامين', 'Antihistamines'],
    ['Olopatadine', 'Dimenhydrinate'],
  ],
  [['المطهرات', 'Antiseptics'], ['Povidone-iodine']],
  [['المدرات', 'Diuretics'], ['Losartan + Hydrochlorothiazide']],
  [['حاصرات الكالسيوم', 'Calcium-channel blockers'], ['Flunarizine']],
  [
    ['مثبطات الخميرة المحولة', 'ACE inhibitors'],
    ['Losartan', 'Valsartan'],
  ],
  [['حاصرات الأنجيوتنسين', 'Angiotensin receptor blockers'], ['Enalapril']],
  [['مضادات الصرع العطرية', 'Aromatic antiepileptics'], ['Valproate']],
  [
    ['مضادات صرع أخرى', 'Other antiepileptics'],
    ['Carbamazepine', 'Clonazepam'],
  ],
  [['المهدئات والمنومات', 'Sedatives and hypnotics'], ['Phenobarbital']],
  [
    ['مرخيات العضلات', 'Muscle relaxants'],
    ['Orphenadrine + Paracetamol', 'Diazepam'],
  ],
  [
    ['مضادات الطفيليات', 'Antiparasitics'],
    ['Permethrin', 'Metronidazole'],
  ],
  [['الفيتامينات', 'Vitamins'], ['Ferrous fumarate + Folic acid']],
];

describe('a drug outside the group that the name of the allergy reaches', () => {
  it.each(REACHES.flatMap(([names, reached]) => names.map((agent) => [agent, reached] as const)))(
    '%s',
    (agent, reached) => {
      expect(reached.filter((name) => stateOf(name, agent) === 'clear')).toEqual([]);
    },
  );
});

describe('the name of a group', () => {
  const TYPED = (ar: string, en: string) => [ar, en, `مشتقات ${ar}`, `${ar} ومشتقاتها`];

  it('is understood alone only where the group holds the whole family', () => {
    const silent = DRUGS_2026_1.groups
      .filter((g) => !WHOLE_GROUPS.has(g.key))
      .flatMap(({ key, nameAr, nameEn }) => {
        // Some names are also a medicine's or an agent's own: those are compared as such.
        const own = [...ALLERGENS_2026_1.items, ...drugs.map((d) => ({ nameEn: d.nameLatin }))];
        const names = own.some((a) => a.nameEn === nameEn)
          ? TYPED(nameAr, nameEn).slice(2)
          : TYPED(nameAr, nameEn);
        return names.filter((n) => checker.knows(n)).map((n) => `${key} · ${n}`);
      });
    expect(silent).toEqual([]);
  });

  /** How the names of a family's medicines are recognised, wherever the list has put them. */
  const STEMS: Readonly<Record<string, RegExp>> = {
    paracetamol: /paracetamol(?! \+ codeine)/iu,
    salicylates: /salicyl|aspirin/iu,
    penicillins: /cillin/iu,
    cephalosporins: /^cef/iu,
    macrolides: /thromycin/iu,
    lincosamides: /clinda|lincomycin/iu,
    tetracyclines: /cycline$/iu,
    quinolones: /oxacin/iu,
    aminoglycosides: /tobramycin|gentamicin|neomycin|amikacin|streptomycin/iu,
    nitroimidazoles: /nidazole/iu,
    'proton-pump-inhibitors': /prazole/iu,
    insulins: /insulin/iu,
  };

  it('holds every medicine of the family where it is called whole', () => {
    expect(Object.keys(STEMS).sort()).toEqual([...WHOLE_GROUPS].sort());
    const elsewhere = Object.entries(STEMS).flatMap(([key, stem]) =>
      drugs
        .filter((d) => d.group !== key && stem.test(d.nameLatin))
        .map((d) => `${key} · ${d.nameLatin}`),
    );
    expect(elsewhere).toEqual([]);
  });

  it.each([...WHOLE_GROUPS])('%s: known, and an unlike drug is clear', (key) => {
    const group = DRUGS_2026_1.groups.find((g) => g.key === key);
    if (!group) throw new Error(`no such group: ${key}`);
    for (const name of TYPED(group.nameAr, group.nameEn)) {
      expect([name, checker.knows(name)]).toEqual([name, true]);
      expect([name, stateOf('Levothyroxine', name)]).toEqual([name, 'clear']);
    }
  });
});

describe('the drugs kept as related to a family', () => {
  it('are of the list, in another group', () => {
    for (const [key, names] of Object.entries(RELATED_DRUGS)) {
      for (const name of names) {
        const found = drugs.filter((d) => d.nameLatin.split(' + ').includes(name));
        expect([key, name, found.length > 0]).toEqual([key, name, true]);
        expect(found.map((d) => d.group)).not.toContain(key);
      }
    }
  });

  it('and the substances of one kind are of the list, in more than one group', () => {
    for (const kind of RELATED_SUBSTANCES) {
      const groups = kind.map((name) => drugs.find((d) => d.nameLatin === name)?.group);
      expect([kind, groups.includes(undefined), new Set(groups).size > 1]).toEqual([
        kind,
        false,
        true,
      ]);
    }
  });

  it.each(['سلفا', 'باكتريم'])('%s warns as «قد يتشارك»', (agent) => {
    for (const name of SULFONAMIDES_ELSEWHERE) {
      expect([name, stateOf(name, agent)]).toEqual([name, 'related']);
    }
    // Of the same groups, and no sulfonamide.
    for (const name of ['Spironolactone', 'Metformin', 'Losartan', 'Zolmitriptan', 'Paracetamol']) {
      expect([name, stateOf(name, agent)]).toEqual([name, 'clear']);
    }
  });

  it('are found by an Arabic name alone, and asked about where only the group is known', () => {
    const name = drugs.find((d) => d.nameLatin === 'Furosemide')?.nameAr ?? '';
    const check = (typed: string, group: string | null) =>
      checker.check({ names: [typed], group, free: group === null }, [{ agent: 'سلفا' }], true);
    expect(check(`${name} 40`, null).state).toBe('related');
    // A clinic's own drug of a group that has some: nothing says it is none of them.
    expect(check('xyz', 'diuretics').state).toBe('related');
    expect(check('xyz', 'vitamins').state).toBe('clear');
  });
});
