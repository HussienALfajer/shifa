// A whole mouth in solid form with its coats, built from the record.
import * as THREE from 'three';
import { isUpper } from '../art/tooth.ts';
import { along, formOf, type Marks, type MouthMarks } from '../mouth/records.ts';
import type { Exam, Side } from '../perio/model.ts';
import { jawScale } from './arch.ts';
import { buildJaw } from './build.ts';
import { RIDGE_CORNERS } from './gum.ts';
import {
  boneCoat,
  glassOf,
  gumCoat,
  planCoat,
  rootCoat,
  type Seen,
  smoothCoat,
  softCoat,
  type ToothCoat,
  toothCoat,
} from './coats.ts';
import { colours, type Mood, PAINT } from './looks.ts';
import type { Jaw, Mats, Seat } from './types.ts';

export type Placed = Seat & { jaw: Jaw };
export interface Mouth {
  jaws: readonly [Jaw, Jaw];
  group: THREE.Group;
  seats: ReadonlyMap<number, Placed>;
  coats: ReadonlyMap<number, ToothCoat>;
  /** 1 for an adult's jaw, less for a child's. */
  size: number;
  root: ReturnType<typeof rootCoat>;
  gum: ReturnType<typeof gumCoat>;
  bone: ReturnType<typeof boneCoat>;
  /** Marks for the dentist, or teeth as the patient has them. */
  paint: (rec: MouthMarks, seen: Seen) => void;
  /** What is on the teeth steps back while the gum is measured. */
  hush: (on: boolean) => void;
  pockets: (exam: Exam, rec: MouthMarks) => void;
  /** The gum is clear now. */
  bare: boolean;
  /** With the gum clear the roots, the implants and the bone are seen. */
  reveal: (clear: boolean) => void;
  end: () => void;
}

/** The bone is the same ridge, drawn in towards its own middle. */
function buildBone({ ridge }: Jaw, mat: THREE.Material): THREE.Mesh {
  const b = ridge.clear.clone();
  const p = b.getAttribute('position');
  const { row } = ridge;
  const rows = ridge.where.length / row;
  for (let i = 0; i < rows; i++) {
    let [x, z] = [0, 0];
    for (let c = 8; c < 56; c++) {
      x += p.getX(i * row + c) / 48;
      z += p.getZ(i * row + c) / 48;
    }
    for (let k = i * row; k < (i + 1) * row; k++) {
      const [dx, dz] = [p.getX(k) - x, p.getZ(k) - z];
      const f = Math.max(0, 1 - 0.6 / Math.max(0.01, Math.hypot(dx, dz)));
      p.setXYZ(k, x + dx * f, p.getY(k), z + dz * f);
    }
  }
  b.setDrawRange(0, RIDGE_CORNERS);
  b.computeVertexNormals();
  b.setAttribute('aGum', ridge.clear.getAttribute('aGum'));
  const bone = new THREE.Mesh(b, mat);
  bone.renderOrder = 2;
  bone.visible = false;
  return bone;
}

/** A pocket is as wide as what it surrounds: an implant without its crown is narrower than a tooth. */
export const pocketReach = (r: Marks | undefined, seat: Seat) =>
  r?.implant && !r.crown ? Math.min(1, 3 / seat.half) : 1;

/** The depth of the pocket written along the gum, eased from tooth to tooth. */
function writePockets({ ridge, seats }: Jaw, exam: Exam, rec: MouthMarks) {
  const reach = new Map(seats.map((s) => [s.n, pocketReach(rec[s.n], s)]));
  const depth = along(exam, 'depth');
  const { where, row, solid, clear } = ridge;
  const rows = where.length / row;
  const [a, b] = [solid.getAttribute('aGum'), clear.getAttribute('aGum')];
  for (const side of ['buccal', 'lingual'] satisfies Side[]) {
    const raw = Array.from({ length: rows }, (_, i) => {
      const [n, at] = where[i * row]!;
      // Past the last tooth the pocket runs out.
      const wide = reach.get(n) ?? 1;
      const runs = i < 40 || i > rows - 40 || wide < 1;
      const end = runs ? Math.max(0, 1 - Math.max(0, Math.abs(at) / wide - 1) * 4) : 1;
      return rec[n]?.gone ? 0 : depth(n, side, at / wide) * end;
    });
    const [from, to] = side === 'buccal' ? [0, 32] : [32, row];
    for (let i = 0; i < rows; i++) {
      let [v, w] = [0, 0];
      for (let q = Math.max(0, i - 20); q <= Math.min(rows - 1, i + 20); q++) {
        const f = Math.exp(-(((q - i) / 6) ** 2));
        v += raw[q]! * f;
        w += f;
      }
      for (let c = from; c < to; c++) for (const x of [a, b]) x.setY(i * row + c, v / w);
    }
  }
  a.needsUpdate = true;
  b.needsUpdate = true;
}

