// What lies inside the arch: the palate above, the floor of the mouth and the tongue below.
import * as THREE from 'three';
import type { RidgeShape } from './gum.ts';
import { LENGTH } from './gum.ts';
import { clamp, mix, smooth } from './maths.ts';
import type { Colours } from './types.ts';

const WIDTH = 40;
/** The roof is smooth: every third line across it is enough. */
const EVERY = 3;
const HALF = LENGTH / 2;

function solid(pos: number[], col: number[], idx: number[], size: 3 | 4, mat: THREE.Material) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, size));
  g.setAttribute('aGum', plain(pos.length / 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}
/** Far from every tooth: no pocket to show. */
const plain = (count: number) =>
  new THREE.Float32BufferAttribute(
    Float32Array.from({ length: count * 2 }, (_, i) => (i % 2 === 0 ? 99 : 0)),
    2,
  );

export function buildLid(base: RidgeShape['base'], mat: THREE.Material): THREE.Mesh {
  const [pos, col, idx]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i <= HALF; i++) {
    for (const q of [i, LENGTH - i]) {
      const v = base[q]!;
      pos.push(v.x, v.y, v.z);
      col.push(0.55, 0.17, 0.18);
    }
    const a = i * 2;
    if (i < HALF) idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  return solid(pos, col, idx, 3, mat);
}

/** The folds behind the front teeth, the line in the middle and the papilla at its start. */
function relief(x: number, u: number, depth: number): { folds: number; line: number } {
  const side = Math.abs(u);
  const folds =
    0.42 *
    Math.sin((depth + Math.abs(x) * 0.42) * 1.75) *
    smooth(5, 9, depth) *
    (1 - smooth(18, 25, depth)) *
    smooth(0.06, 0.2, side) *
    (1 - smooth(0.7, 0.92, side));
  const line = -0.35 * Math.exp(-((x / 0.7) ** 2)) * (1 - smooth(30, 44, depth));
  const papilla = -1.1 * Math.exp(-((x / 1.5) ** 2) - ((depth - 5.4) / 2) ** 2);
  return { folds, line: line + papilla };
}

export function buildRoof(
  upper: boolean,
  inner: RidgeShape['inner'],
  C: Colours,
  mat: THREE.Material,
): THREE.Mesh {
  const [pos, col, idx]: [number[], number[], number[]] = [[], [], []];
  for (let row = 0; row <= HALF / EVERY; row++) {
    const i = row * EVERY;
    const [a, b] = [inner[i]!, inner[LENGTH - i]!];
    const forward = i / HALF;
    const rise = (upper ? 8.5 : -4.5) * smooth(2, 34, Math.abs(b.x - a.x));
    for (let j = 0; j <= WIDTH; j++) {
      const across = j / WIDTH;
      const u = across * 2 - 1;
      const x = mix(a.x, b.x, across);
      const z = mix(a.z, b.z, across);
      const v = 1 - Math.abs(u) ** (upper ? 2.3 : 3.4);
      const { folds, line } = upper ? relief(x, u, -z) : { folds: 0, line: 0 };
      const y = mix(a.y, b.y, across) + rise * v + folds + line;
      const low = upper && y > 16 ? 16 + 3.6 * Math.tanh((y - 16) / 3.6) : y;
      pos.push(x, low, z + v * (upper ? 6 : 0) * (1 - smooth(0, 0.4, forward)));
      const c = C.gum.clone().lerp(upper ? C.vault : C.floor, v * 0.75 + (forward < 0.1 ? 0.1 : 0));
      if (folds > 0) c.lerp(C.gumPale, folds);
      col.push(c.r, c.g, c.b, upper ? 1 : smooth(0, 0.22, forward));
      if (i === HALF || j === WIDTH) continue;
      const q = row * (WIDTH + 1) + j;
      const r = q + WIDTH + 1;
      if (upper) idx.push(q, q + 1, r + 1, q, r + 1, r);
      else idx.push(q, r + 1, q + 1, q, r, r + 1);
    }
  }
  return solid(pos, col, idx, 4, mat);
}

export function buildTongue(scale: number, C: Colours, mat: THREE.Material): THREE.Mesh {
  const g = new THREE.SphereGeometry(1, 64, 40);
  const q = g.getAttribute('position');
  const col: number[] = [];
  for (let i = 0; i < q.count; i++) {
    const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)];
    const wide = 15.6 * (1 - 0.12 * smooth(0, 1, z));
    const furrow = 1.5 * Math.exp(-((x / 0.13) ** 2)) * (1 - smooth(0.6, 0.95, z));
    const Z = z * 23 - 32;
    q.setXYZ(i, x * wide * scale, y * 5 - 12.5 - (y > 0 ? furrow : 0), Z * scale);
    const c = C.tongue.clone().lerp(C.tongueDeep, clamp(0.55 - y * 0.6));
    col.push(c.r, c.g, c.b, smooth(-54, -40, Z));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setAttribute('aGum', plain(q.count));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat);
  mesh.renderOrder = 2;
  mesh.receiveShadow = true;
  return mesh;
}
