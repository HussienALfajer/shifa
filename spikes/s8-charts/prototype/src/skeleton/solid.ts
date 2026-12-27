// The places of the solid skeleton in numbers: which bones and joints a place is, where it stands,
// what a press on a bone means, and the way a pain takes through the body.
import * as THREE from 'three';
import file from './art/bones.json';
import { areaOf, onBody, REGIONS, region } from './regions.ts';
import type { Area, Drawn, Side } from './types.ts';

/** The body is 170 units tall, as large as the mouth is in its own scene. */
export const SCALE = 85;
export const BONES = file.bones as [name: string, points: number, faces: number][];
type P4 = readonly [number, number, number, number];
const SPOTS = file.spots as unknown as Readonly<Record<string, P4>>;
const known = new Set(REGIONS.map((r) => r.id));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export interface Spot {
  at: THREE.Vector3;
  reach: number;
}
const spot = ([x, y, z, r]: P4): Spot => ({
  at: V(x, y, z).multiplyScalar(SCALE),
  reach: r * SCALE,
});

/** The bones of a place, where its own name is not the bone's. */
const MADE_OF: Readonly<Record<string, RegExp>> = {
  head: /^skull$/,
  jaw: /^mandible$/,
  neck: /^d?C\d+$/,
  thoracic: /^d?T\d+$/,
  lumbar: /^d?L\d+$/,
  chest: /^(?:rib|cartilage)\d+$/,
  sternum: /^(?:manubrium|body of sternum|xiphoid process)$/,
  'upper-arm': /^humerus$/,
  thigh: /^femur$/,
  leg: /^tibia$/,
  pelvis: /^hip$/,
  heel: /^calcaneus$/,
  hand: /^hand-/,
  foot: /^(?:foot-|navicular|cuboid|cuneiform)/,
};
const split = (bone: string): [base: string, side: Drawn] => {
  const m = /^(.*)-([rl])$/.exec(bone);
  return m ? [m[1] ?? '', m[2] === 'r' ? 'right' : 'left'] : [bone, 'midline'];
};
const NAMED = BONES.map(([name]) => split(name));
/** A joint of its own, before a bone of the same name: the hip is a joint. */
const spotOf = (id: string, side: Drawn): P4 | undefined =>
  SPOTS[side === 'midline' ? id : `${id}-${side === 'right' ? 'r' : 'l'}`];

/** The bones a place is painted on; none for a joint, which is painted around its middle. */
export function bonesOf(id: string, side: Drawn): string[] {
  if (spotOf(id, side)) return [];
  const made = MADE_OF[id];
  return BONES.flatMap(([name], i) => {
    const [base, of] = NAMED[i] ?? ['', 'midline'];
    const same = made ? made.test(base) : base === id;
    return same && (of === side || of === 'midline') ? [name] : [];
  });
}

/** Middles of the bones; filled once the solid is unpacked. */
const middles = new Map<string, THREE.Vector3>();
export const setMiddle = (bone: string, at: THREE.Vector3) => middles.set(bone, at);
export function spotFor(id: string, side: Drawn): Spot {
  const own = spotOf(id, side);
  if (own) {
    // A level stands at its disc.
    const disc = middles.get(`d${/^level-([CTL]\d+)/.exec(id)?.[1] ?? ''}`);
    return disc ? { at: disc.clone(), reach: spot(own).reach } : spot(own);
  }
  const at = V();
  const all = bonesOf(id, side).flatMap((b) => middles.get(b) ?? []);
  for (const m of all) at.addScaledVector(m, 1 / all.length);
  return { at, reach: region(id).area === 'body' ? 5 : 1.1 };
}
/** A joint is seen from nearer than a long bone. */
export const isJoint = (id: string) => bonesOf(id, 'right').length === 0;
/** The sides drawn for a side that was said. */
export const drawnSides = (id: string, side: Side): Drawn[] =>
  region(id).rule !== 'paired'
    ? ['midline']
    : side === 'both'
      ? ['right', 'left']
      : side === 'midline'
        ? []
        : [side];

