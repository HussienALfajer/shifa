// What the everyday name of an allergy reaches beyond the drug group of that name (spec A-08
// criteria 14, 15; audit PAT-01). Judged by hand over list 2026.1, and part of what the list's named
// reviewer reviews; a new list version is judged again (allergy-families.test.ts asks).

/**
 * The groups that hold every medicine of the family they are named after, or are `related` to those
 * they do not. Only their names, and «ومشتقاته» or «مجموعة» beside them, are understood: the name of
 * any other group is a use («المدرات», «المطهرات») or a family wider than its members («مركبات
 * اليود»), so what it does not match is left unchecked.
 */
export const WHOLE_GROUPS: ReadonlySet<string> = new Set([
  'paracetamol',
  'salicylates',
  'penicillins',
  'cephalosporins',
  'macrolides',
  'lincosamides',
  'tetracyclines',
  'quinolones',
  'aminoglycosides',
  'nitroimidazoles',
  'proton-pump-inhibitors',
  'insulins',
]);

/** Medicines outside a sulfonamide's groups whose product information names that allergy. */
const SULFONAMIDE_DRUGS = [
  'Furosemide',
  'Hydrochlorothiazide',
  'Indapamide',
  'Glibenclamide',
  'Gliclazide',
  'Glimepiride',
  'Celecoxib',
  'Sumatriptan',
  'Tamsulosin',
];

/**
 * By the key of a group, or the id of an agent that no group stands for: medicines of other groups,
 * by their Latin names, that may share with it. They warn as `related` («قد يتشارك»).
 */
export const RELATED_DRUGS: Readonly<Record<string, readonly string[]>> = {
  sulfonamides: SULFONAMIDE_DRUGS,
  sulfasalazine: SULFONAMIDE_DRUGS,
  iodine: ['Amiodarone'],
  'iodinated-contrast': ['Amiodarone', 'Povidone-iodine'],
};

/**
 * Substances of one kind, by their Latin names, that the list keeps in different groups by use: an
 * allergy to one warns of the others as `related`, both ways. A whole group is not named: ondansetron
 * stands beside dimenhydrinate and shares nothing with diphenhydramine.
 */
export const RELATED_SUBSTANCES: readonly (readonly string[])[] = [
  // Dimenhydrinate is a salt of diphenhydramine.
  ['Diphenhydramine', 'Dimenhydrinate'],
  // Sulfasalazine is split into mesalazine.
  ['Sulfasalazine', 'Mesalazine'],
  // Taken, inhaled or put on the skin.
  [
    'Betamethasone',
    'Dexamethasone',
    'Hydrocortisone',
    'Methylprednisolone',
    'Prednisolone',
    'Beclometasone',
    'Budesonide',
    'Fluticasone',
    'Mometasone',
    'Clobetasol',
  ],
  // Tablets and eye drops.
  ['Atenolol', 'Bisoprolol', 'Carvedilol', 'Metoprolol', 'Nebivolol', 'Propranolol', 'Timolol'],
];
