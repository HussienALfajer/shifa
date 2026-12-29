// The gum of one jaw: a ridge along the arch whose edge follows the necks of the teeth, with a
// papilla between two of them, sunken where a tooth is gone.
import * as THREE from 'three';
import type { Way } from './arch.ts';
import { TINT } from './looks.ts';
import { clamp, mix, smooth, V } from './maths.ts';
import type { Form, Seat } from './types.ts';

/** Steps along the arch, and points across the ridge from the cheek's fold over to the tongue side. */
export const LENGTH = 480;
export const ACROSS = 65;
const CREST = 32;
/** Corners of the drawn ridge, without its two ends. */
export const RIDGE_CORNERS = LENGTH * (ACROSS - 1) * 6;
/** The widths below were chosen on 900 steps. */
const STEP = LENGTH / 900;
/** Across, up from the edge, and how much of it is the darker lining. */
type Station = readonly [number, number, number];

const crossing = (upper: boolean, B: number, L: number, em: number): Station[] => {
  const top: Station[] = [
    [B * 0.3, 0.7, 0.8],
    [-L * 0.3, 0.7, 0.8],
    [-L + 0.55, 0.35, 0.7],
    [-L - 0.05, 0, 0],
  ];
  if (upper) {
    return [
      [B + 0.4, 16.4, 1],
      [B + 2.3, 14.4, 1],
      [B + 2.3, 11.5, 0.9],
      [B + 1.7 + em, 8, 0.55],
      [B + 1.25 + em, 5, 0.2],
      [B + 1.0, 2.6, 0.05],
      [B + 0.8, 1.1, 0],
      [B + 0.45, 0.25, 0],
      [B + 0.05, -0.02, 0],
      [B - 0.55, 0.35, 0.7],
      ...top,
      [-L - 0.45, 0.3, 0],
      [-L - 0.95, 1.3, 0],
      [-L - 1.6, 3, 0.05],
      [-L - 2.6, 5, 0.1],
    ];
  }
  return [
    [B + 1.0, 15.6, 1],
    [B + 3.3, 13.6, 1],
    [B + 3.1, 10.5, 0.9],
    [B + 2.3 + em, 7.4, 0.55],
    [B + 1.15 + em, 4.6, 0.2],
    [B + 0.95, 2.5, 0.05],
    [B + 0.75, 1.1, 0],
    [B + 0.42, 0.25, 0],
    [B + 0.05, -0.02, 0],
    [B - 0.55, 0.35, 0.7],
    ...top,
    [-L - 0.42, 0.3, 0],
    [-L - 0.85, 1.4, 0],
    [-L - 1.1, 3.4, 0.1],
    [-L - 1.1, 7, 0.5],
  ];
};

/** Far from the edge the ridge forgets the single teeth: each line is smoothed along the arch. */
function soften(pos: number[], below: readonly number[]) {
  const from = pos.slice();
  for (let j = 0; j < ACROSS; j++) {
    const d = below[j]!;
    const wide = j < CREST ? smooth(1.2, 8, d) * 60 * STEP : smooth(0.6, 3.2, d) * 85 * STEP;
    if (wide <= 0.6 * STEP) continue;
    for (let i = 0; i <= LENGTH; i++) {
      const si = Math.min(wide, 0.6 * STEP + Math.min(i, LENGTH - i) * 0.7);
      const R = Math.ceil(si * 2.4);
      const sum = [0, 0, 0];
      let w = 0;
      for (let k = -R; k <= R; k += si > 8 ? 2 : 1) {
        const q = i + k;
        if (q < 0 || q > LENGTH) continue;
        const g = Math.exp(-((k / si) ** 2) / 2);
        const o = (q * ACROSS + j) * 3;
        w += g;
        for (const c of [0, 1, 2]) sum[c]! += from[o + c]! * g;
      }
      const o = (i * ACROSS + j) * 3;
      for (const c of [0, 1, 2]) pos[o + c] = sum[c]! / w;
    }
  }
}

