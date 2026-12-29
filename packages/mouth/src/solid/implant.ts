// An implant without its crown: only its cap stands out of the gum.
import type * as THREE from 'three';
import { TINT } from './looks.ts';
import { geometry, type Mesh, mix } from './maths.ts';

const ROUND = 32;
const STEPS = 6;
/** How far it stands out, and how deep it is drawn into the gum. */
const TOP = 1.3;
const DEEP = 5;

export function implantOf(planned: boolean): THREE.BufferGeometry {
  const out: Mesh = { pos: [], col: [], idx: [] };
  const tint = planned ? TINT.plan : TINT.metal;
  const push = (r: number, k: number, z: number, c: THREE.Color) => {
    const a = (k / ROUND) * 2 * Math.PI;
    out.pos.push(r * Math.cos(a), r * Math.sin(a), z);
    out.col.push(c.r, c.g, c.b);
  };
  const next = (k: number) => (k + 1) % ROUND;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    for (let k = 0; k < ROUND; k++) push(mix(2.17, 1.9, t), k, mix(TOP, -DEEP, t), tint);
    if (i === 0) continue;
    for (let k = 0; k < ROUND; k++) {
      const [a, b] = [(i - 1) * ROUND, i * ROUND];
      out.idx.push(a + k, a + next(k), b + next(k), a + k, b + next(k), b + k);
    }
  }
  const cap = out.pos.length / 3;
  push(0, 0, TOP, tint);
  // A planned one is striped, not only violet.
  for (let k = 0; k < ROUND; k++) push(2.17, k, TOP, planned && k % 8 < 4 ? TINT.planPale : tint);
  for (let k = 0; k < ROUND; k++) out.idx.push(cap, cap + 1 + next(k), cap + 1 + k);
  const solid = geometry(out);
  solid.computeVertexNormals();
  return solid;
}
