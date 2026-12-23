// What a drug of the platform's list holds (spec A-08 criterion 1; CLN-16, CLN-37; OD-10; slice
// A-08-02) and the short way the versions write it. One item is one medicine at one strength in one
// form; the names, the groups and their Arabic are Shifa's own wording. No code of a
// classification whose owner does not let it be distributed is stored here.
import type { DrugGroup } from './groups.ts';

/** The forms a drug comes in, each with the way it is given. */
export const DRUG_FORM_ROUTES = {
  tablet: 'oral',
  chewable: 'oral',
  effervescent: 'oral',
  capsule: 'oral',
  syrup: 'oral',
  suspension: 'oral',
  oral_drops: 'oral',
  sachet: 'oral',
  lozenge: 'mouth',
  mouthwash: 'mouth',
  oral_gel: 'mouth',
  sublingual: 'mouth',
  cream: 'skin',
  ointment: 'skin',
  gel: 'skin',
  lotion: 'skin',
  solution: 'skin',
  shampoo: 'skin',
  powder: 'skin',
  patch: 'skin',
  eye_drops: 'eye',
  eye_ointment: 'eye',
  ear_drops: 'ear',
  nasal_drops: 'nose',
  nasal_spray: 'nose',
  inhaler: 'inhaled',
  nebuliser: 'inhaled',
  suppository: 'rectal',
  enema: 'rectal',
  vaginal_tablet: 'vaginal',
  vaginal_cream: 'vaginal',
  injection: 'injection',
  other: 'other',
} as const;
export type DrugForm = keyof typeof DRUG_FORM_ROUTES;
export type DrugRoute = (typeof DRUG_FORM_ROUTES)[DrugForm];

export interface DrugItem {
  /** `<latin name>-<strength>-<form>` in small letters; it keeps its meaning over every version. */
  readonly id: string;
  /** Parts of a combination are joined by ` + `. */
  readonly nameLatin: string;
  readonly nameAr: string;
  /** As printed, such as `500 mg` or `120 mg/5 mL`. */
  readonly strength: string;
  readonly form: DrugForm;
  readonly route: DrugRoute;
  /** A key of the version's group table. */
  readonly group: string;
  /** Common trade names, for the search. */
  readonly tradeNames: readonly string[];
  /** «يحتاج وصفة خاصة». */
  readonly special: boolean;
}

export interface DrugList {
  /** Shown as «2026.1». */
  readonly version: string;
  readonly groups: readonly DrugGroup[];
  readonly items: readonly DrugItem[];
}

const slug = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll('%', ' pct')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** One presentation: the strength, then the form, such as `['500 mg', 'tablet']`. */
export type Presentation = readonly [strength: string, form: DrugForm];

/** One medicine and the strengths and forms it is listed in. */
export function drug(
  nameLatin: string,
  nameAr: string,
  group: string,
  presentations: readonly Presentation[],
  { trade = [], special = false }: { trade?: readonly string[]; special?: boolean } = {},
): DrugItem[] {
  return presentations.map(([strength, form]) => ({
    id: slug(`${nameLatin} ${strength} ${form}`),
    nameLatin,
    nameAr,
    strength,
    form,
    route: DRUG_FORM_ROUTES[form],
    group,
    tradeNames: trade,
    special,
  }));
}
