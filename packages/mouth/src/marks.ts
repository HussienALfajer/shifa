// The small signs beside a tooth's number, the tones of the legend, and the dots on the solid mouth.
// What lies on the teeth themselves (`marksOf`) is shared with the paper and the patient's copy.
import {
  type Item,
  type Marks,
  type MouthMarks,
  openGap,
  type Recorded,
  recordsOn,
  type Surface,
  type Teeth,
  type ToothValues,
  teethIn,
} from '@shifa/dental-chart';

export {
  isFront,
  isMolar,
  type Marks,
  type MouthMarks,
  marksOf,
  NO_MARKS,
  openGap,
  type Recorded,
  recordsOn,
} from '@shifa/dental-chart';

/** What is said by a small sign beside the tooth's number. */
export const SIGNS = [
  'fracture',
  'root_remnant',
  'periapical_lesion',
  'mobility',
  'impacted',
  'partly_erupted',
  'watch',
  'steel_crown',
  'veneer',
  'post_core',
  'pulpotomy',
  'sealant',
  'fluoride_varnish',
  'space_maintainer',
] as const satisfies readonly Item[];
export type SignItem = (typeof SIGNS)[number];
export interface Sign {
  readonly sign: SignItem | 'note';
  readonly planned: boolean;
}
export type MouthSigns = Readonly<Record<number, readonly Sign[]>>;
export const hasSign = (item: Item): item is SignItem => (SIGNS as readonly Item[]).includes(item);

/** The signs of every tooth that has one; `noted`: the teeth with a note. */
export function signsOf(
  teeth: Teeth,
  records: readonly Recorded[],
  noted: readonly number[] = [],
): MouthSigns {
  const out: Record<number, readonly Sign[]> = {};
  for (const n of teethIn(teeth)) {
    const own = new Map<string, Sign>();
    for (const { values } of recordsOn(records, n)) {
      if (!hasSign(values.item)) continue;
      const planned = values.status === 'planned';
      own.set(`${values.item}-${String(planned)}`, { sign: values.item, planned });
    }
    if (noted.includes(n)) own.set('note', { sign: 'note', planned: false });
    if (own.size > 0) out[n] = [...own.values()];
  }
  return out;
}

/** What a mark is, for the dots beside the teeth and the legend. */
export const TONES = [
  'caries',
  'fill',
  'crown',
  'canal',
  'implant',
  'extracted',
  'missing',
  'planned',
  'out',
] as const;
export type Tone = (typeof TONES)[number];

const TONE_OF: Partial<Record<Item, Tone>> = {
  caries: 'caries',
  filling: 'fill',
  crown: 'crown',
  bridge: 'crown',
  root_canal: 'canal',
  implant: 'implant',
  extracted: 'extracted',
  missing: 'missing',
};
/** The tone of one record, for its line on the card; null: it has a sign of its own, or none. */
export function toneOf({ item, status }: Pick<ToothValues, 'item' | 'status'>): Tone | null {
  const tone = TONE_OF[item] ?? null;
  if (tone === null || status !== 'planned') return tone;
  return item === 'extracted' ? 'out' : 'planned';
}

/** The tones and signs that are on this mouth now, in the legend's order. */
export function shownOn(
  marks: MouthMarks,
  signs: MouthSigns,
): { tones: Tone[]; signs: Sign['sign'][] } {
  const all = Object.values(marks);
  const there: Readonly<Record<Tone, boolean>> = {
    caries: all.some((m) => m.caries.length > 0),
    fill: all.some((m) => m.fill.length > 0),
    crown: all.some((m) => m.crown),
    canal: all.some((m) => m.canal),
    implant: all.some((m) => m.implant),
    extracted: all.some((m) => m.gone === 'extracted'),
    missing: all.some((m) => m.gone === 'missing'),
    planned: all.some((m) => m.planFill.length > 0 || m.crownPlan || m.canalPlan || m.implantPlan),
    out: all.some((m) => m.out),
  };
  const own = new Set(Object.values(signs).flatMap((s) => s.map((x) => x.sign)));
  return {
    tones: TONES.filter((t) => there[t]),
    signs: [...SIGNS, 'note' as const].filter((s) => own.has(s)),
  };
}

/** What stands on a side is said beside the tooth on the solid mouth; an implant and an empty place
 * in its middle. */
export function dotOf(m: Marks, s: Surface): Tone | 'implantPlan' | null {
  if (s === 'O') {
    // A bridge or a crown that is only planned does not fill the gap yet.
    if (m.implantPlan && (m.bridge === 'planned' || m.crownPlan)) return 'implantPlan';
    if (m.implant) return 'implant';
    return openGap(m) ? m.gone : null;
  }
  if (m.gone) return null;
  if (m.caries.includes(s)) return 'caries';
  if (m.planFill.includes(s)) return 'planned';
  return (s === 'B' || s === 'L' || s === 'V') && m.fill.includes(s) ? 'fill' : null;
}
