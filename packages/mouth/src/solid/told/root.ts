// What stands under the gum: roots, an implant, and the pulp inside a tooth. All on the tooth's own
// axes; the left side is the mirror of the right, as with the crowns.
import { isUpper } from '@shifa/dental-chart';
import { drawnAs, shapeOf, type ToothShape } from '@shifa/tooth-art';
import * as THREE from 'three';
import { TINT } from '../looks.ts';
import { clamp, curve, extents, geometry, type Mesh, mix, type P, smooth, V } from '../maths.ts';

const AROUND = 20;
const DOWN = 24;
/** Joins a ring of points to the one before it. */
function join({ idx }: Mesh, before: readonly number[], now: readonly number[]) {
  now.forEach((a, k) => {
    const n = (k + 1) % now.length;
    idx.push(before[k]!, before[n]!, now[n]!, before[k]!, now[n]!, a);
  });
}

/** The outline cut at a height: one run, or one per root under the fork. */
function runsAt(line: readonly P[], y: number): P[] {
  const xs = line.flatMap((a, i) => {
    const b = line[(i + 1) % line.length]!;
    return (a[1] - y) * (b[1] - y) < 0 ? [mix(a[0], b[0], (y - a[1]) / (b[1] - a[1]))] : [];
  });
  xs.sort((a, b) => a - b);
  const runs: P[] = [];
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (xs[i + 1]! - xs[i]! > 0.05) runs.push([xs[i]!, xs[i + 1]!]);
  }
  return runs;
}

interface Tube {
  /** How far to the cheek it stands, and how thick it is from cheek to tongue. */
  readonly y: number;
  readonly thick: number;
  /** Its sides at a height, and where it ends. */
  readonly ext: (z: number) => P;
  readonly low: number;
}
function tube(out: Mesh, { y, thick, ext, low }: Tube) {
  let prev: number[] | undefined;
  for (let i = 0; i <= DOWN; i++) {
    const t = i / DOWN;
    const z = mix(0.35, low + 0.02, 1 - (1 - t) ** 1.15);
    const [a, b] = ext(z);
    const hw = Math.max((b - a) / 2, 0.02);
    const hy = Math.min(thick / 2, hw * 2.4) * Math.sqrt(clamp(1 - t ** 3.2)) + 0.02;
    const c = TINT.root.clone().lerp(TINT.rootEnd, clamp(-z / 13));
    const row = Array.from({ length: AROUND }, (_, k) => {
      const an = (k / AROUND) * 2 * Math.PI;
      const side = y * (0.55 + 0.45 * smooth(0, 0.5, t)) + hy * Math.sin(an);
      out.pos.push((a + b) / 2 + hw * Math.cos(an), side, z);
      out.col.push(c.r, c.g, c.b);
      return out.pos.length / 3 - 1;
    });
    if (prev) join(out, prev, row);
    prev = row;
  }
}

/** One outline of the art: a root, or two that part at a fork. */
function grow(out: Mesh, outline: readonly P[], y: number, thick: number) {
  const line = curve(outline, true, 260);
  const low = Math.min(...line.map((p) => p[1]));
  let fork = 0;
  let split: P[] = [];
  for (let z = -2; z > low && !fork; z -= 0.1) {
    const runs = runsAt(line, z);
    if (runs.length === 2) [fork, split] = [z, runs];
  }
  if (!fork || fork - low < 4) {
    tube(out, { y, thick, ext: extents(line), low });
    return;
  }
  const cut = (split[0]![1] + split[1]![0]) / 2;
  for (const k of [0, 1]) {
    let end = fork;
    for (let z = fork; z > low; z -= 0.05) {
      const runs = runsAt(line, z);
      const own = runs.length === 2 || (runs[0] && (runs[0][0] < cut ? 0 : 1) === k);
      if (!own) break;
      end = z;
    }
    const ext = (z: number): P => {
      const runs = runsAt(line, Math.max(z, end + 0.06));
      if (runs.length === 2) return runs[k]!;
      const own = runs[0] ?? [cut, cut];
      if (z < fork) return own;
      const [a, b] = own;
      return k === 0 ? [a, Math.min(b, cut + 0.5)] : [Math.max(a, cut - 0.5), b];
    };
    tube(out, { y, thick, ext, low: end });
  }
}

