// Makes the still picture of the patient's app out of the solid mouth (OD-335, slice B-01-08): one
// picture of each jaw, and what changes on a tooth cut out of it. Runs in a browser on the machine of
// whoever changes the solid mouth (`scripts/still.mjs`), never in the product.
import { archOf, type Dentition, isMilk, SURFACES, sharesPlace } from '@shifa/dental-chart';
import * as THREE from 'three';
import { type Marks, type MouthMarks, NO_MARKS } from '../marks.ts';
import { archWay, jawScale, seatInstead, seatTeeth } from '../solid/arch.ts';
import { createCoats } from '../solid/coats.ts';
import { crownOf } from '../solid/crown.ts';
import { type Jaw, layGum, paintTeeth, raiseSeats } from '../solid/jaw.ts';
import { face, LENS, lay } from '../solid/lay.ts';
import { createLights } from '../solid/lights.ts';
import { LIGHT, PAINT } from '../solid/looks.ts';
import { smooth, V } from '../solid/maths.ts';
import { dotAt } from '../solid/places.ts';
import type { Seat } from '../solid/types.ts';
import { type Cut, HIGH, packed, type StillTooth, WIDE } from './pack.ts';

/** The colours of the patient's legend: one for what needs care, one for whatever was treated. */
Object.assign(PAINT, { caries: '#e2570f', crown: '#5f93e2' });
/** Of the approved drawing: both arches on a sheet, and the part of it each jaw is cut from. */
const SHEET = { w: WIDE, h: 568 };
const FROM = { upper: 26, lower: 300 } as const;
/** Points of the picture for one of the sheet, and how much finer it is drawn before. */
const FINE = 3;
const OVER = 2;
const QUALITY = 0.82;
/** How far a tooth's cell reaches from its middle, in millimetres. */
const REACH = 10.5;
/** How softly a changed place passes into its neighbours and into the rest of the gum. */
const SOFT = { crown: 4, gum: 14, out: 9 };

type Pixels = Uint8Array;
interface Shot {
  readonly px: Pixels;
}
const [W, FULL] = [WIDE * FINE, FINE * OVER];

