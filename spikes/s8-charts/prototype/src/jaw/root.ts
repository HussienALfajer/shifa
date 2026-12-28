// What stands under the gum: roots, an implant, and the pulp inside a tooth.
import * as THREE from 'three';
import type { ToothShape } from '../art/shapes.ts';
import { clamp, curve, extents, type Mesh, mix, type P, smooth, V } from './maths.ts';
import type { Colours, Form } from './types.ts';
export function rootMesh(shape: ToothShape, st: Form, upper: boolean, C: Colours): Mesh {
  const out: Mesh = { pos: [], col: [], idx: [] };
  const occ = shape.occlusal.map((p) => p[1]);
  const depth = (Math.max(...occ) - Math.min(...occ)) * 0.78;
  /** The outline cut at a height: one run, or one per root under the fork. */
  const runs = (line: P[], y: number): P[] => {
    const xs: number[] = [];
    for (let i = 0; i < line.length; i++) {
      const a = line[i]!,
        b = line[(i + 1) % line.length]!;
      if ((a[1] - y) * (b[1] - y) < 0) xs.push(mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])));
    }
    xs.sort((a, b) => a - b);
    const out: P[] = [];
    for (let i = 0; i + 1 < xs.length; i += 2)
      if (xs[i + 1]! - xs[i]! > 0.05) out.push([xs[i]!, xs[i + 1]!]);
    return out;
  };
  const make = (outline: readonly P[], y0: number, dep: number) => {
    const line = curve(outline, true, 260),
      low = Math.min(...line.map((p) => p[1]));
    let fork = 0,
      split: P[] = [];
    for (let y = -2; y > low; y -= 0.1) {
      const r = runs(line, y);
      if (r.length === 2) {
        fork = y;
        split = r;
        break;
      }
    }
    if (!fork || fork - low < 4) {
      tube(y0, dep, extents(line), low);
      return;
    }
    const cut = (split[0]![1] + split[1]![0]) / 2;
    for (const k of [0, 1]) {
      let end = fork;
      for (let y = fork; y > low; y -= 0.05) {
        const r = runs(line, y);
        if (r.length === 2 || (r[0] && (r[0][0] < cut ? 0 : 1) === k)) end = y;
        else break;
      }
      tube(
        y0,
        dep,
        (y) => {
          const r = runs(line, Math.max(y, end + 0.06));
          const own = r.length === 2 ? r[k]! : (r[0] ?? [cut, cut]);
          if (r.length === 2) return own;
          if (y < fork) return own;
          const [a, b] = own;
          return k === 0 ? [a, Math.min(b, cut + 0.5)] : [Math.max(a, cut - 0.5), b];
        },
        end,
      );
    }
  };
  const tube = (y0: number, dep: number, ext: (y: number) => P, low: number) => {
    const end = low + 0.02;
    let prev: number[] | undefined;
    const N = 40,
      K = 36;
    for (let i = 0; i <= N; i++) {
      const t = i / N,
        z = mix(0.35, end, 1 - (1 - t) ** 1.15),
        [a, b] = ext(z),
        hw = Math.max((b - a) / 2, 0.02),
        hy = Math.min(dep / 2, hw * 2.4) * Math.sqrt(clamp(1 - t ** 3.2)) + 0.02;
      const col = new THREE.Color().copy(C.root).lerp(C.rootEnd, clamp(-z / 13));
      const row: number[] = [];
      for (let k = 0; k < K; k++) {
        const an = (k / K) * 2 * Math.PI;
        out.pos.push(
          (a + b) / 2 + hw * Math.cos(an),
          y0 * (0.55 + 0.45 * smooth(0, 0.5, t)) + hy * Math.sin(an),
          z,
        );
        out.col.push(col.r, col.g, col.b);
        row.push(out.pos.length / 3 - 1);
      }
      if (prev)
        for (let k = 0; k < K; k++) {
          const n = (k + 1) % K;
          out.idx.push(prev[k]!, prev[n]!, row[n]!, prev[k]!, row[n]!, row[k]!);
        }
      prev = row;
    }
  };
  if (st.implant || st.implantPlan) {
    let prev: number[] | undefined;
    const K = 32,
      N = 130,
      // Only its cap stands out of the gum; the thread begins at the bone.
      top = 1.3,
      L = top + 11.6;
    const cap = (z: number) => {
      const c = new THREE.Color().copy(st.implantPlan ? C.plan : C.metal);
      const w = new THREE.Color('#f1ecfa');
      const m = out.pos.length / 3;
      out.pos.push(0, 0, z);
      out.col.push(c.r, c.g, c.b);
      for (let k = 0; k < K; k++) {
        const an = (k / K) * 2 * Math.PI;
        out.pos.push(2.17 * Math.cos(an), 2.17 * Math.sin(an), z);
        const q = st.implantPlan && k % 8 < 4 ? w : c;
        out.col.push(q.r, q.g, q.b);
      }
      for (let k = 0; k < K; k++) out.idx.push(m, m + 1 + ((k + 1) % K), m + 1 + k);
    };
    for (let i = 0; i <= N; i++) {
      const t = i / N,
        z = top - t * L;
      const row: number[] = [];
      for (let k = 0; k < K; k++) {
        const an = (k / K) * 2 * Math.PI;
        const thr = 0.24 * Math.sin((z / 0.95) * 2 * Math.PI + an) * smooth(3.2, 4, -z);
        const r = (mix(2.15, 1.25, t) + thr) * Math.sqrt(clamp(1 - t ** 14)) + 0.02;
        const col = new THREE.Color().copy(st.implantPlan ? C.plan : C.metal);
        out.pos.push(r * Math.cos(an), r * Math.sin(an), z);
        out.col.push(col.r, col.g, col.b);
        row.push(out.pos.length / 3 - 1);
      }
      if (prev)
        for (let k = 0; k < K; k++) {
          const n = (k + 1) % K;
          out.idx.push(prev[k]!, prev[n]!, row[n]!, prev[k]!, row[n]!, row[k]!);
        }
      prev = row;
    }
    cap(top);
    return out;
  }
  const many = upper && shape.back && shape.kind === 'molar';
  for (const r of shape.roots) make(r, many ? 1.9 : 0, many ? depth * 0.55 : depth);
  if (shape.back) make(shape.back, many ? -2.6 : -1.7, depth * 0.55);
  return out;
}
/** The pulp and its canals, in the tooth's own place; seen when the tooth is made clear. */
export function inside(
  { pulp, canals }: Pick<ToothShape, 'pulp' | 'canals'>,
  basis: THREE.Matrix4,
  mat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const line = curve(pulp, true, 160),
    ext = extents(line);
  const ys = line.map((p) => p[1]);
  const [lo, hi] = [Math.min(...ys) + 0.05, Math.max(...ys) - 0.05];
  const pos: number[] = [],
    idx: number[] = [];
  const N = 30,
    K = 24;
  for (let i = 0; i <= N; i++) {
    const z = mix(hi, lo, i / N),
      [a, b] = ext(z),
      hw = Math.max(0.05, (b - a) / 2) * (i === 0 || i === N ? 0.1 : 1);
    for (let k = 0; k < K; k++) {
      const t = (k / K) * 2 * Math.PI;
      pos.push((a + b) / 2 + hw * Math.cos(t), hw * 1.05 * Math.sin(t), z);
    }
    if (i)
      for (let k = 0; k < K; k++) {
        const a0 = (i - 1) * K + k,
          b0 = (i - 1) * K + ((k + 1) % K);
        idx.push(a0, b0, b0 + K, a0, b0 + K, a0 + K);
      }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.applyMatrix4(basis);
  g.add(new THREE.Mesh(geo, mat));
  for (const c of canals) {
    const path = new THREE.CatmullRomCurve3(c.map(([x, y]) => V(x, 0, y)));
    const t = new THREE.TubeGeometry(path, 40, 0.42, 14);
    t.applyMatrix4(basis);
    g.add(new THREE.Mesh(t, mat));
  }
  return g;
}
