// Where the teeth of one jaw stand: along the arch, with their crowns meeting at one height.
import * as THREE from 'three';
import { RIGHT_TEETH } from '../art/shapes.ts';
import { isPrimary, isRight } from '../art/tooth.ts';
import { crownMesh, mend } from './crown.ts';
import { clamp, geometry, type Mesh, V } from './maths.ts';
import { rootMesh } from './root.ts';
import type { Colours, Form, Mats, Seat, ToothPlace } from './types.ts';

/** Half an arch as points from the midline to the back: distance to the side, depth from the front. */
const ARCH = {
  upper: [
    [0, 0],
    [6, 0.9],
    [11.6, 3.6],
    [16.6, 8.2],
    [20.6, 14.6],
    [23.4, 21.6],
    [25.8, 30],
    [27.6, 39.5],
    [28.4, 48],
    [28.2, 60],
  ],
  lower: [
    [0, 0],
    [4.5, 0.5],
    [9, 2.5],
    [13.4, 6.6],
    [17.4, 13],
    [20.6, 20],
    [23.6, 29],
    [26.2, 39.5],
    [28, 50],
    [28.6, 62],
  ],
} as const;
/** The jaw of a child is smaller: by how many teeth stand in half of it. */
const SCALE: Readonly<Record<number, number>> = { 5: 0.76, 6: 0.92 };
export const jawScale = (half: number) => SCALE[half] ?? 1;
/** How far each tooth leans outwards, from the midline to the back, in degrees. */
const LEAN = {
  upper: [0, 14, 12, 7, 2, -1, -4, -6, -8],
  lower: [0, 8, 7, 3, -3, -6, -10, -13, -15],
} as const;
const STEPS = 600;
/** Neighbours touch. */
const TOUCH = 0.985;

export interface Way {
  p: THREE.Vector3;
  /** Along the arch, and out of it. */
  t: THREE.Vector3;
  n: THREE.Vector3;
}
/** A place on the arch: above 0 is the patient's left, at the viewer's right. */
export function archWay(upper: boolean, scale: number): (s: number) => Way {
  const line = (upper ? ARCH.upper : ARCH.lower).map(([x, d]) => V(x * scale, 0, -d * scale));
  const half = new THREE.CatmullRomCurve3(line, false, 'centripetal');
  const pts = half.getSpacedPoints(STEPS);
  const total = half.getLength();
  return (s) => {
    const a = clamp(Math.abs(s) / total) * STEPS;
    const i = Math.min(STEPS - 1, Math.floor(a));
    const p = pts[i]!.clone().lerp(pts[i + 1]!, a - i);
    const t = pts[i + 1]!.clone()
      .sub(pts[Math.max(0, i - 1)]!)
      .normalize();
    const n = V(t.z, 0, -t.x);
    if ((n.z < 0 && a < 60) || (n.x < 0 && a >= 60)) n.multiplyScalar(-1);
    if (s < 0) for (const v of [p, t, n]) v.x *= -1;
    return { p, t, n };
  };
}

function toothPlace(
  n: number,
  crown: Mesh & { height: number },
  form: Form,
  basis: THREE.Matrix4,
  upper: boolean,
  C: Colours,
  mats: Mats,
): ToothPlace {
  const shape = shapeOf(n);
  const group = new THREE.Group();
  const flip = new THREE.Matrix3().setFromMatrix4(basis).determinant() < 0;
  const add = (mesh: Mesh, mat: THREE.Material, own: boolean) => {
    const geo = geometry(mesh, flip);
    if (!own) {
      const down = mesh.pos.filter((_, i) => i % 3 === 2);
      geo.setAttribute('aDown', new THREE.Float32BufferAttribute(down, 1));
    }
    geo.applyMatrix4(basis);
    if (own) mend(geo, mesh);
    else geo.computeVertexNormals();
    const solid = new THREE.Mesh(geo, mat);
    solid.castShadow = true;
    solid.receiveShadow = true;
    solid.userData = { n };
    group.add(solid);
    return solid;
  };
  // A unit of a bridge has its crown, on a planned implant too.
  const stands = !form.gone || form.bridge !== undefined;
  const rooted = !form.gone || form.implant || form.implantPlan;
  return {
    group,
    crown: stands ? add(crown, mats.tooth(n, crown.height, shape.kind), true) : undefined,
    root: rooted
      ? add(rootMesh(shape, form, upper, C), form.implantPlan ? mats.plan : mats.root, false)
      : undefined,
    surfaces: crown.surf ?? [],
    basis,
    shape,
  };
}
const NO_FORM: Form = {
  gone: false,
  implant: false,
  implantPlan: false,
  pontic: false,
  bridge: undefined,
};
/** The left side is the mirror of the right, which is the one that is drawn. */
function shapeOf(n: number) {
  const quadrant = Math.floor(n / 10);
  const right = { 2: 1, 3: 4, 6: 5, 7: 8 }[quadrant] ?? quadrant;
  const shape = RIGHT_TEETH[right * 10 + (n % 10)];
  if (!shape) throw new Error(`no tooth ${String(n)}`);
  return shape;
}

/** The teeth of one jaw, `list` from the patient's right to left. */
export function seatTeeth(
  upper: boolean,
  list: readonly number[],
  states: Readonly<Record<number, Form>>,
  way: (s: number) => Way,
  C: Colours,
  mats: Mats,
): { seats: Seat[]; teeth: Map<number, ToothPlace> } {
  const dir = upper ? -1 : 1;
  const seats: Seat[] = [];
  const teeth = new Map<number, ToothPlace>();
  for (const right of [true, false]) {
    let s = 0;
    const side = list.filter((n) => isRight(n) === right);
    for (const n of right ? side.toReversed() : side) {
      const i = n % 10;
      const shape = shapeOf(n);
      const xs = shape.occlusal.map((p) => p[0]);
      const ys = shape.occlusal.map((p) => p[1]);
      const w = (Math.max(...xs) - Math.min(...xs)) * TOUCH;
      const mid = (s + w / 2) * (right ? -1 : 1);
      s += w;
      const { p, t, n: out } = way(mid);
      const crown = crownMesh(shape, C);
      // Milk teeth stand upright.
      const lean = LEAN[upper ? 'upper' : 'lower'][i] ?? 0;
      const tilt = THREE.MathUtils.degToRad(isPrimary(n) ? lean * 0.4 : lean);
      const up = V(0, dir, 0)
        .multiplyScalar(Math.cos(tilt))
        .addScaledVector(out, Math.sin(tilt))
        .normalize();
      const o = out.clone().addScaledVector(up, -out.dot(up)).normalize();
      const m = t.clone().multiplyScalar(-1);
      const front = i <= 3 ? 1 : i === 4 ? 0.4 : 0;
      const rise =
        -dir * crown.height * Math.cos(tilt) +
        (upper ? 0.45 : -0.45) * Math.max(0, i - 6) +
        (upper ? -0.7 : 1.3) * front;
      const neck = p
        .clone()
        .setY(rise)
        .addScaledVector(out, -Math.sin(tilt) * crown.height * 0.6);
      const basis = new THREE.Matrix4().makeBasis(m, o, up).setPosition(neck);
      teeth.set(n, toothPlace(n, crown, states[n] ?? NO_FORM, basis, upper, C, mats));
      seats.push({
        n,
        kind: shape.kind,
        at: neck,
        out: o,
        mesial: m,
        s: mid,
        half: w / 2,
        height: crown.height,
        deepB: -Math.min(...ys),
        deepL: Math.max(...ys),
      });
    }
  }
  return { seats: seats.sort((a, b) => a.s - b.s), teeth };
}
