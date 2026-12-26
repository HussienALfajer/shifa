// Spec A-08 criterion 15 (audit PAT-01): an allergy is free text, often several in one item. `clear`
// is said only when every word of it was understood; the rest is `unchecked`, never hidden behind
// the one name that was recognised. The same matcher answers on the server and on the device.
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
const COTRIMOXAZOLE = 'Sulfamethoxazole + Trimethoprim';

function found(name: string, agent: string) {
  const item = DRUGS_2026_1.items.find((d) => d.nameLatin === name);
  if (!item) throw new Error(`not in the list: ${name}`);
  const drug = { names: [item.nameLatin, item.nameAr], group: item.group, free: false };
  return checker.check(drug, [{ agent }], true);
}

describe('several agents in one text are each compared', () => {
  it.each([
    // The conjunction, attached, apart, before the article and a preposition.
    [COTRIMOXAZOLE, 'بنسلين وسلفا', 'match'],
    [COTRIMOXAZOLE, 'بنسلين و سلفا', 'match'],
    [COTRIMOXAZOLE, 'بنسلين والسلفا', 'match'],
    [COTRIMOXAZOLE, 'حساسية للبنسلين وللسلفا', 'match'],
    [COTRIMOXAZOLE, 'حساسية بالبنسلين وبالسلفا', 'match'],
    [COTRIMOXAZOLE, 'بنسلين أو سلفا', 'match'],
    // Separators.
    [COTRIMOXAZOLE, 'بنسلين، سلفا', 'match'],
    [COTRIMOXAZOLE, 'بنسلين/سلفا', 'match'],
    [COTRIMOXAZOLE, 'بنسلين+سلفا', 'match'],
    [COTRIMOXAZOLE, 'بنسلين - سلفا', 'match'],
    [COTRIMOXAZOLE, 'بنسلين\nسلفا', 'match'],
    // Trade names, a misspelling, Latin.
    [COTRIMOXAZOLE, 'أوغمنتين وباكتريم', 'match'],
    [COTRIMOXAZOLE, 'Augmentin and Bactrim', 'match'],
    [COTRIMOXAZOLE, 'penicillin, sulfonamides', 'match'],
    ['Amoxicillin', 'سلفا وبنسيلين', 'match'],
    ['Diclofenac', 'بنسلين وديكلوفيناك', 'match'],
    // One substance of a listed combination, after another agent.
    [COTRIMOXAZOLE, 'بنسلين وسلفاميتوكسازول', 'match'],
    ['Cefalexin', 'سلفا وبنسلين', 'related'],
  ])('%s · %s: %s', (drug, agent, state) => {
    expect(found(drug, agent)).toEqual({ state, cause: null, met: [{ agent }] });
  });
});

describe('a word nobody understood is never called clear', () => {
  it.each([
    ['Cefaclor', 'سلفا وسيفالوسبورين'],
    ['Diclofenac', 'بنسلين ومسكنات'],
    [COTRIMOXAZOLE, 'بنسلين وزعتر بري'],
    [COTRIMOXAZOLE, 'penicillin and sulfa'],
    [COTRIMOXAZOLE, 'بنسلين، سالفا'],
    [COTRIMOXAZOLE, 'بنسلين وسلفات'],
    ['Paracetamol', 'بنسلين وأدوية أخرى'],
    ['Paracetamol', 'كل المضادات إلا البنسلين'],
    ['Paracetamol', 'بنسلين XR9 q'],
    // «ل» without an article is not read: «لبن» is no «بن».
    [COTRIMOXAZOLE, 'حساسية لبنسلين ولسلفا'],
    // A piece of a drug's name names no substance of its own: its group is not known.
    [COTRIMOXAZOLE, 'سلفات'],
    ['Silver sulfadiazine', 'Sulfamethoxazole'],
    ['Paracetamol', 'حمض'],
    // Only the words around a name.
    ['Paracetamol', 'حساسية دوائية شديدة'],
  ])('%s · %s', (drug, agent) => {
    expect(found(drug, agent)).toEqual({ state: 'unchecked', cause: 'unknown_agent', met: [] });
    expect(checker.knows(agent)).toBe(false);
  });
});

// «ومشتقاته», «مجموعة» and their like widen an allergy to its drug group, which is compared anyway;
// beside anything whose group is not known, or not the whole family, they reach what nobody compared.
describe('a word for the family of an agent', () => {
  const PENICILLIN = [
    'بنسلين ومشتقاته',
    'البنسلين و مشتقاته',
    'مشتقات البنسلين',
    'حساسية من مشتقات البنسلين',
    'مجموعة البنسلين',
    'عائلة البنسلين',
    'بنسلين ومجموعته',
    'مجموعة البنسلينات',
  ];

  it.each(PENICILLIN)('%s: its group is met, another drug is clear', (agent) => {
    expect(found('Amoxicillin', agent).state).toBe('match');
    expect(found('Cefalexin', agent).state).toBe('related');
    expect(found('Paracetamol', agent).state).toBe('clear');
    expect(checker.knows(agent)).toBe(true);
  });

  // The family is wider than the group (allergy-families.test.ts).
  it.each(['مركبات السلفا', 'السلفا ومركباتها', 'مشتقات البنسلين ومشتقات السلفا'])(
    '%s: its group is met, another drug is unchecked',
    (agent) => {
      expect(found(COTRIMOXAZOLE, agent).state).toBe('match');
      expect(found('Paracetamol', agent).state).toBe('unchecked');
    },
  );

  it.each([
    'مشتقات',
    'مشتقات البيض',
    'مشتقات البيض والبنسلين',
    'بنسلين وبيض ومشتقاته',
    // A drug of the list, whose family stands in several groups.
    'هيدروكورتيزون ومشتقاته',
    'بنسلين ومشتقات أخرى',
    'بنسلين ومجموعة أدوية',
    'مجموعة أدوية البنسلين',
    'مشتقات زعتر',
    'بنسلين مشتقات',
  ])('%s: still unchecked', (agent) => {
    expect(found('Paracetamol', agent)).toMatchObject({
      state: 'unchecked',
      cause: 'unknown_agent',
    });
    expect(checker.knows(agent)).toBe(false);
  });
});

describe('a text understood whole stays clear', () => {
  it.each([
    ['Paracetamol', 'بنسلين وسلفا'],
    ['Paracetamol', 'حساسية من البنسلين'],
    ['Paracetamol', 'حساسية شديدة من البنسلين والسلفا'],
    ['Paracetamol', 'لديه تحسس من البنسلين ومن السلفا'],
    ['Paracetamol', 'أوغمنتين 625'],
    ['Paracetamol', 'Augmentin 625mg'],
    ['Paracetamol', 'severe allergy to penicillin'],
    ['Paracetamol', 'بنسلين: طفح جلدي وحكة'],
    // Names that begin with the letters taken for a conjunction or a preposition.
    ['Paracetamol', 'وارفارين'],
    ['Paracetamol', 'ليدوكائين وبنسلين'],
    ['Paracetamol', 'لاتكس وبيض'],
  ])('%s · %s', (drug, agent) => {
    expect(found(drug, agent)).toEqual({ state: 'clear', cause: null, met: [] });
    expect(checker.knows(agent)).toBe(true);
  });
});
