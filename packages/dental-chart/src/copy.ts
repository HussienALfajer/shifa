// The mouth as the patient gets it, on paper and in the app (spec B-01b criteria 6, 12, 13): a copy
// of one day in ready words, which nothing recorded later changes; and what changed in the mouth
// since a copy was sent (criterion 18).
import type { Item } from './items.ts';
import { type Marks, marksOf, NO_MARKS } from './marks.ts';
import { isPlanned, type Mouth, standing, type ToothHeld } from './mouth.ts';
import type { Area } from './teeth.ts';
import {
  type Listener,
  type PatientTooth,
  type PatientWide,
  patientTooth,
  patientWide,
  placesIn,
} from './tell.ts';

export interface CopiedTooth extends PatientTooth {
  readonly marks: Marks;
}
export interface MouthCopy {
  /** The day of the mouth it shows. */
  readonly takenOn: string;
  readonly doctorName: string;
  readonly clinicName: string;
  readonly to: Listener;
  /** Every tooth that stands, from the patient's right to left, the upper ones first. */
  readonly teeth: readonly CopiedTooth[];
  readonly whole: readonly PatientWide[];
}

/** `mouth` in the patient's words; what ended, the notes and the diagnoses are not in it. */
export function mouthCopy(
  mouth: Mouth,
  head: Pick<MouthCopy, 'takenOn' | 'doctorName' | 'clinicName' | 'to'>,
): MouthCopy {
  const marks = marksOf(mouth.teeth, standing(mouth.records));
  return {
    ...head,
    teeth: placesIn(mouth).map((place) => ({
      ...patientTooth(mouth, place, head.to),
      marks: place.beside ? NO_MARKS : (marks[place.tooth] ?? NO_MARKS),
    })),
    whole: patientWide(mouth),
  };
}

/** A record a copy was made of: where it is and what of it the patient sees. */
export interface SentRecord {
  readonly recordId: string;
  readonly tooth: number | null;
  readonly beside: boolean;
  readonly area: Area | null;
  readonly item: Item;
  readonly planned: boolean;
  /** The rest of what is seen, only ever compared. */
  readonly seen: string;
}
const seenOf = ({ values: v }: ToothHeld) =>
  JSON.stringify([
    v.surfaces.toSorted(),
    v.reason,
    v.reasonText,
    v.referred,
    v.role,
    // A denture is told by its kind; of the rest the patient is not told the detail.
    v.item === 'denture' ? v.detail : null,
  ]);
const sentOf = (r: ToothHeld): SentRecord => ({
  recordId: r.id,
  tooth: r.tooth,
  beside: r.beside,
  area: r.area,
  item: r.values.item,
  planned: isPlanned(r.values),
  seen: seenOf(r),
});
const placeKey = (tooth: number, beside: boolean) => `${String(tooth)} ${String(beside)}`;
/** What stands and is in the copy: not what waits on a tooth that has no place any more. */
export function sentRecords(mouth: Mouth): SentRecord[] {
  const places = new Set(placesIn(mouth).map((p) => placeKey(p.tooth, p.beside)));
  return standing(mouth.records)
    .filter((r) => r.tooth === null || places.has(placeKey(r.tooth, r.beside)))
    .map(sentOf);
}

export const CHANGES = ['wrong', 'ended', 'new'] as const;
export interface CopyChange {
  readonly tooth: number | null;
  readonly beside: boolean;
  readonly area: Area | null;
  readonly item: Item;
  readonly planned: boolean;
  readonly how: (typeof CHANGES)[number];
}
const changeOf = (
  { tooth, beside, area, item, planned }: SentRecord,
  how: CopyChange['how'],
): CopyChange => ({ tooth, beside, area, item, planned, how });

/** What is different in `mouth` from the one that was sent, as far as the patient would see it. */
export function changesSince(sent: readonly SentRecord[], mouth: Mouth): CopyChange[] {
  const now = new Map(sentRecords(mouth).map((r) => [r.recordId, r]));
  const wrong = new Set(mouth.records.flatMap((r) => (r.ended?.how === 'wrong' ? [r.id] : [])));
  const isSame = (a: SentRecord, b: SentRecord | undefined) =>
    b?.item === a.item && b.planned === a.planned && b.seen === a.seen;
  const old = new Map(sent.map((s) => [s.recordId, s]));
  const gone = sent.filter((was) => !now.has(was.recordId));
  const fresh = [...now.values()].filter((r) => !old.has(r.recordId));
  // Taken off and said again in the same words, it reads as it did.
  const again = new Set<SentRecord>();
  for (const was of gone) {
    const twin = fresh.find(
      (r) =>
        !again.has(r) &&
        isSame(was, r) &&
        r.tooth === was.tooth &&
        r.beside === was.beside &&
        r.area === was.area,
    );
    if (twin) again.add(was).add(twin);
  }
  const changed = sent.flatMap((was): CopyChange[] => {
    const is = now.get(was.recordId);
    if (!is) {
      return again.has(was) ? [] : [changeOf(was, wrong.has(was.recordId) ? 'wrong' : 'ended')];
    }
    if (is.planned !== was.planned) return [changeOf(was, 'ended'), changeOf(is, 'new')];
    return isSame(was, is) ? [] : [changeOf(is, 'new')];
  });
  // The units of a bridge on one tooth, or two alike, are one line.
  const all = [
    ...changed,
    ...fresh.filter((r) => !again.has(r)).map((r) => changeOf(r, 'new')),
  ].map((c) => [JSON.stringify(c), c] as const);
  return [...new Map(all).values()];
}
