// What is about to be done, and to which teeth: read by the page before the work and by the note.
import { toothName } from '../words.ts';
import type { Work } from './model.ts';

export interface OpTooth {
  n: number;
  /** Why it is extracted, or what is done to it. */
  reason: string;
  /** The day of its last x-ray. */
  film?: string;
  /** No signed consent for this one, where the others have it. */
  unsigned?: true;
  /** Planned too, and not chosen for this operation yet. */
  also?: boolean;
}
const UPPER = [1, 2, 5, 6];
const RIGHT = [1, 4, 5, 8];
export const sideOf = (n: number): readonly [string, string] => [
  UPPER.includes(Math.floor(n / 10)) ? 'فوق' : 'تحت',
  RIGHT.includes(Math.floor(n / 10)) ? 'يمين' : 'يسار',
];
/** «السن 38، تحت يسار»: the words the dentist confirms, on the button itself. */
export const sureOf = (teeth: readonly OpTooth[]) => {
  const at = (t: OpTooth) => sideOf(t.n).join(' ');
  const [one] = teeth;
  return teeth.length === 1 && one
    ? `أؤكد السن ${String(one.n)}، ${at(one)}`
    : `أؤكد: ${teeth.map((t) => `السن ${String(t.n)} ${at(t)}`).join('، و')}`;
};
export interface Op {
  kind: Work;
  /** «تم اليوم», with its charge; else the work begins. */
  done: boolean;
  tooth: string;
  /** What is done, as it is written on the chart. */
  name: string;
  place: string;
  charge: string;
  consent: 'signed' | 'none' | 'unknown';
  /** The day of the signature. */
  signed: string;
  /** The teeth of an operation, named and confirmed once before it opens (B-03c 2). */
  teeth?: readonly OpTooth[];
  /** The price of each of them, where there may be more than one. */
  each?: number;
  /** Another surgery, in its own words: «تصريف خراج السن 46». */
  words?: string;
}
/** The teeth without a signature, in words. */
export const unsignedOf = (op: Op) =>
  (op.teeth ?? [])
    .filter((t) => t.unsigned)
    .map((t) => String(t.n))
    .join(' و');
/** The operation with the teeth that are ticked now, and no word of the others. */
export function only(op: Op, off: readonly number[]): Op {
  const teeth = op.teeth?.filter((t) => !off.includes(t.n));
  if (!teeth || op.words) return op;
  const some = op.teeth?.some((t) => t.unsigned) ?? false;
  return {
    ...op,
    teeth,
    tooth: teeth.map((t) => String(t.n)).join(' و'),
    place: teeth.map((t) => toothName(t.n)).join('، و'),
    charge: op.each
      ? `${String(op.each * teeth.length).replace(/\B(?=(\d{3})+$)/g, ',')} ل.ت`
      : op.charge,
    consent:
      op.consent === 'unknown' || !some
        ? op.consent
        : teeth.some((t) => t.unsigned)
          ? 'none'
          : 'signed',
  };
}