/** The jaw is wider below the last teeth, whose roots lean outwards. */
function swell(pos: number[]) {
  for (let i = 0; i <= LENGTH; i++) {
    const row = i * ACROSS * 3;
    const [x, z] = middleOf((c) => [pos[row + c * 3]!, pos[row + c * 3 + 2]!]);
    const back = smooth(0.4, 0.8, Math.abs((i / LENGTH) * 2 - 1));
    for (let j = 0; j < CREST; j++) {
      const o = row + j * 3;
      const [dx, dz] = [pos[o]! - x, pos[o + 2]! - z];
      const by = (3 * back * smooth(0.25, 0.8, 1 - j / CREST)) / Math.max(1, Math.hypot(dx, dz));
      pos[o] = pos[o]! + dx * by;
      pos[o + 2] = pos[o + 2]! + dz * by;
    }
  }
}
/** The middle of the ridge at one step along the arch. */
export function middleOf(at: (across: number) => readonly [number, number]) {
  let [x, z] = [0, 0];
  for (let c = 8; c < 56; c++) {
    const [a, b] = at(c);
    x += a / 48;
    z += b / 48;
  }
  return [x, z] as const;
}

/** How far each point of the cheek side lies below the edge of the gum, in millimetres; for the bone,
 * which begins a little under it. */
function depths(pos: readonly number[], below: readonly number[]): number[] {
  const out = Array.from({ length: pos.length / 3 }, (_, k) => below[k] ?? 99);
  for (let i = 0; i <= LENGTH; i++) {
    const o = i * ACROSS;
    let edge = CREST - 1;
    for (let c = 24; c < 36; c++)
      if (Math.abs(below[o + c]!) < Math.abs(below[o + edge]!)) edge = c;
    const y = (c: number) => pos[(o + c) * 3 + 1]!;
    for (let c = edge; c >= 0; c--) out[o + c] = Math.abs(y(c) - y(edge));
  }
  return out;
}