/** From near, what stands in front of the place is left out; `aside` is the picture from its side. */
export function hidden(bone: string, area: Area, side: Drawn, aside: boolean): boolean {
  if (area === 'body') return false;
  const [base, of] = split(bone);
  if (area === 'spine') {
    if (
      /^(?:hand-|humerus|radius|ulna)/.test(base) ||
      (known.has(base) && region(base).area === 'hand')
    )
      return true;
    return aside && !/^(?:d?[CTL]\d+|sacrum|skull|mandible|hyoid)$/.test(base);
  }
  const stays =
    area === 'hand' ? /^(?:hand-|radius$|ulna$)/ : /^(?:foot-|tibia$|fibula$|calcaneus$)/;
  return of !== side || !(stays.test(base) || (known.has(base) && region(base).area === area));
}

const BODY_JOINTS = [
  'jaw-joint',
  'collar-in',
  'collar-out',
  'shoulder',
  'elbow',
  'wrist',
  'hip',
  'trochanter',
  'sacroiliac',
  'ischium',
  'knee',
  'ankle',
];
const LEVELS = Object.keys(SPOTS).filter((k) => k.startsWith('level-'));
const DIGIT_JOINTS = Object.keys(SPOTS).flatMap((k) => {
  const [base, side] = split(k);
  return side === 'right' && /^(?:hand|foot)-\d|^midfoot/.test(base) ? [base] : [];
});
const PART: Readonly<Record<string, string>> = { C: 'neck', T: 'thoracic', L: 'lumbar' };

/** What a press on a bone means: the joint it is near to, or else the bone. */
export function placeAt(bone: string, p: THREE.Vector3, area: Area): { id: string; side: Drawn } {
  const [base, drawn] = split(bone);
  const side: Drawn = drawn;
  const vertebra = /^d?([CTL])\d+$/.exec(base);
  if (area === 'spine' && vertebra) {
    // From behind the joints lie deep: the height says which one is meant.
    const by = LEVELS.map((id) => ({ id, off: Math.abs(spotFor(id, 'midline').at.y - p.y) }));
    const [near] = by.toSorted((a, b) => a.off - b.off);
    const disc = base.startsWith('d');
    if (near && (disc || near.off < (vertebra[1] === 'C' ? 0.32 : 0.55))) {
      return { id: near.id, side: 'midline' };
    }
    return { id: base.replace(/^d/, ''), side: 'midline' };
  }
  const near = (ids: readonly string[]) => {
    let best: { id: string; far: number } | undefined;
    for (const id of ids) {
      const s = spotOf(id, side);
      if (!s) continue;
      const { at, reach } = spot(s);
      const far = at.distanceTo(p) / reach;
      if (far < Math.min(1, best?.far ?? 1)) best = { id, far };
    }
    return best?.id;
  };
  if (side === 'midline') {
    if (vertebra) return { id: PART[vertebra[1] ?? ''] ?? 'lumbar', side };
    const low = spotOf('coccyx', side);
    if (base === 'sacrum' && low && spot(low).at.distanceTo(p) < spot(low).reach)
      return { id: 'coccyx', side };
    const id = { skull: 'head', mandible: 'jaw', sacrum: 'sacrum', 'pubic-disc': 'pubis' }[base];
    return { id: id ?? 'sternum', side };
  }
  if (area === 'hand' || area === 'foot') {
    const joint = near(DIGIT_JOINTS.filter((j) => j.startsWith(area) || j === 'midfoot'));
    if (joint) return { id: joint, side };
  }
  const joint = near(BODY_JOINTS);
  const fine = area !== 'body' && region(joint ?? 'hand').area === 'body';
  const own = ownPlace(base, area);
  // From near the small bones have names of their own; the joint is what is left.
  if (joint && !(fine && region(own).area === area)) return { id: joint, side };
  return { id: own, side };
}
function ownPlace(base: string, area: Area): string {
  if (known.has(base) && region(base).area === area && area !== 'body') return base;
  const body = Object.entries(MADE_OF).find(([, made]) => made.test(base))?.[0];
  if (body !== undefined) return body;
  return known.has(base) ? onBody(region(base)).id : 'hand';
}

