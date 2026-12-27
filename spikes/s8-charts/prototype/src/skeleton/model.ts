// What a surgeon records on a place: never without a side (ORT-03).
import { areaOf, onBody, region } from './regions.ts';
import type { Drawn, Side, SideRule } from './types.ts';

export type PainKind = 'ache' | 'sharp' | 'burning' | 'numb' | 'tingling' | 'other';
export type Sign = 'swelling' | 'tenderness' | 'stiffness' | 'deformity' | 'fracture';

export interface Pain {
  kind: PainKind;
  /** 0 to 10; undefined until it is said. */
  intensity: number | undefined;
  /** Where it goes to; a point pain has none. */
  radiates: boolean;
  to: { region: string; side: Side | undefined; pressed?: Drawn } | undefined;
}
export interface Draft {
  /** The record being changed, or undefined for a new one. */
  id: number | undefined;
  region: string;
  side: Side | undefined;
  /** The side that was pressed on the drawing, to say so when another one is chosen. */
  pressed: Drawn;
  signs: readonly Sign[];
  pain: Pain | undefined;
}
export type Finding = Draft & { id: number; side: Side };

export const SIDES: Readonly<Record<SideRule, readonly Side[]>> = {
  paired: ['right', 'left', 'both'],
  midline: ['midline'],
  spine: ['midline', 'right', 'left', 'both'],
};
const sidesOf = (id: string) => SIDES[region(id).rule];
/** Said by itself only where there is nothing to choose. */
export const onlySide = (id: string): Side | undefined => {
  const [first, ...others] = sidesOf(id);
  return others.length === 0 ? first : undefined;
};

export const begin = (id: string, pressed: Drawn): Draft => ({
  id: undefined,
  region: id,
  side: onlySide(id),
  pressed,
  signs: [],
  pain: undefined,
});

/** Something was said that a press on another place must not throw away. */
export const isStarted = (d: Draft) =>
  d.pain !== undefined || d.signs.length > 0 || d.id !== undefined;

/** The hand and its wrist, or the foot with its ankle and heel: one limb, so one side. */
const sameLimb = (a: string, b: string) => {
  const [x, y] = [areaOf(a), areaOf(b)];
  return onBody(region(a)) === onBody(region(b)) || (x === y && (x === 'hand' || x === 'foot'));
};
/** A finer place in the same limb keeps the side; any other place has to be asked again. */
export function moveTo(draft: Draft, id: string): Draft {
  const keeps =
    draft.side !== undefined && sidesOf(id).includes(draft.side) && sameLimb(draft.region, id);
  return { ...draft, region: id, side: keeps ? draft.side : onlySide(id) };
}

/** The side that was pressed on the drawing, when another one was then said. */
export const otherSidePressed = (
  id: string,
  side: Side | undefined,
  pressed: Drawn,
): 'right' | 'left' | undefined =>
  region(id).rule === 'paired' &&
  pressed !== 'midline' &&
  (side === 'right' || side === 'left') &&
  side !== pressed
    ? pressed
    : undefined;

/** A saved record opened again: what is saved is where it was pressed. */
export const reopen = (f: Finding): Draft => ({
  ...f,
  pressed: f.side === 'both' ? f.pressed : f.side,
});

/** The same place on the same side; while the side is not said, the one that was pressed. */
export function sameSpot(f: Finding, d: Draft): boolean {
  if (f.region !== d.region) return false;
  const side = d.side ?? d.pressed;
  return (
    region(f.region).rule !== 'paired' || f.side === side || f.side === 'both' || side === 'both'
  );
}
/** Something would be lost if this draft were put away. */
export function isUnsaved(all: readonly Finding[], d: Draft): boolean {
  const saved = all.find((f) => f.id === d.id);
  return saved ? JSON.stringify(reopen(saved)) !== JSON.stringify(d) : isStarted(d);
}

export function whyNotSaved(d: Draft): string | undefined {
  if (d.side === undefined) return 'اختر الجهة أولًا';
  if (!d.pain && d.signs.length === 0) return 'سجّل ألمًا أو علامة واحدة على الأقل';
  if (d.pain && d.pain.intensity === undefined) return 'اختر شدة الألم من 0 إلى 10';
  if (d.pain?.radiates && !d.pain.to) return 'اضغط على الرسم المكان الذي يمتد إليه الألم';
  if (d.pain?.radiates && d.pain.to?.side === undefined) return 'اختر جهة المكان الذي يمتد إليه';
  return undefined;
}

export function save(all: readonly Finding[], d: Draft): Finding[] {
  const { side } = d;
  if (whyNotSaved(d) || side === undefined) return [...all];
  const id = d.id ?? Math.max(0, ...all.map((f) => f.id)) + 1;
  const done: Finding = { ...d, id, side };
  return all.some((f) => f.id === id) ? all.map((f) => (f.id === id ? done : f)) : [...all, done];
}
