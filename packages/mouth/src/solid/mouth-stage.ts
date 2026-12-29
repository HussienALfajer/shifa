// The solid mouth on its sheet. This file and what it needs is the only part of the package that
// loads three.js: `mouth-solid.tsx` asks for it when a solid mouth is shown.
import type { Surface, Teeth } from '@shifa/dental-chart';
import * as THREE from 'three';
import type { MouthMarks } from '../marks.ts';
import { jawScale } from './arch.ts';
import { createCoats } from './coats.ts';
import {
  endJaw,
  type Jaw,
  layGum,
  listOf,
  type Place,
  paintTeeth,
  raiseTeeth,
  type Steps,
  sameForms,
} from './jaw.ts';
import { face, LENS, lay, type Sheet } from './lay.ts';
import { copyTo, createLens, turnTo } from './lens.ts';
import { createLights } from './lights.ts';
import { type Spots, spotsOf } from './places.ts';
import { toothAt } from './press.ts';
import { ringAround, ringLine } from './ring.ts';

export interface Look {
  readonly chosen: readonly number[];
  readonly picked: readonly Surface[];
  /** Where the last chosen tooth is drawn large. */
  readonly lens: HTMLCanvasElement | null;
}
/** What opening it cost this device, in milliseconds. */
export interface Cost {
  /** The page was kept busy, all parts together. */
  readonly busy: number;
  /** One more picture, as a press asks for. */
  readonly frame: number;
}
export interface StageEvents {
  readonly press: (n: number, surface: Surface | null) => void;
  /** The numbers and dots have new places. */
  readonly placed: (spots: Spots) => void;
  /** The first picture is on the sheet. */
  readonly ready: (cost: Cost) => void;
  /** The graphics card took the picture away. */
  readonly lost: () => void;
}
export type Stage = ReturnType<typeof createStage>;

/** As long as the page may be kept from answering while a mouth is built. */
const SLICE_MS = 12;
const breathe = () =>
  new Promise<void>((go) => {
    setTimeout(go, 0);
  });