/** Along the body: an arm hangs from the neck, a leg from the sacrum. */
const WAY: Readonly<Record<string, readonly [limb: 'axis' | 'arm' | 'leg', at: number]>> = {
  head: ['axis', -1],
  jaw: ['axis', -1],
  'jaw-joint': ['axis', -1],
  neck: ['axis', 0],
  thoracic: ['axis', 1],
  chest: ['axis', 1],
  sternum: ['axis', 1],
  lumbar: ['axis', 2],
  sacrum: ['axis', 3],
  coccyx: ['axis', 3],
  sacroiliac: ['axis', 3],
  pubis: ['axis', 3],
  shoulder: ['arm', 1],
  clavicle: ['arm', 0.6],
  'collar-in': ['arm', 0.5],
  'collar-out': ['arm', 0.8],
  scapula: ['arm', 0.8],
  'upper-arm': ['arm', 1.5],
  elbow: ['arm', 2],
  radius: ['arm', 2.5],
  ulna: ['arm', 2.5],
  wrist: ['arm', 3],
  hand: ['arm', 4],
  pelvis: ['leg', 0.7],
  ischium: ['leg', 0.9],
  hip: ['leg', 1],
  trochanter: ['leg', 1.1],
  thigh: ['leg', 1.5],
  knee: ['leg', 2],
  patella: ['leg', 2],
  plateau: ['leg', 2.2],
  leg: ['leg', 2.5],
  fibula: ['leg', 2.5],
  ankle: ['leg', 3],
  heel: ['leg', 3.4],
  foot: ['leg', 4],
};
const STOPS = {
  axis: { 0: 'neck', 1: 'thoracic', 2: 'lumbar', 3: 'sacrum' },
  arm: { 1: 'shoulder', 2: 'elbow', 3: 'wrist' },
  leg: { 1: 'hip', 2: 'knee', 3: 'ankle' },
} as const;
const HANGS = { arm: 0, leg: 3 } as const;

/** The way a pain takes from one place to another, through the joints between them. */
export function wayBetween(
  from: { id: string; side: Drawn },
  to: { id: string; side: Drawn },
): THREE.Vector3[] {
  const [a, b] = [from, to].map((x) => WAY[onBody(region(x.id)).id] ?? (['axis', 1] as const));
  if (!a || !b) return [];
  const between = (limb: 'axis' | 'arm' | 'leg', x: number, y: number, side: Drawn) => {
    const stops = Object.entries(STOPS[limb])
      .map(([k, id]) => ({ k: Number(k), id }))
      .filter(({ k }) => k > Math.min(x, y) && k < Math.max(x, y))
      .toSorted((p, q) => (x < y ? p.k - q.k : q.k - p.k));
    return stops.map(({ id }) => spotFor(id, limb === 'axis' ? 'midline' : side).at);
  };
  const middle: THREE.Vector3[] = [];
  if (a[0] === b[0] && (a[0] === 'axis' || from.side === to.side)) {
    middle.push(...between(a[0], a[1], b[1], from.side));
  } else {
    const [out, back] = [a, b].map(([limb, at]) => (limb === 'axis' ? at : HANGS[limb]));
    if (a[0] !== 'axis') middle.push(...between(a[0], a[1], 0, from.side));
    if (a[0] !== 'axis') middle.push(spotFor(STOPS.axis[HANGS[a[0]]], 'midline').at);
    middle.push(...between('axis', out ?? 0, back ?? 0, 'midline'));
    if (b[0] !== 'axis') middle.push(spotFor(STOPS.axis[HANGS[b[0]]], 'midline').at);
    if (b[0] !== 'axis') middle.push(...between(b[0], 0, b[1], to.side));
  }
  const all = [spotFor(from.id, from.side).at, ...middle, spotFor(to.id, to.side).at];
  return all.filter((p, i) => i === 0 || p.distanceTo(all[i - 1] ?? p) > 0.5);
}

/** What is looked at, and how tall it is. */
export function frameOf(
  area: Area,
  id: string,
  side: Drawn,
): { at: THREE.Vector3; tall: number; wide: number } {
  if (area === 'body') return { at: V(0, 0, -4), tall: 178, wide: 68 };
  if (area === 'spine') {
    const part = onBody(region(id)).id;
    const tall = { neck: 17, thoracic: 32, lumbar: 24 }[part] ?? 24;
    return { at: spotFor(part, 'midline').at, tall, wide: tall * 0.6 };
  }
  const s = side === 'midline' ? 'right' : side;
  const at = spotFor(area, s).at.lerp(spotFor(area === 'hand' ? 'wrist' : 'ankle', s).at, 0.3);
  return area === 'hand' ? { at, tall: 23, wide: 15 } : { at, tall: 22, wide: 24 };
}
/** The place that is looked at from near for a chosen one. */
export const nearFor = (id: string | undefined): Area => (id === undefined ? 'body' : areaOf(id));
