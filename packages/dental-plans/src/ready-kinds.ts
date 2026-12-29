// The treatments Shifa ships (spec B-02a criterion 2; OD-17), without prices and without codes of any
// other list. A clinic's copy is its own once picked, so a change here changes nobody's list; a key
// is never used again for something else. A dentist reads the words before any clinic gets the pack.
import type { Detail, Item } from '@shifa/dental-chart';
import type { ConsentKind, Per, ToothKind, Treatment } from './treatments.ts';

export const READY_GROUPS = [
  'fillings',
  'roots',
  'crowns',
  'dentures',
  'cosmetic',
  'surgery',
  'implants',
  'gums',
  'children',
  'orthodontics',
  'xray',
  'other',
] as const;
export type ReadyGroup = (typeof READY_GROUPS)[number];

export interface ReadyTreatment extends Treatment {
  readonly key: string;
  readonly group: ReadyGroup;
  readonly name: string;
  readonly nameEn: string;
  /** What the patient reads. */
  readonly plain: string;
  readonly minutes: number;
  readonly lab: boolean;
  readonly consentKind: ConsentKind | null;
}

export const GROWN: readonly ToothKind[] = ['front', 'premolar', 'molar'];

interface More {
  readonly on?: readonly [Item, ...Detail[]];
  readonly teeth?: readonly ToothKind[];
  readonly per?: Per;
  readonly lab?: true;
  readonly consent?: ConsentKind;
}
export const ready = (
  key: string,
  group: ReadyGroup,
  [name, plain, nameEn]: readonly [string, string, string],
  minutes: number,
  { on, teeth = [], per = 'tooth', lab, consent }: More = {},
): ReadyTreatment => {
  const [item, ...details] = on ?? [];
  return {
    key,
    group,
    name,
    nameEn,
    plain,
    fits: item === undefined ? [] : [{ item, details }],
    teeth,
    per,
    minutes,
    lab: lab === true,
    consentKind: consent ?? null,
  };
};
