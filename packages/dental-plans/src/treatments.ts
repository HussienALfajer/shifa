// What a treatment of the price list is on the teeth (spec B-02a criteria 1–3, 6): what of the chart
// it treats, on which teeth, what it is counted by; which treatments fit a planned record, and how
// many of its unit that makes.
import { type Area, type Detail, type Item, isFront, isMilk, isMolar } from '@shifa/dental-chart';

export const TOOTH_KINDS = ['front', 'premolar', 'molar', 'milk'] as const;
export type ToothKind = (typeof TOOTH_KINDS)[number];

/** What a treatment is counted by. */
export const PER = ['tooth', 'unit', 'quadrant', 'arch', 'mouth', 'visit'] as const;
export type Per = (typeof PER)[number];

/** The kinds of consent of B-02c. */
export const CONSENT_KINDS = [
  'general',
  'extraction',
  'root_canal',
  'implant',
  'orthodontics',
  'whitening',
] as const;
export type ConsentKind = (typeof CONSENT_KINDS)[number];

export interface Treats {
  readonly item: Item;
  /** Of these materials; none: of any. */
  readonly details: readonly Detail[];
}
export interface Treatment {
  /** What it treats on the chart; none: it is not on the chart. */
  readonly fits: readonly Treats[];
  /** None: any tooth. */
  readonly teeth: readonly ToothKind[];
  readonly per: Per;
}

/** A planned record as the chart holds it: one of them, or each unit of a bridge. */
export interface PlannedUnit {
  readonly tooth: number | null;
  readonly area: Area | null;
  readonly values: { readonly item: Item; readonly detail: string | null };
}

export function kindOfTooth(tooth: number): ToothKind {
  if (isMilk(tooth)) return 'milk';
  if (isFront(tooth)) return 'front';
  return isMolar(tooth) ? 'molar' : 'premolar';
}

const QUADRANTS: Readonly<Record<Area, number>> = {
  mouth: 4,
  upper: 2,
  lower: 2,
  q1: 1,
  q2: 1,
  q3: 1,
  q4: 1,
};
const ARCHES: Readonly<Partial<Record<Area, number>>> = { mouth: 2, upper: 1, lower: 1 };

/** How many of its unit a treatment makes on these records; 0: it cannot be counted on them. */
export function countOf(per: Per, units: readonly PlannedUnit[]): number {
  const [first] = units;
  if (!first) return 0;
  switch (per) {
    case 'tooth':
    case 'unit':
      return units.every((u) => u.tooth !== null) ? units.length : 0;
    case 'quadrant':
      return first.area ? QUADRANTS[first.area] : 0;
    case 'arch':
      return first.area ? (ARCHES[first.area] ?? 0) : 0;
    case 'mouth':
      return first.area === null || first.area === 'mouth' ? 1 : 0;
    case 'visit':
      return 1;
  }
}

/** A record that does not say its material fits every one of them: the dentist picks (criterion 3). */
const treats = ({ fits }: Treatment, { item, detail }: PlannedUnit['values']) =>
  fits.some(
    (f) =>
      f.item === item &&
      (f.details.length === 0 || detail === null || f.details.some((d) => d === detail)),
  );

/** Whether the treatment carries out these planned records: one, or the units of one bridge. */
export const fitsRecords = (treatment: Treatment, units: readonly PlannedUnit[]): boolean =>
  units.length > 0 &&
  countOf(treatment.per, units) > 0 &&
  units.every(
    ({ tooth, values }) =>
      treats(treatment, values) &&
      (tooth === null ||
        treatment.teeth.length === 0 ||
        treatment.teeth.includes(kindOfTooth(tooth))),
  );

/** Added to a plan from the list, with nothing on the teeth (criterion 5). */
export const needsNoRecord = ({ per }: Pick<Treatment, 'per'>): boolean =>
  per === 'mouth' || per === 'visit';
