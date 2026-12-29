// The dark room: the mouth as closed jaws, turned to what is explained, now and after the treatment.
import type { Teeth, Told } from '@shifa/dental-chart';
import * as THREE from 'three';
import type { MouthMarks } from '../../marks.ts';
import { NO_MARKS } from '../../marks.ts';
import type { ToldLook } from '../../told/look.ts';
import { LENS, type Sheet } from '../lay.ts';
import { createLights } from '../lights.ts';
import { TOLD_LIGHT } from '../looks.ts';
import { toothAt } from '../press.ts';
import { inSlices } from '../slices.ts';
import { createToldCoats } from './coats.ts';
import { listenToHands } from './hands.ts';
import { endMouth, raiseMouth, reveal, type ToldMouth } from './mouth.ts';
import { createNumbers } from './numbers.ts';
import { clearBehind, openTooth, sink, type Undo } from './open.ts';
import { follow, type Pose, shorter, stand, storyPose, wholePose } from './pose.ts';

export interface ToldContent {
  readonly teeth: Teeth;
  readonly now: MouthMarks;
  readonly after: MouthMarks;
}
export interface ToldView {
  readonly story: Told | null;
  readonly look: ToldLook;
}
export interface ToldEvents {
  readonly press: (n: number) => void;
  /** The mouth was turned by hand. */
  readonly turned: () => void;
  readonly zoom: (by: number) => void;
  /** Once round, and back where it began. */
  readonly spun: () => void;
  readonly ready: () => void;
  readonly lost: () => void;
}
export type ToldStage = ReturnType<typeof createToldStage>;

/** One turn of the mouth by itself, in milliseconds. */
const ROUND = 12_000;
/** How grey the teeth are that are not spoken of. */
const ASIDE = 0.55;