const solid = (mesh: Mesh) => {
  const g = geometry(mesh);
  g.computeVertexNormals();
  return g;
};
const ROOTS = new Map<number, THREE.BufferGeometry>();
/** The roots of a tooth; kept for the next mouth, as the crowns are. */
export function rootsOf(n: number): THREE.BufferGeometry {
  const key = drawnAs(n);
  const kept = ROOTS.get(key);
  if (kept) return kept;
  const shape = shapeOf(n);
  const out: Mesh = { pos: [], col: [], idx: [] };
  const occ = shape.occlusal.map((p) => p[1]);
  const depth = (Math.max(...occ) - Math.min(...occ)) * 0.78;
  const many = isUpper(n) && shape.back !== undefined && shape.kind === 'molar';
  for (const r of shape.roots) grow(out, r, many ? 1.9 : 0, many ? depth * 0.55 : depth);
  if (shape.back) grow(out, shape.back, many ? -2.6 : -1.7, depth * 0.55);
  const made = solid(out);
  ROOTS.set(key, made);
  return made;
}

const TURN = 32;
const LAYERS = 130;
/** Only its cap stands out of the gum; the thread begins at the bone. */
const TOP = 1.3;
const LONG = TOP + 11.6;
let threaded: THREE.BufferGeometry | undefined;
/** A whole implant with its thread. */
export function implantRoot(): THREE.BufferGeometry {
  if (threaded) return threaded;
  const out: Mesh = { pos: [], col: [], idx: [] };
  const push = (r: number, an: number, z: number) => {
    out.pos.push(r * Math.cos(an), r * Math.sin(an), z);
    out.col.push(TINT.metal.r, TINT.metal.g, TINT.metal.b);
    return out.pos.length / 3 - 1;
  };
  const around = (r: (an: number) => number, z: number) =>
    Array.from({ length: TURN }, (_, k) => {
      const an = (k / TURN) * 2 * Math.PI;
      return push(r(an), an, z);
    });
  let prev: number[] | undefined;
  for (let i = 0; i <= LAYERS; i++) {
    const t = i / LAYERS;
    const z = TOP - t * LONG;
    const body = Math.sqrt(clamp(1 - t ** 14));
    const thread = (an: number) =>
      0.24 * Math.sin((z / 0.95) * 2 * Math.PI + an) * smooth(3.2, 4, -z);
    const row = around((an) => (mix(2.15, 1.25, t) + thread(an)) * body + 0.02, z);
    if (prev) join(out, prev, row);
    prev = row;
  }
  const middle = push(0, 0, TOP);
  const rim = around(() => 2.17, TOP);
  rim.forEach((a, k) => out.idx.push(middle, rim[(k + 1) % TURN]!, a));
  threaded = solid(out);
  return threaded;
}

/** The pulp and its canals; seen when the tooth is made clear. */
export function insideOf(
  { pulp, canals }: Pick<ToothShape, 'pulp' | 'canals'>,
  basis: THREE.Matrix4,
  mat: THREE.Material,
): THREE.Group {
  const line = curve(pulp, true, 160);
  const ext = extents(line);
  const zs = line.map((p) => p[1]);
  const [lo, hi] = [Math.min(...zs) + 0.05, Math.max(...zs) - 0.05];
  const [N, K] = [30, 24];
  const mesh: Mesh = { pos: [], col: [], idx: [] };
  let prev: number[] | undefined;
  for (let i = 0; i <= N; i++) {
    const z = mix(hi, lo, i / N);
    const [a, b] = ext(z);
    const hw = Math.max(0.05, (b - a) / 2) * (i === 0 || i === N ? 0.1 : 1);
    const row = Array.from({ length: K }, (_, k) => {
      const t = (k / K) * 2 * Math.PI;
      mesh.pos.push((a + b) / 2 + hw * Math.cos(t), hw * 1.05 * Math.sin(t), z);
      return mesh.pos.length / 3 - 1;
    });
    if (prev) join(mesh, prev, row);
    prev = row;
  }
  const chamber = new THREE.BufferGeometry();
  chamber.setAttribute('position', new THREE.Float32BufferAttribute(mesh.pos, 3));
  chamber.setIndex(mesh.idx);
  chamber.computeVertexNormals();
  const tubes = canals.map((c) => {
    const path = new THREE.CatmullRomCurve3(c.map(([x, z]) => V(x, 0, z)));
    return new THREE.TubeGeometry(path, 40, 0.42, 14);
  });
  const group = new THREE.Group();
  group.add(...[chamber, ...tubes].map((g) => new THREE.Mesh(g, mat)));
  for (const o of group.children) o.renderOrder = 1;
  group.matrixAutoUpdate = false;
  group.matrix.copy(basis);
  return group;
}