export async function bakeJaw(dentition: Dentition, upper: boolean): Promise<Uint8Array> {
  const high = HIGH[upper ? 'upper' : 'lower'];
  const H = high * FINE;
  const [bigW, bigH] = [W * OVER, H * OVER];
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    stencil: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(bigW, bigH, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const lights = createLights(scene, renderer, LIGHT);
  const coats = createCoats();
  const eye = new THREE.PerspectiveCamera(LENS, 1, 20, 1600);
  const scale = jawScale(dentition);
  const way = archWay(upper, scale);
  const usual = seatTeeth(
    archOf(
      {
        dentition,
        milkTeeth: dentition === 'mixed' ? [53, 54, 55, 63, 64, 65, 73, 74, 75, 83, 84, 85] : [],
      },
      upper,
    ),
    way,
  );
  const project = (p: THREE.Vector3): readonly [number, number] => {
    const v = p.applyMatrix4(jaw.group.matrixWorld).project(eye);
    // The camera already looks at the jaw's own part of the sheet.
    return [((v.x + 1) / 2) * WIDE, ((1 - v.y) / 2) * high];
  };

  const build = (seats: readonly Seat[]): Jaw => {
    for (const s of seats) crownOf(s.n);
    const made = raiseSeats(seats, { upper, scale, way, soft: coats.soft });
    scene.add(made.group);
    const tall = lay([made], SHEET, scale);
    face(eye, SHEET, tall);
    eye.setViewOffset(SHEET.w, SHEET.h, 0, FROM[upper ? 'upper' : 'lower'], WIDE, high);
    lights.reach(Math.max((tall * SHEET.w) / SHEET.h, tall));
    return made;
  };
  let laid = '';
  const shoot = (marks: MouthMarks): Shot => {
    // Paint alone leaves the gum as it is.
    const form = JSON.stringify(Object.entries(marks).map(([n, m]) => [n, m.gone, m.implant]));
    if (form !== laid) {
      const steps = layGum(jaw, marks, coats, true);
      while (steps.next().done !== true);
      laid = form;
    }
    paintTeeth(jaw, marks);
    renderer.setRenderTarget(null);
    renderer.render(scene, eye);
    return { px: read() };
  };
  const read = (): Pixels => {
    const gl = renderer.getContext();
    const px = new Uint8Array(bigW * bigH * 4);
    gl.readPixels(0, 0, bigW, bigH, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px;
  };
  /** Whose tooth is seen at each point: 1 for the first seat; 0: no tooth. */
  const owners = (): Uint8Array => {
    const target = new THREE.WebGLRenderTarget(bigW, bigH, { samples: 0 });
    const kept = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    const flat = (red: number) =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(red / 255, 0, 0),
        toneMapped: false,
        side: THREE.DoubleSide,
      });
    const nobody = flat(0);
    const ids = [...jaw.places.keys()];
    jaw.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = o as THREE.Mesh;
      kept.set(mesh, mesh.material);
      const i = [...jaw.places.values()].findIndex((p) => p.crown === mesh);
      mesh.material = i < 0 ? nobody : flat(i + 1);
    });
    const sky = scene.background;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, eye);
    const px = new Uint8Array(bigW * bigH * 4);
    renderer.readRenderTargetPixels(target, 0, 0, bigW, bigH, px);
    renderer.setRenderTarget(null);
    scene.background = sky;
    for (const [mesh, material] of kept) mesh.material = material;
    target.dispose();
    const own = new Uint8Array(bigW * bigH);
    for (let i = 0; i < own.length; i++) own[i] = Math.min(px[i * 4] ?? 0, ids.length);
    return own;
  };

  /** Averages the finer points, turns the picture upright and cuts it to what is on it. */
  const cut = async (
    shot: Shot,
    keep: ((i: number) => boolean) | null,
    within?: readonly [number, number, number, number],
    soft?: (x: number, y: number) => number,
  ): Promise<Cut | null> => {
    const [x0, y0, x1, y1] = within ?? [0, 0, W, H];
    const sum = new Float32Array((x1 - x0) * (y1 - y0) * 4);
    let [l, t, r, b] = [x1, y1, x0, y0];
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const at = ((y - y0) * (x1 - x0) + (x - x0)) * 4;
        for (let k = 0; k < OVER * OVER; k++) {
          const i = (bigH - 1 - (y * OVER + Math.floor(k / OVER))) * bigW + x * OVER + (k % OVER);
          if (keep && !keep(i)) continue;
          for (let c = 0; c < 4; c++) {
            sum[at + c] = (sum[at + c] ?? 0) + (shot.px[i * 4 + c] ?? 0) / (OVER * OVER);
          }
        }
        if (soft) {
          const by = soft((x + 0.5) / FINE, (y + 0.5) / FINE);
          for (let c = 0; c < 4; c++) sum[at + c] = (sum[at + c] ?? 0) * by;
        }
        if ((sum[at + 3] ?? 0) < (soft ? 1 : 8)) continue;
        [l, t, r, b] = [Math.min(l, x), Math.min(t, y), Math.max(r, x + 1), Math.max(b, y + 1)];
      }
    }
    if (r - l < 2 || b - t < 2) return null;
    const canvas = new OffscreenCanvas(r - l, b - t);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    const image = ctx.createImageData(r - l, b - t);
    for (let y = t; y < b; y++) {
      for (let x = l; x < r; x++) {
        const at = ((y - y0) * (x1 - x0) + (x - x0)) * 4;
        const to = ((y - t) * (r - l) + (x - l)) * 4;
        const a = sum[at + 3] ?? 0;
        for (let c = 0; c < 3; c++)
          image.data[to + c] = a === 0 ? 0 : Math.min(255, ((sum[at + c] ?? 0) * 255) / a);
        image.data[to + 3] = a;
      }
    }
    ctx.putImageData(image, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/webp', quality: QUALITY });
    return {
      at: [l / FINE, t / FINE, (r - l) / FINE, (b - t) / FINE],
      bytes: new Uint8Array(await blob.arrayBuffer()),
    };
  };
  const differs = (a: Pixels, b: Pixels, i: number) => {
    for (let c = 0; c < 4; c++)
      if (Math.abs((a[i * 4 + c] ?? 0) - (b[i * 4 + c] ?? 0)) > 5) return true;
    return false;
  };

  const all = (seats: readonly Seat[], m: (i: number) => Partial<Marks>): MouthMarks =>
    Object.fromEntries(seats.map((s, i) => [s.n, { ...NO_MARKS, ...m(i) }]));
  /** The outline of a place: between its neighbours, and round where it has none. */
  const cellOf = (seats: readonly Seat[], i: number): (readonly [number, number])[] => {
    const seat = seats[i];
    if (!seat) return [];
    const rim = 48;
    const lines = [-1, 1].flatMap((dir) => {
      if (!seats[i + dir]) return [];
      const { p, t } = way(seat.s + dir * seat.half);
      return [{ p, t: t.clone().multiplyScalar(way(seat.s).t.dot(t) < 0 ? -dir : dir) }];
    });
    const middle = way(seat.s).p;
    return Array.from({ length: rim }, (_, k) => {
      const a = (k / rim) * 2 * Math.PI;
      const ray = V(Math.cos(a), 0, Math.sin(a));
      let far = REACH;
      for (const { p, t } of lines) {
        const towards = ray.dot(t);
        const room = p.clone().sub(middle).dot(t);
        if (towards * Math.sign(room) > 1e-6) far = Math.min(far, room / towards);
      }
      return project(middle.clone().addScaledVector(ray, far).setY(seat.at.y));
    });
  };
  /** How much of a point of the sheet belongs to a place, 0 to 1: all inside its cell, less beyond. */
  const softOf = (seats: readonly Seat[], i: number) => {
    const seat = seats[i];
    if (!seat) return () => 0;
    const flat = (p: THREE.Vector3) => project(p.clone().setY(seat.at.y));
    const { p: middle, t: along, n: outwards } = way(seat.s);
    const [mx, my] = flat(middle);
    const [ex, ey] = flat(middle.clone().addScaledVector(along, REACH));
    const far = Math.hypot(ex - mx, ey - my);
    // Between two crowns the change is short, past them the gum takes its time.
    const reach = (side: THREE.Vector3, by: number): readonly [number, number, number] => {
      const [x, y] = flat(middle.clone().addScaledVector(side, by));
      const long = Math.hypot(x - mx, y - my);
      return [(x - mx) / long, (y - my) / long, long];
    };
    const sides = [reach(outwards, seat.deepB), reach(outwards.clone().negate(), seat.deepL)];
    const lines = [-1, 1].flatMap((dir) => {
      if (!seats[i + dir]) return [];
      const { p, n } = way(seat.s + dir * seat.half);
      const [ax, ay] = flat(p);
      const [bx, by] = flat(p.clone().add(n));
      const long = Math.hypot(bx - ax, by - ay);
      const [nx, ny] = [(by - ay) / long, (ax - bx) / long];
      const sign = Math.sign((mx - ax) * nx + (my - ay) * ny);
      return [(x: number, y: number) => -sign * ((x - ax) * nx + (y - ay) * ny)];
    });
    return (x: number, y: number) => {
      const past = Math.max(
        ...sides.map(([nx, ny, long]) => ((x - mx) * nx + (y - my) * ny) / long),
      );
      const wide = SOFT.crown + (SOFT.gum - SOFT.crown) * smooth(0.85, 1.3, past);
      return lines.reduce(
        (least, beyond) => Math.min(least, 1 - smooth(0, wide, beyond(x, y))),
        1 - smooth(far, far + SOFT.out, Math.hypot(x - mx, y - my)),
      );
    };
  };
  /** A box with room for what leans or fades over its edge. */
  const wider = ([l, t, r, b]: readonly [number, number, number, number]) =>
    [Math.max(0, l - 44), Math.max(0, t - 44), Math.min(W, r + 44), Math.min(H, b + 44)] as const;
  const boxOf = (cell: readonly (readonly [number, number])[]) => {
    const [xs, ys] = [cell.map((p) => p[0]), cell.map((p) => p[1])];
    return [
      Math.max(0, Math.floor(Math.min(...xs) * FINE) - 1),
      Math.max(0, Math.floor(Math.min(...ys) * FINE) - 1),
      Math.min(W, Math.ceil(Math.max(...xs) * FINE) + 1),
      Math.min(H, Math.ceil(Math.max(...ys) * FINE) + 1),
    ] as const;
  };

  /** What is painted on the teeth of the jaw that stands, and where they are. */
  const teethOf = async (seats: readonly Seat[], sound: Shot) => {
    const own = owners();
    const teeth = new Map<number, StillTooth>();
    const paints: [string, Partial<Marks>][] = [
      ...SURFACES.flatMap((s): [string, Partial<Marks>][] => [
        [`fill${s}`, { fill: [s] }],
        [`decay${s}`, { caries: [s] }],
      ]),
      ['crown', { crown: true }],
      ['out', { out: true }],
    ];
    const parts = new Map<number, Record<string, Cut>>(seats.map((s) => [s.n, {}]));
    for (const [name, m] of paints) {
      const shot = shoot(all(seats, () => m));
      for (const [i, seat] of seats.entries()) {
        const made = await cut(
          shot,
          (k) => own[k] === i + 1 && differs(shot.px, sound.px, k),
          // A crown may lean over the edge of its cell.
          wider(boxOf(cellOf(seats, i))),
        );
        const tooth = parts.get(seat.n);
        if (made && tooth) tooth[name] = made;
      }
    }
    for (const [i, seat] of seats.entries()) {
      const spot = (s: (typeof SURFACES)[number], tall: number) => {
        const [x, y] = dotAt(seat, s);
        const size = seat.basis.getMaxScaleOnAxis();
        return project(V(x / size, y / size, tall / size).applyMatrix4(seat.basis));
      };
      teeth.set(seat.n, {
        middle: spot('O', seat.height),
        gap: spot('O', seat.height * 0.4),
        sides: {
          M: spot('M', seat.height * 0.6),
          D: spot('D', seat.height * 0.6),
          B: spot('B', seat.height * 0.6),
          L: spot('L', seat.height * 0.6),
        },
        edge: edgeOf(own, i + 1),
        cell: cellOf(seats, i),
        parts: parts.get(seat.n) ?? {},
      });
    }
    return teeth;
  };
  const edgeOf = (own: Uint8Array, id: number): (readonly [number, number])[] => {
    const seen: [number, number][] = [];
    for (let y = 0; y < bigH; y += 2)
      for (let x = 0; x < bigW; x += 2)
        if (own[(bigH - 1 - y) * bigW + x] === id) seen.push([x / FULL, y / FULL]);
    return hull(seen);
  };

  let jaw = build(usual);
  const sound = shoot(all(usual, () => ({})));
  const base = await cut(sound, null);
  if (!base) throw new Error('nothing was drawn');
  const teeth = await teethOf(usual, sound);
  const put = (n: number, name: string, made: Cut | null) => {
    const tooth = teeth.get(n);
    if (made && tooth) (tooth.parts as Record<string, Cut>)[name] = made;
  };
  /** A place with all that is in it, as far as its `place` part reaches. */
  const place = (shot: Shot, i: number) => {
    const [x, y, w, h] = teeth.get(usual[i]?.n ?? 0)?.parts['place']?.at ?? [0, 0, 0, 0];
    const box = [x, y, x + w, y + h].map((v) => Math.round(v * FINE));
    return cut(shot, null, box as [number, number, number, number]);
  };
  const solid: Shot = { px: new Uint8Array(bigW * bigH * 4).fill(255) };
  for (const [i, seat] of usual.entries())
    put(seat.n, 'place', await cut(solid, null, wider(boxOf(cellOf(usual, i))), softOf(usual, i)));

  // A gum closes over a gap by what stands beside it, and so between two teeth.
  const patterns: ((i: number) => boolean)[] = [
    () => true,
    (i) => i % 2 === 0,
    (i) => i % 2 === 1,
    (i) => i % 3 !== 0,
    (i) => i % 3 !== 1,
    (i) => i % 3 !== 2,
  ];
  const besideOf = (is: (i: number) => boolean, i: number) =>
    [i - 1, i + 1].map((k) => (usual[k] && is(k) ? '1' : '0')).join('');
  for (const isGone of patterns) {
    const shot = shoot(all(usual, (i) => (isGone(i) ? { gone: 'missing' } : {})));
    for (const [i, seat] of usual.entries()) {
      const name = `gone${besideOf(isGone, i)}`;
      if (isGone(i) && !teeth.get(seat.n)?.parts[name]) put(seat.n, name, await place(shot, i));
    }
  }
  const bare = shoot(all(usual, () => ({ gone: 'missing' })));
  const posts = shoot(all(usual, () => ({ implant: true })));
  for (const [i, seat] of usual.entries()) {
    const within = softOf(usual, i);
    const made = await cut(
      posts,
      (k) => differs(posts.px, bare.px, k),
      boxOf(cellOf(usual, i)),
      (x, y) => (within(x, y) > 0.99 ? 1 : 0),
    );
    put(seat.n, 'implant', made);
  }

  // The other tooth of each place, a milk tooth or the one that follows it.
  if (dentition !== 'primary') {
    const others = usual.map((seat) => {
      const other = isMilk(seat.n) ? seat.n - 40 : sharesPlace(seat.n);
      return other === null ? null : seatInstead(other, seat, way);
    });
    for (const [round, isOther] of patterns.entries()) {
      const seats = usual.map((seat, i) => (isOther(i) ? others[i] : null) ?? seat);
      jaw.group.removeFromParent();
      laid = '';
      jaw = build(seats);
      const shot = shoot(all(seats, () => ({})));
      const made = round === 0 ? await teethOf(seats, shot) : null;
      for (const [i, seat] of seats.entries()) {
        const was = usual[i];
        const cell = was && teeth.get(was.n)?.cell;
        if (!cell || seat.n === was.n) continue;
        const tooth = made?.get(seat.n);
        if (tooth) teeth.set(seat.n, { ...tooth, cell, instead: was.n });
        const name = `instead${besideOf((k) => isOther(k) && others[k] !== null, i)}`;
        if (!teeth.get(seat.n)?.parts[name]) put(seat.n, name, await place(shot, i));
      }
    }
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return packed({ high, base, teeth });
}

/** The line around points, with no more corners than are seen. */
function hull(points: readonly (readonly [number, number])[]): (readonly [number, number])[] {
  const sorted = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: readonly (readonly [number, number])[]) => {
    const line: (readonly [number, number])[] = [];
    for (const p of list) {
      for (;;) {
        const [a, b] = [line.at(-2), line.at(-1)];
        if (!a || !b) break;
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        line.pop();
      }
      line.push(p);
    }
    return line.slice(0, -1);
  };
  const around = [...half(sorted), ...half(sorted.toReversed())];
  const middle = around.reduce<readonly [number, number]>(
    (m, p) => [m[0] + p[0] / around.length, m[1] + p[1] / around.length] as const,
    [0, 0],
  );
  // One corner for every fifteen degrees.
  const corners = new Map<number, readonly [number, number]>();
  for (const p of around)
    corners.set(Math.round((Math.atan2(p[1] - middle[1], p[0] - middle[0]) * 12) / Math.PI), p);
  return [...corners].toSorted((a, b) => a[0] - b[0]).map(([, p]) => p);
}
