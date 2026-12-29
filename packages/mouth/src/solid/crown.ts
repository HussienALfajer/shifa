// One crown, from the outlines of shapes.ts to a solid.
import * as THREE from 'three';
import type { ToothShape } from '../art/shape.ts';
import { drawnAs, shapeOf } from '../art/teeth.ts';
import type { Top } from '../art/tooth.ts';
import { TINT } from './looks.ts';
import {
  clamp,
  curve,
  extents,
  geometry,
  lineDist,
  type Mesh,
  mix,
  RINGS,
  radial,
  smooth,
  V,
} from './maths.ts';

function surfaceOf(shape: ToothShape, x: number, y: number, inner: boolean): Top {
  if (inner) return 'O';
  const steep = Math.abs(x) / (Math.abs(y) + 1e-6);
  if (steep > (shape.kind === 'premolar' ? 0.62 : 1.05)) return x > 0 ? 'M' : 'D';
  return y < 0 ? 'B' : 'L';
}
/** One crown in millimetres: x to mesial, y to the cheek, z from the neck to the edge. */
function crownMesh(shape: ToothShape): Mesh & { height: number } {
  const out = { pos: [], col: [], idx: [], surf: [], loc: [], near: [] } as Required<Mesh>;
  const wide = (shape.cusps[0]?.[2] ?? 1) > 1.4;
  const ring: number[][] = [];
  const crown = curve(shape.crown, true, 160);
  const H = Math.max(...crown.map((p) => p[1]));
  const ext = extents(crown);
  const maxW = Math.max(
    ...Array.from({ length: 40 }, (_, i) => {
      const e = ext((i / 40) * H);
      return e[1] - e[0];
    }),
  );
  const occ = curve(shape.occlusal, true, 160);
  const color = new THREE.Color();
  const push = (x: number, y: number, z: number, inner = false, cap = false, ring = 1) => {
    const t = z / H;
    color
      .copy(TINT.neck)
      .lerp(TINT.body, smooth(0, 0.3, t))
      .lerp(TINT.enamel, smooth(0.2, 0.62, t));
    if (shape.kind === 'anterior') color.lerp(TINT.edge, smooth(0.8, 1, t) * 0.55);
    out.surf.push(surfaceOf(shape, x, y, inner));
    out.loc.push(x, y, z);
    // How far from the chewing surface's edge, and how near to a groove.
    out.near.push(
      shape.kind === 'anterior' ? (inner ? 0 : 1) : cap ? ring : 1,
      cap ? lineDist(x, y, shape.fissures) : 9,
    );
    out.pos.push(x, -y, z);
    out.col.push(color.r, color.g, color.b);
    return out.pos.length / 3 - 1;
  };
  if (shape.kind !== 'anterior') {
    const rad = radial(occ, [0, 0]);
    const top = 0.8;
    const amp = shape.kind === 'molar' ? 1.9 : 2.5;
    const base = H - amp - 0.35;
    const height = (x: number, y: number, s: number) => {
      let c = 0;
      for (const [cx, cy, r] of shape.cusps) {
        const d2 = ((x - cx * 1.02) ** 2 + (y - cy * 1.02) ** 2) / (2 * (r * 0.78) ** 2);
        c = Math.max(c, Math.exp(-d2) * (r > 1.3 ? 1 : 0.72)) + 0.12 * Math.exp(-d2);
      }
      const g = lineDist(x, y, shape.fissures);
      const inside = 1 - smooth(0.74, 0.86, s);
      const groove = Math.exp(-((g / 0.3) ** 2)) * inside;
      const broad = Math.exp(-((g / 0.95) ** 2)) * inside;
      const rim = 0.55 * Math.exp(-(((s - 0.76) / 0.17) ** 2));
      return {
        z:
          base +
          amp * c * 0.92 +
          rim -
          0.75 * broad -
          0.42 * groove -
          0.75 * smooth(0.8, 1, s) ** 1.5,
        groove,
      };
    };
    const walls = 12,
      caps = 26;
    for (let i = 0; i <= walls; i++) {
      const t = i / walls,
        row: number[] = [];
      for (let k = 0; k < RINGS; k++) {
        const a = (k / RINGS) * 2 * Math.PI,
          R = rad(a),
          cx = Math.cos(a),
          cy = Math.sin(a);
        const zt = height(cx * R * top, cy * R * top, 1).z;
        const z = zt * t,
          e = ext(clamp(z, 0.02, H * 0.8));
        const md = clamp((e[1] - e[0]) / maxW, 0.74, 1);
        // Cheek side bulges low; the tongue side of lower teeth and all tops lean in.
        const bl = 0.84 + 0.16 * Math.sin(Math.PI * clamp(t * 0.95 + 0.12)) ** 0.8;
        const p = Math.hypot(cx * md, cy * bl) * mix(1, top, clamp((t - 0.4) / 0.6) ** 2.3);
        row.push(push(cx * R * p, cy * R * p, z));
      }
      ring.push(row);
    }
    for (let j = 1; j <= caps; j++) {
      const s = 1 - j / caps,
        row: number[] = [];
      for (let k = 0; k < RINGS; k++) {
        const a = (k / RINGS) * 2 * Math.PI,
          R = rad(a) * top,
          x = Math.cos(a) * R * s,
          y = Math.sin(a) * R * s;
        const h = height(x, y, s);
        row.push(push(x, y, h.z, s < 0.76, true, s));
      }
      ring.push(row);
    }
  } else {
    const ys = occ.map((p) => p[1]);
    const yb = -Math.min(...ys),
      yl = Math.max(...ys);
    const topZ = (x: number) => {
      let m = 0;
      for (let i = 0; i < crown.length; i++) {
        const a = crown[i]!,
          b = crown[(i + 1) % crown.length]!;
        if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0])
          m = Math.max(m, mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])));
      }
      return m || H * 0.9;
    };
    const walls = 26,
      shoulder = H * (wide ? 0.64 : 0.88);
    for (let i = 0; i <= walls; i++) {
      const t = i / walls,
        row: number[] = [];
      const e = ext(clamp(t * shoulder, 0.02, shoulder));
      const close = 1 - smooth(0.965, 1, t) * 0.16;
      const x0 = (e[0] + e[1]) / 2,
        hw = ((e[1] - e[0]) / 2) * close * mix(1, 0.965, smooth(0.8, 1, t));
      const front = mix(yb * 0.86, yb * 0.5, t ** 1.7) + 0.35 * Math.sin(Math.PI * t);
      const cing = 0.95 * Math.exp(-(((t - 0.24) / 0.17) ** 2));
      const back = mix(yl * 0.72, -yb * 0.5 + (wide ? 1.25 : 0.95), smooth(0.06, 0.82, t)) + cing;
      const y0 = (back - front) / 2,
        hy = ((back + front) / 2) * close;
      const n = mix(2.1, 3.4, smooth(0.35, 0.95, t));
      for (let k = 0; k < RINGS; k++) {
        const a = (k / RINGS) * 2 * Math.PI,
          ca = Math.cos(a),
          sa = Math.sin(a);
        const x = x0 + hw * Math.sign(ca) * Math.abs(ca) ** (2 / n);
        let y = y0 + hy * Math.sign(sa) * Math.abs(sa) ** (2 / n);
        // The face curves round to the sides, with two shallow grooves.
        const u = (x - x0) / (hw || 1);
        y += 0.8 * u * u * smooth(0.1, 0.6, t);
        if (sa < 0) y -= 0.1 * Math.cos(u * 6.3) * smooth(0.35, 0.8, t) * (1 - u * u);
        else y -= 0.6 * smooth(0.3, 0.75, t) * (1 - u * u) ** 2;
        const z = t * Math.max(shoulder * 0.94, topZ(clamp(x, x0 - hw * 0.98, x0 + hw * 0.98)));
        row.push(push(x, y, z, sa > 0.25 && t > 0.45 && Math.abs(u) < 0.7));
      }
      ring.push(row);
    }
    const last = ring.at(-1)!;
    const c = [0, 0, 0];
    for (const i of last) {
      c[0]! += out.pos[i * 3]!;
      c[1]! += out.pos[i * 3 + 1]!;
      c[2]! += out.pos[i * 3 + 2]!;
    }
    const m = push(c[0]! / RINGS, -c[1]! / RINGS, c[2]! / RINGS + 0.05);
    ring.push(last.map(() => m));
  }
  for (let i = 1; i < ring.length; i++)
    for (let k = 0; k < RINGS; k++) {
      const n = (k + 1) % RINGS,
        a = ring[i - 1]![k]!,
        b = ring[i - 1]![n]!,
        c = ring[i]![k]!,
        d = ring[i]![n]!;
      out.idx.push(a, d, b, a, c, d);
    }
  return { ...out, height: H };
}
/** The last ring of a crown meets in one point; its normals are averaged so no star shows. */
function mend(geo: THREE.BufferGeometry, mesh: Mesh) {
  geo.computeVertexNormals();
  const n = geo.getAttribute('normal'),
    p = geo.getAttribute('position');
  const c = p.count;
  if (mesh.pos.length / 3 !== c) return;
  const start = c - RINGS;
  const s = V(0, 0, 0);
  if (
    V()
      .fromBufferAttribute(p, start)
      .distanceTo(V().fromBufferAttribute(p, c - 1)) > 0.01
  )
    return;
  for (let i = start; i < c; i++) s.add(V().fromBufferAttribute(n, i));
  s.normalize();
  for (let i = start; i < c; i++) n.setXYZ(i, s.x, s.y, s.z);
}

export interface Crown {
  readonly geometry: THREE.BufferGeometry;
  /** The surface each of its points is on. */
  readonly surfaces: readonly Top[];
  readonly height: number;
}
const CROWNS = new Map<number, Crown>();
/** The left side is the mirror of the right, so both stand on one solid; it is kept for the next
 * mouth too. */
export function crownOf(n: number): Crown {
  const key = drawnAs(n);
  const kept = CROWNS.get(key);
  if (kept) return kept;
  const mesh = crownMesh(shapeOf(n));
  const solid = geometry(mesh);
  mend(solid, mesh);
  const crown = { geometry: solid, surfaces: mesh.surf ?? [], height: mesh.height };
  CROWNS.set(key, crown);
  return crown;
}