export function createToldStage(
  host: HTMLElement,
  layer: HTMLElement,
  { teeth, now: marks, after }: ToldContent,
  first: ToldView,
  on: ToldEvents,
) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  const scene = new THREE.Scene();
  const eye = new THREE.PerspectiveCamera(LENS, 1, 20, 1600);
  const rig = new THREE.Group();
  scene.add(rig);
  const lights = createLights(scene, renderer, TOLD_LIGHT);
  const coats = createToldCoats();
  const numbers = createNumbers(layer);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let now: ToldMouth | null = null;
  /** The mouth after the treatment, built once the first one is seen. */
  let later: ToldMouth | null = null;
  let view = first;
  let sheet: Sheet = { w: 0, h: 0 };
  let worn: Undo[] = [];
  let pose: Pose | null = null;
  let goal: Pose | null = null;
  let queued = 0;
  let last = 0;
  /** Degrees gone round so far. */
  let round = 0;
  let ended = false;

  const compared = () => view.look.time !== 'now' && (view.story?.after ?? null) !== null;
  const beside = () => compared() && view.look.time === 'both';
  const bare = () => (view.story ? view.look.open : view.look.clear);
  const draw = () => {
    queued ||= requestAnimationFrame(frame);
  };

  /** Everything on the mouths that follows from the story and not from the turn. */
  const dress = () => {
    for (const undo of worn) undo();
    worn = [];
    renderer.shadowMap.needsUpdate = true;
    const { story, look } = view;
    const n = story?.tooth ?? null;
    coats.showRoots(bare());
    for (const m of [now, later]) {
      if (!m) continue;
      for (const [other, { coat }] of m.places) coat.dim(n !== null && other !== n ? ASIDE : 0);
      reveal(m, bare(), coats);
      if (story?.buried) {
        const undo = sink(m, story.tooth);
        if (undo) worn.push(undo);
      }
      // Of a tooth in the bone it is the place that is shown, not its inside.
      if (!story || n === null || !look.open || story.buried) continue;
      const kept = (m.marks[n]?.crown ?? false) && !(marks[n] ?? NO_MARKS).crown;
      const undo = openTooth(m, n, kept, coats);
      if (undo) worn.push(undo);
      if (story.implant && n % 10 >= 4) worn.push(clearBehind(m, n));
    }
    layer.hidden = story !== null;
    draw();
  };
  const aim = () => {
    if (!now || sheet.w < 3) return;
    const { story, look } = view;
    const half = beside() ? { ...sheet, w: sheet.w / 2 } : sheet;
    goal = story
      ? storyPose(half, now, story, look.open)
      : wholePose(sheet, now.size, look.turn, look.clear);
    goal.fit /= look.zoom;
    pose ??= { ...goal };
    shorter(goal, pose);
    draw();
  };

  const show = (m: ToldMouth, at: Pose, x0: number, x1: number) => {
    for (const k of [now, later]) if (k) k.group.visible = k === m;
    stand(m, rig, at, view.story?.tooth ?? null, bare());
    renderer.setViewport(x0, 0, x1 - x0, sheet.h);
    renderer.setScissor(x0, 0, x1 - x0, sheet.h);
    renderer.render(scene, eye);
  };
  /** Turns by itself for so long; true while it does. */
  const spin = (ms: number, to: Pose, at: Pose): boolean => {
    if (!view.look.spin || round >= 360) return false;
    const by = Math.min(360 - round, (ms / ROUND) * 360);
    round += by;
    to.yaw += by;
    at.yaw += by;
    if (round >= 360) on.spun();
    return true;
  };
  function frame(time: number) {
    queued = 0;
    if (!now || !pose || !goal || sheet.w < 3) return;
    const { w, h } = sheet;
    const passed = last > 0 ? Math.min(400, time - last) : 16;
    const spinning = spin(passed, goal, pose);
    const moving = follow(pose, goal, passed, calm) || spinning;
    if (moving) renderer.shadowMap.needsUpdate = true;
    const far = pose.fit / 2 / Math.tan(THREE.MathUtils.degToRad(LENS / 2));
    eye.aspect = (beside() ? w / 2 : w) / h;
    eye.position.set(0, 0, far);
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    lights.reach(Math.max((pose.fit * w) / h, pose.fit));
    coats.boneTo(view.story ? far + 9 : 1e6);
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    // Read from the right: what is now, then what will be.
    const split = beside() ? Math.round(w / 2) : 0;
    if (later && compared()) show(later, pose, 0, split || w);
    if (!later || !compared() || split) show(now, pose, split, w);
    if (!view.story) numbers.place(now, eye, sheet, view.look.clear);
    last = moving ? time : 0;
    if (moving) draw();
  }

  async function open() {
    const made = await inSlices(raiseMouth(teeth, marks, coats), () => !ended);
    if (!made) return;
    rig.add(made.made.group);
    await renderer.compileAsync(scene, eye);
    // It ended meanwhile, and nobody else knows of this mouth yet.
    if (ended) {
      endMouth(made.made);
      return;
    }
    now = made.made;
    numbers.write(now);
    dress();
    aim();
    frame(performance.now());
    on.ready();
    // The other mouth is built while the first one is looked at.
    const next = await inSlices(raiseMouth(teeth, after, coats), () => !ended);
    if (!next) return;
    later = next.made;
    later.group.visible = false;
    rig.add(later.group);
    dress();
  }

  const endHands = listenToHands(canvas, {
    from: () => goal ?? { yaw: 0, pitch: 0 },
    started: on.turned,
    turn: (yaw, pitch) => {
      if (!goal || !pose) return;
      const [low, high] = view.story ? [-80, 80] : [-75, 24];
      goal.yaw = yaw;
      goal.pitch = THREE.MathUtils.clamp(pitch, low, high);
      Object.assign(pose, { yaw: goal.yaw, pitch: goal.pitch });
      renderer.shadowMap.needsUpdate = true;
      draw();
    },
    press: (e) => {
      if (!now || beside()) return;
      const found = toothAt(
        now.jaws.filter((j) => j.group.visible),
        eye,
        canvas,
        e,
      );
      if (found) on.press(found.n);
    },
    zoom: on.zoom,
  });
  const lost = (e: Event) => {
    e.preventDefault();
    if (!ended) on.lost();
  };
  canvas.addEventListener('webglcontextlost', lost);
  const size = new ResizeObserver(() => {
    sheet = { w: host.clientWidth, h: host.clientHeight };
    if (sheet.w < 3) return;
    renderer.setSize(sheet.w, sheet.h, false);
    const turned = goal && { yaw: goal.yaw, pitch: goal.pitch };
    aim();
    if (goal && turned) Object.assign(goal, turned);
    // At once, or the sheet is empty until the next picture.
    cancelAnimationFrame(queued);
    frame(performance.now());
  });
  size.observe(host);
  open().catch(() => {
    if (!ended) on.lost();
  });

  return {
    look(next: ToldView) {
      const old = view;
      if (next.look.spin && !old.look.spin) round = 0;
      view = next;
      const turned = goal && { yaw: goal.yaw, pitch: goal.pitch };
      aim();
      // What was turned by hand stays so until something else is asked for.
      const same =
        next.look.turn === old.look.turn &&
        next.story?.tooth === old.story?.tooth &&
        next.look.open === old.look.open;
      if (same && goal && turned) Object.assign(goal, turned);
      dress();
    },
    end() {
      ended = true;
      size.disconnect();
      cancelAnimationFrame(queued);
      endHands();
      for (const undo of worn) undo();
      if (now) endMouth(now);
      if (later) endMouth(later);
      coats.end();
      lights.end();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      layer.replaceChildren();
    },
  };
}