export function createMouth(mood: Mood, rec: MouthMarks, exam: Exam): Mouth {
  const coats = new Map<number, ToothCoat>();
  const gum = gumCoat(mood);
  const root = rootCoat();
  const bone = boneCoat();
  const link = smoothCoat(PAINT.crown);
  const mats: Mats = {
    tooth: (n, h, kind) => {
      const c = toothCoat(mood, h, kind);
      coats.set(n, c);
      return c.m;
    },
    root: root.m,
    gum: gum.m,
    fade: softCoat(mood),
    plan: planCoat(mood),
    link,
    linkPlan: planCoat(mood, '#cdb4f0'),
  };
  const recession = along(exam, 'margin');
  const C = colours();
  const forms = formOf(rec);
  const teeth = Object.keys(rec).map(Number);
  const jaw = (up: boolean) =>
    buildJaw(
      up,
      teeth.filter((n) => isUpper(n) === up).toSorted(order),
      forms,
      (n, side, at) => Math.max(0, recession(n, side, at)),
      C,
      mats,
    );
  const jaws = [jaw(true), jaw(false)] as const;
  const group = new THREE.Group();
  group.add(...jaws.map((j) => j.group));
  const seats = new Map(jaws.flatMap((j) => j.seats.map((s) => [s.n, { ...s, jaw: j }] as const)));
  const glassGum = glassOf(gum.m, 0.26);
  const bones = jaws.map((j) => {
    const b = buildBone(j, bone.m);
    j.group.add(b);
    return b;
  });
  const mouth: Mouth = {
    jaws,
    group,
    seats,
    coats,
    size: jawScale(jaws[0].seats.length / 2),
    root,
    gum,
    bone,
    paint: (now, seen) => {
      const forDentist = seen === 'dentist';
      for (const [n, c] of coats) {
        const r = now[n];
        if (r) c.set(r, seen);
      }
      link.color.set(forDentist ? PAINT.crown : PAINT.newCrown);
      for (const j of jaws) {
        for (const l of j.links) l.mesh.visible = forDentist || !l.planned;
        for (const [n, t] of j.teeth) {
          const r = now[n];
          // What is planned for a gap is not in the patient's mouth yet.
          t.group.visible = forDentist || !r?.gone || r.bridge === 'existing';
        }
      }
    },
    hush: (on) => {
      for (const c of coats.values()) c.quiet.value = on ? 0.82 : 0;
      if (on) link.color.set(PAINT.newCrown);
    },
    pockets: (now, marks) => {
      for (const j of jaws) writePockets(j, now, marks);
    },
    bare: false,
    reveal: (clear) => {
      mouth.bare = clear;
      root.cut.value = clear ? 99 : 5;
      jaws.forEach((j, i) => {
        bones[i]!.visible = clear;
        for (const t of j.teeth.values()) if (t.root) t.root.receiveShadow = !clear;
        j.ridge.mesh.geometry = clear ? j.ridge.clear : j.ridge.solid;
        j.ridge.mesh.material = clear ? glassGum : gum.m;
        j.ridge.mesh.castShadow = !clear;
        for (const m of j.rest) m.visible = !clear;
      });
    },
    end: () => {
      group.removeFromParent();
      group.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const { geometry, material } = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
        geometry.dispose();
        material.dispose();
      });
    },
  };
  return mouth;
}
/** From the patient's right to left. */
const order = (a: number, b: number) => place(a) - place(b);
const place = (n: number) => ([1, 4, 5, 8].includes(Math.floor(n / 10)) ? -1 : 1) * (n % 10);
