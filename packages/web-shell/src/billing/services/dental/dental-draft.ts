// A dental treatment of the price list as it is edited (slice B-02-03; design/screens/dental-plans/list; spec
// B-02a criteria 1–3): the price and state are the service's (`../draft.ts`), the rest its dental details.
// What it is counted by follows its sign on the chart, so that a plan can always hold it.
import type { Schemas } from '@shifa/api-client-ts';
import { ITEM_RULES, ITEMS, type Item, isFound } from '@shifa/dental-chart';
import { PER, type Per, TOOTH_KINDS, type ToothKind } from '@shifa/dental-plans/kinds';
import type { Currency } from '@shifa/money';
import type { Fit, ServiceDental } from '../../../clinical/plans/words.ts';
import type { Service } from '../../setup-data.ts';
import { draftOf, newDraft, type ServiceDraft } from '../draft.ts';

export type DentalInput = Schemas['ServiceDentalInput'];
export const MINUTES = { min: 5, max: 480, step: 5, usual: 30 } as const;

export interface TreatmentDraft {
  service: ServiceDraft;
  dental: DentalInput;
}

const NEW: DentalInput = {
  fits: [],
  teeth: [],
  per: 'visit',
  minutes: MINUTES.usual,
  lab: false,
  consentKind: null,
  nameEn: null,
  plain: '',
};
export function inputOf(read: ServiceDental): DentalInput {
  const { fits, teeth, per, minutes, lab, consentKind, nameEn, plain } = read;
  return { fits, teeth, per, minutes, lab, consentKind, nameEn, plain };
}
export const newTreatment = (currency: Currency): TreatmentDraft => ({
  service: newDraft(currency),
  dental: NEW,
});
export const treatmentOf = (s: Service): TreatmentDraft => ({
  service: draftOf(s),
  dental: s.dental === null ? { ...NEW, plain: s.name } : inputOf(s.dental),
});

/** What a sign or a set of teeth is on a Select. */
export const fitsKey = (fits: readonly Fit[]) =>
  fits.map((f) => [f.item, ...f.details].join('.')).join('+');
export const teethKey = (teeth: readonly ToothKind[]) => [...teeth].sort().join('+');

/** Every sign a treatment can have, the usual one first of each item: any material, then each one. */
export const SIGNS: readonly (readonly Fit[])[] = [
  [],
  ...ITEMS.filter((i) => !isFound(i)).flatMap((item) => [
    [{ item, details: [] }],
    ...(ITEM_RULES[item].details ?? []).map((d) => [{ item, details: [d] }]),
  ]),
];
/** «الأسنان الدائمة». */
export const GROWN = TOOTH_KINDS.filter((k) => k !== 'milk');
export const TEETH: readonly (readonly ToothKind[])[] = [
  [],
  GROWN,
  ...TOOTH_KINDS.map((k): readonly ToothKind[] => [k]),
];

/** What a treatment of this sign can be counted by. */
export function persOf(fits: readonly Fit[]): readonly Per[] {
  const [first] = fits;
  if (first === undefined) return ['mouth', 'visit'];
  const all = fits.map((f) => pers(f.item));
  return PER.filter((p) => all.every((of) => of.includes(p)));
}
function pers(item: Item): readonly Per[] {
  if (item === 'denture') return ['arch', 'visit'];
  return ITEM_RULES[item].on === 'area'
    ? ['quadrant', 'arch', 'mouth', 'visit']
    : ['tooth', 'unit', 'visit'];
}
/** On no tooth, no teeth are asked for. */
export const isOnTeeth = (fits: readonly Fit[]) =>
  fits.length > 0 && fits.every((f) => ITEM_RULES[f.item].on !== 'area');

export function withSign(dental: DentalInput, fits: readonly Fit[]): DentalInput {
  const can = persOf(fits);
  // One that was on no tooth was counted by nothing of the chart: the usual of its sign.
  const per =
    dental.fits.length > 0 && can.includes(dental.per)
      ? dental.per
      : fits[0]?.item === 'bridge'
        ? 'unit'
        : (can[0] ?? 'visit');
  return {
    ...dental,
    fits: fits.map((f) => ({ ...f, details: [...f.details] })),
    per,
    teeth: isOnTeeth(fits) ? dental.teeth : [],
  };
}

export type DentalProblem = 'plain' | 'minutes';
export function dentalProblems(dental: DentalInput): DentalProblem[] {
  const { minutes, plain } = dental;
  return [
    ...(plain.trim() === '' ? ['plain' as const] : []),
    ...(minutes < MINUTES.min || minutes > MINUTES.max ? ['minutes' as const] : []),
  ];
}
/** The details as they are sent; null: nothing of them changed. */
export function dentalBody(dental: DentalInput, read: ServiceDental | null): DentalInput | null {
  const { nameEn, plain } = dental;
  const said = { ...dental, plain: plain.trim(), nameEn: nameEn?.trim() ? nameEn.trim() : null };
  return read !== null && JSON.stringify(said) === JSON.stringify({ ...said, ...inputOf(read) })
    ? null
    : said;
}
