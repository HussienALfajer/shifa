// Small geometry: points, curves and outlines in millimetres.
import * as THREE from 'three';
import type { Surface } from '../art/tooth.ts';

export type P = readonly [number, number];
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Catmull-Rom through points, closed or open. */
export function curve(pts: readonly P[], closed: boolean, n: number): P[] {
  const c = new THREE.CatmullRomCurve3(
    pts.map(([x, y]) => V(x, y, 0)),
    closed,
    'centripetal',
  );
  return c
    .getPoints(n)
    .slice(0, closed ? n : n + 1)
    .map((p) => [p.x, p.y] as P);
}
/** Radius of a closed outline at an angle around a centre. */
export function radial(outline: readonly P[], [cx, cy]: P) {
  const polar = outline
    .map(([x, y]) => [Math.atan2(y - cy, x - cx), Math.hypot(x - cx, y - cy)] as P)
    .sort((a, b) => a[0] - b[0]);
  return (a: number) => {
    let t = a;
    while (t < -Math.PI) t += 2 * Math.PI;
    while (t > Math.PI) t -= 2 * Math.PI;
    const j = polar.findIndex((p) => p[0] >= t);
    const b = polar[j < 0 ? 0 : j]!,
      c = polar[(j <= 0 ? polar.length : j) - 1]!;
    let da = b[0] - c[0];
    if (da <= 0) da += 2 * Math.PI;
    let dt = t - c[0];
    if (dt < 0) dt += 2 * Math.PI;
    return mix(c[1], b[1], da ? dt / da : 0);
  };
}
const segDist = (x: number, y: number, a: P, b: P) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
};
export const lineDist = (x: number, y: number, ls: readonly (readonly P[])[]) => {
  let m = 9;
  for (const l of ls)
    for (let i = 1; i < l.length; i++) m = Math.min(m, segDist(x, y, l[i - 1]!, l[i]!));
  return m;
};
/** Left and right edge of an outline at a height. */
export function extents(outline: readonly P[]) {
  return (y: number): P => {
    let lo = 99,
      hi = -99;
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i]!,
        b = outline[(i + 1) % outline.length]!;
      if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) {
        const x = mix(a[0], b[0], (y - a[1]) / (b[1] - a[1]));
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
    }
    return lo > hi ? [0, 0] : [lo, hi];
  };
}

/** Points round a crown: enough for a round edge when it is enlarged, few enough for a cheap tablet. */
export const RINGS = 64;

/** A solid in the making: places, colours and the corners of its triangles. */
export interface Mesh {
  pos: number[];
  col: number[];
  idx: number[];
  /** Of a crown: the tooth's surface each point is on, its place on the tooth, and how near an edge or a groove. */
  surf?: Surface[];
  loc?: number[];
  near?: number[];
}
/** Triangles to a geometry, turned the right way out. `flip`: its place mirrors it. */
export function geometry(m: Mesh, flip: boolean): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(m.col, 3));
  if (m.loc) g.setAttribute('aLoc', new THREE.Float32BufferAttribute(m.loc, 3));
  if (m.near) g.setAttribute('aNear', new THREE.Float32BufferAttribute(m.near, 2));
  const q = m.pos;
  let volume = 0;
  for (let i = 0; i < m.idx.length; i += 3) {
    const [a, b, c] = [m.idx[i]! * 3, m.idx[i + 1]! * 3, m.idx[i + 2]! * 3];
    volume +=
      q[a]! * (q[b + 1]! * q[c + 2]! - q[b + 2]! * q[c + 1]!) -
      q[a + 1]! * (q[b]! * q[c + 2]! - q[b + 2]! * q[c]!) +
      q[a + 2]! * (q[b]! * q[c + 1]! - q[b + 1]! * q[c]!);
  }
  const turned = m.idx.map((v, i) => (i % 3 === 0 ? v : m.idx[i % 3 === 1 ? i + 1 : i - 1]!));
  g.setIndex(volume < 0 !== flip ? turned : m.idx);
  return g;
}
