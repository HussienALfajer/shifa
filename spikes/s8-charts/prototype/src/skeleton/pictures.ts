// The records as they are seen: their colours on the bones, their numbers, the way a pain takes.
import * as THREE from 'three';
import type { Paint } from './body.ts';
import type { Badge } from './labels.ts';
import { type Draft, type Finding, type PainKind, sameSpot } from './model.ts';
import { onBody, region } from './regions.ts';
import { bonesOf, drawnSides, spotFor } from './solid.ts';
import type { Shown, Way } from './stage.ts';
import type { Drawn, Side } from './types.ts';

export const HUE: Readonly<Record<PainKind | 'sign', string>> = {
  ache: '#2f6fd0',
  sharp: '#d3321f',
  burning: '#e98a00',
  numb: '#5b6b78',
  tingling: '#8a45d8',
  other: '#2d8a4e',
  sign: '#0d8f9c',
};
const CHOSEN = '#0b7a4e';
export const hueOf = (f: Draft | Finding) => HUE[f.pain?.kind ?? 'sign'];

function paintOf(id: string, side: Side, hue: string, power: number): Paint[] {
  return drawnSides(id, side).map((d) => {
    const bones = bonesOf(id, d);
    const spot = spotFor(id, d);
    // One side of the spine: a ball beside its middle.
    if (region(id).rule === 'spine' && (side === 'right' || side === 'left')) {
      const at = spot.at.clone().add(new THREE.Vector3(side === 'right' ? -2.4 : 2.4, 0, -1));
      return { bones: [], spot: { at, reach: 3.4 }, hue, power };
    }
    return { bones, spot: bones.length > 0 ? undefined : spot, hue, power };
  });
}
/** Where a place is while its side has not been said: where it was pressed. */
export const sideOf = (d: { region: string; side: Side | undefined; pressed?: Drawn }): Drawn => {
  if (region(d.region).rule !== 'paired') return 'midline';
  if (d.side === 'right' || d.side === 'left') return d.side;
  return d.pressed ?? 'right';
};
function waysOf(f: Draft | Finding): Way[] {
  const to = f.pain?.to;
  if (!to) return [];
  const from = { id: f.region, side: sideOf(f) };
  const goals = drawnSides(to.region, to.side ?? sideOf(to));
  return goals.map((side) => ({ from, to: { id: to.region, side }, hue: hueOf(f) }));
}
const strength = (f: Draft | Finding) => 0.55 + 0.045 * (f.pain?.intensity ?? 7);

export function picture(
  findings: readonly Finding[],
  draft: Draft | undefined,
  story: Finding | undefined,
): Shown {
  const saved = story ? [story] : findings.filter((f) => f.id !== draft?.id);
  const paint = saved.flatMap((f) => [
    ...paintOf(f.region, f.side, hueOf(f), strength(f)),
    ...(f.pain?.to ? paintOf(f.pain.to.region, f.pain.to.side ?? 'both', hueOf(f), 0.42) : []),
  ]);
  // What is being recorded is not to be covered by what was recorded there before.
  const free = saved.filter((f) => !draft || !sameSpot(f, draft));
  const badges = free.flatMap((f): Badge[] =>
    drawnSides(f.region, f.side).map((side) => ({
      key: `${String(f.id)}-${side}`,
      text: f.pain ? `${String(f.pain.intensity)}/10` : '•',
      hue: hueOf(f),
      id: f.region,
      side,
      whole: onBody(region(f.region)).id,
    })),
  );
  const ways = saved.flatMap(waysOf);
  if (draft) {
    const hue = draft.pain ? hueOf(draft) : CHOSEN;
    paint.push(...paintOf(draft.region, draft.side ?? sideOf(draft), hue, 0.9));
    const to = draft.pain?.to;
    if (to) paint.push(...paintOf(to.region, to.side ?? sideOf(to), hue, 0.6));
    ways.push(...waysOf(draft));
  }
  return { paint, badges, ways };
}
