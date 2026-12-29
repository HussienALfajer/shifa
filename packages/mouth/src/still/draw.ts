// What a patient's records look like on the still mouth (OD-335): which cuts go on the picture of a jaw
// and which badges of the legend lie over it. The patient's app has the same rules in Dart
// (packages/shifa_ui/lib/src/widgets/mouth/); a change goes into both.
import { isMilk, isUpper, type Surface } from '@shifa/dental-chart';
import type { Marks } from '../marks.ts';
import type { Cut, Point, StillTooth, unpacked } from './pack.ts';

export type Still = ReturnType<typeof unpacked>;
/** What a mark in the key says. */
export type PatientKind = 'found' | 'watch' | 'has' | 'gone' | 'plan' | 'out';
/** A tooth of the copy, as far as it is drawn. */
export interface DrawnTooth {
  readonly tooth: number;
  readonly beside: boolean;
  readonly marks: Marks;
  /** What was found and has no shape of its own. */
  readonly dot: 'found' | 'watch' | null;
  readonly has: readonly string[];
  readonly plan: readonly string[];
  /** Whether that is a treatment or an extraction. */
  readonly kinds: { readonly plan: 'plan' | 'out' };
}
export interface Badge {
  readonly kind: Exclude<PatientKind, 'out'>;
  readonly at: Point;
  readonly size: number;
}

/** The mouth its teeth belong to: the last molars tell it. */
export function stillOf(teeth: readonly DrawnTooth[]): 'permanent' | 'mixed' | 'primary' {
  const last = Math.max(0, ...teeth.filter((t) => !isMilk(t.tooth)).map((t) => t.tooth % 10));
  return last === 8 ? 'permanent' : last > 5 ? 'mixed' : 'primary';
}
/** The teeth of one jaw that are drawn, from the patient's right. */
export const inJaw = (teeth: readonly DrawnTooth[], upper: boolean) =>
  teeth.filter((t) => !t.beside && isUpper(t.tooth) === upper);

/** Nothing fills the place, and what is only planned does not yet. */
const isMissing = (m: Marks) => m.gone !== null && !m.implant && m.bridge !== 'existing';
const isBarePost = (m: Marks) => m.implant && !m.crown && m.bridge !== 'existing';
const PAINT = { fill: 'fill', caries: 'decay' } as const;

/** The cuts over a jaw's picture, in the order they are laid; `place`: what it stands in place of. */
export function cutsOf(
  still: Still,
  teeth: readonly DrawnTooth[],
): { cut: Cut; place: Cut | null }[] {
  const isOpen = teeth.map((t) => isMissing(t.marks) || isBarePost(t.marks));
  const isOther = teeth.map((t) => still.teeth.get(t.tooth)?.instead !== undefined);
  const places = teeth.flatMap(({ tooth }, i) => {
    const own = still.teeth.get(tooth);
    const usual = still.teeth.get(own?.instead ?? tooth);
    if (!own || !usual) return [];
    const beside = (is: readonly boolean[]) => `${is[i - 1] ? '1' : '0'}${is[i + 1] ? '1' : '0'}`;
    const cut = isOpen[i]
      ? usual.parts[`gone${beside(isOpen)}`]
      : own.parts[`instead${beside(isOther)}`];
    const place = usual.parts['place'];
    return cut && place ? [{ cut, place }] : [];
  });
  const paint = teeth.flatMap(({ tooth, marks: m }, i) => {
    const own = still.teeth.get(tooth);
    if (!own) return [];
    const parts = isOpen[i]
      ? isBarePost(m)
        ? [still.teeth.get(own.instead ?? tooth)?.parts['implant']]
        : []
      : [
          m.crown || m.bridge === 'existing' ? own.parts['crown'] : undefined,
          ...(['fill', 'caries'] as const).flatMap((what) =>
            m[what].map((s) => own.parts[`${PAINT[what]}${s}`]),
          ),
          m.out ? own.parts['out'] : undefined,
        ];
    return parts.flatMap((cut) => (cut ? [{ cut, place: null }] : []));
  });
  return [...places, ...paint];
}

const between = (a: Point, b: Point, by: number): Point => [
  a[0] + (b[0] - a[0]) * by,
  a[1] + (b[1] - a[1]) * by,
];
const SIDES = ['M', 'D', 'B', 'L'] as const satisfies readonly Surface[];

/** What cannot be read off the paint, as badges inside the tooth's own edge. */
export function badgesOf(
  { marks: m, dot, has, plan, kinds }: DrawnTooth,
  tooth: StillTooth,
): Badge[] {
  const missing = isMissing(m);
  const middle = missing || isBarePost(m) ? tooth.gap : tooth.middle;
  const { M, D, B, L } = tooth.sides;
  const out: Badge[] = [];
  if (missing)
    out.push({
      kind: 'gone',
      at: middle,
      size: (Math.hypot(M[0] - D[0], M[1] - D[1]) / 0.62) * 0.86,
    });
  // As the key says it, also of a treatment that has no shape of its own.
  const planned = plan.length > 0 && kinds.plan === 'plan';
  const onTop = m.caries.includes('O');
  const side =
    SIDES.find((s) => m.caries.includes(s)) ?? (m.caries.includes('V') ? 'B' : undefined);
  const told = dot ?? (side !== undefined && !onTop ? 'found' : null);
  const shares = planned && (told !== null || onTop);
  if (planned) out.push({ kind: 'plan', at: shares ? between(middle, L, 0.5) : middle, size: 13 });
  if (told !== null) {
    const at =
      planned || m.out
        ? between(middle, B, 0.55)
        : side && dot === null
          ? between(middle, tooth.sides[side], 0.5)
          : middle;
    out.push({ kind: told, at, size: 11 });
  }
  const isPainted = m.crown || m.bridge === 'existing' || m.fill.includes('O');
  if (
    has.length > 0 &&
    !missing &&
    !isBarePost(m) &&
    !isPainted &&
    !planned &&
    told === null &&
    !onTop &&
    !m.out
  )
    out.push({ kind: 'has', at: middle, size: 11 });
  return out;
}