export interface RidgeShape {
  geometry: THREE.BufferGeometry;
  /** To explain with: the low line on the cheek side, and the ridge as it is where the gum is clear,
   * down past the ends of the roots, with `aBelow`. */
  deep?: { base: THREE.Vector3[]; clear: THREE.BufferGeometry };
  /** The last line on the tongue side, where the palate or the floor of the mouth begins. */
  inner: THREE.Vector3[];
}
/** `keepsEnds`: the ridge goes on where its last teeth are gone, as a still picture needs it. */
export function buildRidge(
  upper: boolean,
  seats: readonly Seat[],
  formOf: (n: number) => Form,
  way: (s: number) => Way,
  told = false,
  keepsEnds = false,
): RidgeShape {
  const dir = upper ? -1 : 1;
  const first = seats[0]!;
  const last = seats.at(-1)!;
  const tail = (x: Seat) => (formOf(x.n).gone && !keepsEnds ? -1.5 : x.half + 4);
  const from = first.s - tail(first);
  const to = last.s + tail(last);
  const between = (s: number, f: (x: Seat) => number) => {
    const i = seats.findIndex((x) => x.s > s);
    if (i < 0) return f(last);
    if (i === 0) return f(first);
    const [a, b] = [seats[i - 1]!, seats[i]!];
    return mix(f(a), f(b), smooth(0, 1, (s - a.s) / (b.s - a.s)));
  };
  const sunken = (x: Seat) => (formOf(x.n).pontic ? 0.45 : formOf(x.n).gone ? 1 : 0);
  const insetOf = new Map(
    seats.map((x) => {
      const w = way(x.s);
      return [x.n, x.at.clone().sub(w.p).dot(w.n)];
    }),
  );
  const pos: number[] = [];
  const col: number[] = [];
  const below: number[] = [];
  const under: number[] = [];
  for (let i = 0; i <= LENGTH; i++) {
    const s = mix(from, to, i / LENGTH);
    const { p, n: out } = way(s);
    const seat = seats.reduce((a, b) =>
      Math.abs(b.s - s) - b.half < Math.abs(a.s - s) - a.half ? b : a,
    );
    const d = clamp((s - seat.s) / seat.half, -1.25, 1.25);
    const ad = Math.min(1, Math.abs(d));
    const gone = between(s, sunken);
    const run = clamp(Math.min(s - from, to - s) / 4.5);
    const fade = Math.max(0.04, Math.sqrt(1 - (1 - run) ** 2));
    const front = seat.kind === 'anterior';
    const papilla = (front ? 3.3 : 2.5) * (1 - gone) * (Math.abs(d) > 1 ? 0.3 : 1);
    const cover = mix(mix(0.9, papilla, ad ** 2.6), -0.8, gone);
    const inset = between(s, (x) => insetOf.get(x.n) ?? 0);
    const y = between(s, (x) => x.at.y) + dir * cover * fade - dir * (1 - fade) * 4;
    const round = (1 - ad ** 2.6) ** 0.72;
    const B = mix(mix(front ? 1.35 : 2.3, seat.deepB * 0.9, round), seat.deepB * 0.72, gone);
    const deep = seat.deepL * (front ? 0.86 : 0.9);
    const L = mix(mix(front ? 1.2 : 2.2, deep, round), seat.deepL * 0.7, gone);
    const profile = crossing(upper, B, L, 0.55 * round * (1 - gone)).map(([a, b, c]) => {
      const top = c >= 0.7 && b < 1;
      const height = top ? mix(b, -0.55, Math.max(gone, 1 - fade)) : b;
      return V(a * fade, height, top ? c * (1 - gone) * fade : c);
    });
    const line = new THREE.CatmullRomCurve3(profile, false, 'centripetal').getPoints(ACROSS - 1);
    if (below.length === 0) below.push(...line.map((q) => q.y));
    under.push(...line.map((q) => q.y));
    for (const q of line) {
      const grain =
        q.y > 1 && q.y < 6
          ? Math.sin(s * 9.1 + q.y * 7) * Math.sin(s * 5.3 - q.y * 11.7) * 0.025
          : 0;
      const w = p.clone().addScaledVector(out, inset * 0.9 + q.x + grain);
      w.y = y - dir * q.y;
      if (w.x * Math.sign(s) < 0 && Math.abs(s) > 14) w.x = 0;
      pos.push(w.x, w.y, w.z);
      const k = clamp(q.z);
      const edge = q.z < 0.4 ? Math.exp(-((q.y / 1.1) ** 2)) : 0;
      const c = TINT.gum
        .clone()
        .lerp(TINT.gumPale, 0.35 * round * smooth(2, 5, q.y) * (1 - smooth(6, 9, q.y)))
        .lerp(TINT.gumDeep, 0.21 * edge)
        .lerp(TINT.mucosa, q.y > 5 ? k : 0)
        .lerp(TINT.gumDeep, q.y < 1 && k > 0.3 ? 0.7 * (1 - gone) : 0);
      col.push(c.r, c.g, c.b);
    }
  }
  soften(pos, below);
  const tall = pos.slice();
  // The cheek side runs down to an even line.
  const even = (list: number[], base: number) => {
    for (let i = 0; i <= LENGTH; i++) {
      for (let j = 0; j < CREST; j++) {
        const o = (i * ACROSS + j) * 3 + 1;
        list[o] = mix(list[o]!, base, smooth(0.36, 1, 1 - j / CREST));
      }
    }
  };
  even(pos, dir * -20.5);
  const lineAt = (j: number) =>
    Array.from({ length: LENGTH + 1 }, (_, i) => {
      const o = (i * ACROSS + j) * 3;
      return V(pos[o], pos[o + 1], pos[o + 2]);
    });
  const inner = lineAt(ACROSS - 1);
  const idx: number[] = [];
  for (let i = 0; i < LENGTH; i++) {
    for (let j = 0; j < ACROSS - 1; j++) {
      const a = i * ACROSS + j;
      const b = a + ACROSS;
      if (upper) idx.push(a, b, b + 1, a, b + 1, a + 1);
      else idx.push(a, b + 1, b, a, a + 1, b + 1);
    }
  }
  const shape = (list: number[], tints: number[], corners: number[]) => {
    // Close the two ends.
    for (const i of [0, LENGTH]) {
      const mid = [0, 0, 0];
      const start = list.length / 3;
      for (let j = 0; j < ACROSS; j++) {
        const o = (i * ACROSS + j) * 3;
        for (const c of [0, 1, 2]) mid[c]! += list[o + c]! / ACROSS;
        list.push(list[o]!, list[o + 1]!, list[o + 2]!);
        tints.push(tints[o]!, tints[o + 1]!, tints[o + 2]!);
      }
      list.push(mid[0]!, mid[1]!, mid[2]!);
      tints.push(0.6, 0.16, 0.17);
      for (let j = 0; j < ACROSS - 1; j++) corners.push(start + j, start + j + 1, start + ACROSS);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
    g.setIndex(corners);
    g.computeVertexNormals();
    return g;
  };
  if (!told) return { geometry: shape(pos, col, idx), inner };
  even(tall, dir * -28);
  swell(tall);
  const clear = shape(tall, col.slice(), idx.slice());
  clear.setAttribute('aBelow', new THREE.Float32BufferAttribute(depths(tall, under), 1));
  return { geometry: shape(pos, col, idx), inner, deep: { base: lineAt(0), clear } };
}