export function createStage(host: HTMLElement, on: StageEvents) {
  const born = performance.now();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // A press changes colours, not shapes: the shadow is drawn again only when something moved.
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  const scene = new THREE.Scene();
  const eye = new THREE.PerspectiveCamera(LENS, 1, 20, 1600);
  const lights = createLights(scene, renderer);
  const coats = createCoats();
  const line = ringLine();
  const lens = createLens(window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  let jaws: readonly Jaw[] = [];
  let teeth: Teeth | undefined;
  let marks: MouthMarks = {};
  /** What the gum of each jaw was laid for. */
  const laid = new WeakMap<Jaw, MouthMarks>();
  let look: Look = { chosen: [], picked: [], lens: null };
  let sheet: Sheet = { w: 0, h: 0 };
  let rings: (() => void)[] = [];
  let queued = 0;
  let ready = false;
  let ended = false;
  let busy = performance.now() - born;
  /** The building under way; a newer one, or the end, puts it aside. */
  let building = 0;

  const find = (n: number): readonly [Jaw, Place] | null => {
    for (const jaw of jaws) {
      const place = jaw.places.get(n);
      if (place) return [jaw, place];
    }
    return null;
  };

  /** The enlarged tooth; true while it is still turning. */
  const enlarge = (): boolean => {
    const n = look.chosen.at(-1);
    const found = n === undefined ? null : find(n);
    if (!found || n === undefined || !look.lens?.isConnected) return false;
    const turning = lens.aim(...found, turnTo(n, look.picked.at(-1)));
    const around = scene.getObjectsByProperty('name', 'ring');
    for (const r of around) r.visible = false;
    copyTo(look.lens, renderer, () => {
      renderer.render(scene, lens.eye);
    });
    for (const r of around) r.visible = true;
    return turning;
  };
  const frame = () => {
    queued = 0;
    if (!ready || sheet.w < 3) return;
    const turning = enlarge();
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, sheet.w, sheet.h);
    renderer.clear();
    renderer.render(scene, eye);
    if (turning) draw();
  };
  const draw = () => {
    queued ||= requestAnimationFrame(frame);
  };

  /** Everything that follows from the size of the sheet or from what stands in the mouth. */
  const settle = () => {
    if (jaws.length === 0 || sheet.w < 3) return;
    const high = lay(jaws, sheet, teeth ? jawScale(teeth.dentition) : 1);
    face(eye, sheet, high);
    lights.reach(Math.max((high * sheet.w) / sheet.h, high));
    renderer.shadowMap.needsUpdate = true;
    on.placed(spotsOf(jaws, eye, sheet));
    draw();
  };
  const dress = () => {
    for (const off of rings) off();
    rings = [];
    for (const jaw of jaws) {
      for (const [n, place] of jaw.places) {
        const chosen = look.chosen.includes(n);
        place.coat.pick(chosen ? look.picked : []);
        if (chosen && place.crown.visible) rings.push(ringAround(place, line));
      }
    }
    draw();
  };

  const fits = (jaw: Jaw) => sameForms(laid.get(jaw) ?? {}, marks, listOf(jaw));
  /** Lays the gum again where it does not fit any more. */
  const mend = () => {
    for (const jaw of jaws) {
      if (fits(jaw)) continue;
      // In one go: half a mouth is never drawn.
      const steps = layGum(jaw, marks, coats);
      while (steps.next().done !== true);
      laid.set(jaw, marks);
    }
  };

  /** Runs what takes long in slices; false when something newer took its place. */
  async function run<T>(steps: Steps<T>, turn: number): Promise<{ made: T } | null> {
    for (;;) {
      const start = performance.now();
      let step = steps.next();
      while (step.done !== true && performance.now() - start < SLICE_MS) step = steps.next();
      busy += performance.now() - start;
      if (step.done === true) return { made: step.value };
      await breathe();
      if (turn !== building) return null;
    }
  }
  /** Once more, and waited for: a graphics card answers late unless it is asked for a point. */
  const cost = (): number => {
    const start = performance.now();
    frame();
    const gl = renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return performance.now() - start;
  };
  async function open(next: Teeth) {
    const turn = ++building;
    const made: Jaw[] = [];
    for (const upper of [true, false]) {
      const jaw = await run(raiseTeeth(next, upper, coats), turn);
      if (!jaw) return;
      made.push(jaw.made);
      laid.set(jaw.made, marks);
      if (!(await run(layGum(jaw.made, marks, coats), turn))) return;
    }
    for (const jaw of made) paintTeeth(jaw, marks);
    const group = new THREE.Group();
    group.add(...made.map((j) => j.group));
    lay(made, sheet.w > 0 ? sheet : { w: 1, h: 1 }, 1);
    // The colours are prepared while the page still answers.
    await renderer.compileAsync(group, eye, scene);
    if (turn !== building) {
      for (const jaw of made) endJaw(jaw);
      return;
    }
    for (const jaw of jaws) endJaw(jaw);
    jaws = made;
    scene.add(...made.map((j) => j.group));
    for (const jaw of made) paintTeeth(jaw, marks);
    // Records may have come while it was built.
    mend();
    const first = !ready;
    ready = true;
    dress();
    settle();
    if (!first) return;
    const start = performance.now();
    frame();
    cost();
    busy += performance.now() - start;
    on.ready({ busy, frame: Math.min(cost(), cost()) });
  }
  /** After the paint is on the sheet: the gum closes over a tooth that went. */
  async function close() {
    await new Promise(requestAnimationFrame);
    await breathe();
    if (ended) return;
    mend();
    settle();
  }

  const press = (e: MouseEvent) => {
    const at = toothAt(jaws, eye, canvas, e);
    if (at) on.press(at.n, at.surface);
  };
  const over = (e: PointerEvent) => {
    if (e.pointerType === 'mouse')
      canvas.style.cursor = toothAt(jaws, eye, canvas, e) ? 'pointer' : 'default';
  };
  const lost = (e: Event) => {
    e.preventDefault();
    if (!ended) on.lost();
  };
  canvas.addEventListener('click', press);
  canvas.addEventListener('pointermove', over);
  canvas.addEventListener('webglcontextlost', lost);
  const pressLens = (e: MouseEvent) => {
    const n = look.chosen.at(-1);
    const found = n === undefined ? null : find(n);
    if (!found || !look.lens) return;
    const at = toothAt(jaws, lens.eye, look.lens, e);
    if (at?.surface && at.n === n) on.press(at.n, at.surface);
  };
  const size = new ResizeObserver(() => {
    sheet = { w: host.clientWidth, h: host.clientHeight };
    if (sheet.w < 3) return;
    renderer.setSize(sheet.w, sheet.h, false);
    settle();
    // At once, or the sheet is empty until the next picture.
    cancelAnimationFrame(queued);
    frame();
  });
  size.observe(host);

  return {
    show(next: { teeth: Teeth; marks: MouthMarks }, then: Look) {
      if (then.lens !== look.lens) {
        look.lens?.removeEventListener('click', pressLens);
        then.lens?.addEventListener('click', pressLens);
      }
      look = then;
      marks = next.marks;
      if (JSON.stringify(teeth) !== JSON.stringify(next.teeth)) {
        teeth = next.teeth;
        open(next.teeth).catch(() => {
          if (!ended) on.lost();
        });
        return;
      }
      if (!ready) return;
      for (const jaw of jaws) paintTeeth(jaw, marks);
      dress();
      if (!jaws.every(fits)) void close();
    },
    end() {
      ended = true;
      building++;
      size.disconnect();
      cancelAnimationFrame(queued);
      look.lens?.removeEventListener('click', pressLens);
      for (const off of rings) off();
      for (const jaw of jaws) endJaw(jaw);
      for (const coat of Object.values(coats)) coat.dispose();
      line.dispose();
      lights.end();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
