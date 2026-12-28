// One mouth, two ways to look: open like a book to record on, and closed as jaws to explain with.
import * as THREE from 'three';
import type { Surface } from '../art/tooth.ts';
import { formOf, type MouthMarks } from '../mouth/records.ts';
import type { Story } from '../mouth/stories.ts';
import type { Exam, SiteKey } from '../perio/model.ts';
import { clearBehind, openTooth, outline, type Undo } from './dress.ts';
import { createHands, toothAt } from './hands.ts';
import { createLabels } from './labels.ts';
import { copyTo, createLens, type Face } from './lens.ts';
import { createLights } from './lights.ts';
import { createMood } from './looks.ts';
import { createMouth, type Mouth, pocketReach } from './mouth.ts';
import {
  follow,
  LENS,
  type Pose,
  recordPose,
  type Sheet,
  START,
  stand,
  storyPose,
  type Turn,
  wholePose,
} from './pose.ts';
import { createProbe, type Probe } from './probe.ts';

/** What is recorded, and the same mouth once treated. */
export interface Content {
  rec: MouthMarks;
  after: MouthMarks;
  exam: Exam;
  /** The exam it is compared with. */
  old: Exam;
  worse: ReadonlySet<string>;
  skipped: readonly number[];
}
export interface View {
  mode: 'record' | 'explain';
  gums: boolean;
  chosen: number | undefined;
  /** Its surfaces chosen for the next record. */
  picked: readonly Surface[];
  /** Teeth chosen beside it, for a bridge. */
  also: readonly number[];
  site: SiteKey | undefined;
  story: Story | undefined;
  /** The gum is clear; the tooth of the story too. */
  clear: boolean;
  open: boolean;
  /** Now, both side by side, or after the treatment. */
  time: 'now' | 'both' | 'after';
  lens: HTMLCanvasElement | null;
  face: Face;
  foot: number;
  turn: Turn;
  /** How many times nearer than the whole picture. */
  zoom: number;
  /** The jaw goes once round by itself. */
  spin: boolean;
}
export interface Hands {
  press: (n: number, surface?: Surface) => void;
  /** A press on the enlarged tooth. */
  near: (surface: Surface) => void;
  hover: (at: { n: number; surface: Surface | undefined } | undefined) => void;
  /** The jaw was turned by hand. */
  turned: () => void;
  zoom: (by: number) => void;
  /** Once round, and back where it began. */
  spun: () => void;
}
export type Stage = ReturnType<typeof createStage>;
const FLAT = 0.04;
/** Numbers come one after another: the gum is built again when they stop. */
const REST = 450;
/** One turn of the jaw by itself, in milliseconds. */
const ROUND = 12_000;

export function createStage(host: HTMLElement, layer: HTMLElement, first: View, on: Hands) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // A tap changes colours, not shapes: the shadow is drawn again only when something moved.
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(LENS, 1, 20, 1600);
  const rig = new THREE.Group();
  scene.add(rig);
  const mood = createMood();
  const lights = createLights(scene, renderer, mood);
  const labels = createLabels(layer, (n) => {
    on.press(n);
  });
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lens = createLens(calm);

  let content: Content | undefined;
  let now: Mouth | undefined;
  /** The treated mouth, or the gum of the last exam: built when it is first asked for. */
  let later: Mouth | undefined;
  let laterIsPast = false;
  let view = first;
  let sheet: Sheet = { w: 1, h: 1, foot: first.foot };
  let worn: Undo[] = [];
  let probe: Probe | undefined;
  const pose: Pose = { ...START };
  let goal: Pose = { ...START };
  let queued = 0;
  let last = 0;
  /** Degrees gone round so far. */
  let round = 0;
  let rest: ReturnType<typeof setTimeout> | undefined;

  const explaining = () => view.mode === 'explain';
  const past = () => view.story?.was !== undefined;
  const compared = () =>
    explaining() && view.time !== 'now' && (view.story?.after !== undefined || past());
  const sideBySide = () => compared() && view.time === 'both';
  const narrow = () => sheet.w <= 640;
  const draw = () => {
    queued ||= requestAnimationFrame(frame);
  };

  const dress = () => {
    for (const undo of worn) undo();
    worn = [];
    probe = undefined;
    if (explaining()) renderer.shadowMap.needsUpdate = true;
    if (!content) return;
    const { story } = view;
    for (const m of [now, later]) {
      if (!m) continue;
      const focus = explaining() ? story?.n : undefined;
      const dark = story?.gum ? 0.25 : 0.55;
      for (const [n, c] of m.coats) {
        c.dim.value = focus !== undefined && focus !== n ? dark : 0;
        c.pick(!explaining() && !view.gums && n === view.chosen ? view.picked : []);
      }
      m.gum.perio.value = view.gums || story?.gum ? 1 : 0;
      if (m === later && !laterIsPast) m.paint(content.after, 'after');
      else m.paint(content.rec, explaining() ? 'patient' : 'dentist');
      m.hush(view.gums && !explaining());
      m.gum.limit.value = explaining() && story?.gum && !story.implant ? 1 : 0;
      m.gum.shallow.value = story?.implant ? 0 : 1;
      m.reveal(view.clear || view.open);
      const seat = m.seats.get((explaining() ? story?.n : view.chosen) ?? 0);
      if (!seat) continue;
      const coat = m.coats.get(seat.n);
      /** The tooth as this mouth has it: before the treatment, or after. */
      const shown = (m === later && !laterIsPast ? content.after : content.rec)[seat.n];
      const undo = !explaining()
        ? coat && outline(seat, coat.m)
        : view.open &&
          openTooth(m, seat, {
            filled: shown?.canal === true,
            solid: shown?.crown === true && !content.rec[seat.n]?.crown,
            // Neither an implant nor a gap has one, with a bridge over it or without.
            nerve: shown !== undefined && !shown.implant && !shown.gone,
          });
      if (undo) worn.push(undo);
      if (view.open && story?.implant && seat.n % 10 >= 4) clearBehind(m, seat);
      if (explaining() && story?.gum) {
        const depth = m === later ? (story.was ?? 0) : story.gum.depth;
        const p = createProbe(
          seat,
          { ...story.gum, depth },
          !story.implant,
          pocketReach(shown, seat),
        );
        if (m === now) probe = p;
        seat.jaw.group.add(p.group);
        worn.push(() => p.group.removeFromParent());
      }
    }
    draw();
  };
  const aim = () => {
    if (!now) return;
    if (!explaining()) goal = recordPose(sheet, now.size, view.gums);
    else if (view.story) {
      const half = sideBySide() ? { ...sheet, w: sheet.w / 2 } : sheet;
      goal = storyPose(half, now, view.story, view.open);
    } else goal = wholePose(sheet, now.size, view.turn, view.clear);
    if (explaining()) goal.fit /= view.zoom;
    // The shorter way round.
    while (goal.yaw - pose.yaw > 180) goal.yaw -= 360;
    while (goal.yaw - pose.yaw < -180) goal.yaw += 360;
    canvas.style.touchAction = explaining() ? 'none' : 'manipulation';
    draw();
  };
  const write = () => {
    if (!content) return;
    labels.write({
      ...content,
      chosen: explaining()
        ? []
        : [...view.also, ...(view.chosen === undefined ? [] : [view.chosen])],
      site: explaining() || !view.gums ? undefined : view.site,
      gums: view.gums,
      narrow: sheet.w < 900,
    });
  };

  const show = (m: Mouth, x0: number, x1: number) => {
    if (x1 <= x0) return;
    for (const k of [now, later]) if (k) k.group.visible = k === m;
    stand(m, rig, pose, sheet, view.gums, explaining() ? view.story : undefined);
    renderer.setViewport(x0, 0, x1 - x0, sheet.h);
    renderer.setScissor(x0, 0, x1 - x0, sheet.h);
    renderer.render(scene, cam);
  };
  /** The enlarged tooth; true while it is still turning. */
  const enlarge = (m: Mouth): boolean => {
    if (!view.lens?.isConnected || explaining() || pose.fold > FLAT) return false;
    for (const k of [now, later]) if (k) k.group.visible = k === m;
    stand(m, rig, pose, sheet, view.gums, undefined);
    const turning = lens.aim(m, view.chosen, view.face, view.gums);
    if (turning === undefined) return false;
    const ring = scene.getObjectByName('ring');
    if (ring) ring.visible = false;
    copyTo(view.lens, renderer, () => {
      renderer.render(scene, lens.eye);
    });
    if (ring) ring.visible = true;
    return turning;
  };
  function frame(time: number) {
    queued = 0;
    if (!now || sheet.w < 3) return;
    const passed = last > 0 ? Math.min(400, time - last) : 16;
    const spinning = explaining() && view.spin && round < 360;
    if (spinning) {
      const by = Math.min(360 - round, (passed / ROUND) * 360);
      round += by;
      goal.yaw += by;
      pose.yaw += by;
      if (round >= 360) on.spun();
    }
    let moving = follow(pose, goal, passed, calm) || spinning;
    if (moving) renderer.shadowMap.needsUpdate = true;
    mood.set(pose.mood);
    const { w, h, foot } = sheet;
    const down = (-foot / 2 / h) * pose.fit * pose.fold;
    const dist = pose.fit / 2 / Math.tan(THREE.MathUtils.degToRad(LENS / 2));
    cam.aspect = (sideBySide() ? w / 2 : w) / h;
    cam.position.set(0, down, dist);
    cam.lookAt(0, down, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    lights.set(Math.max((pose.fit * w) / h, pose.fit));
    const near = explaining() && view.story !== undefined;
    for (const m of [now, later]) if (m) m.bone.far.value = near ? dist + 9 : 1e6;
    if (enlarge(now)) moving = true;
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    const split = later && compared() ? (sideBySide() ? Math.round(w / 2) : w) : 0;
    // Read from the right: what was before, then what is now.
    if (later && laterIsPast && split) {
      show(later, split, w);
      show(now, 0, split);
    } else {
      if (later) show(later, 0, split);
      show(now, split, w);
    }
    stand(now, rig, pose, sheet, view.gums, explaining() ? view.story : undefined);
    now.group.visible = true;
    rig.updateMatrixWorld(true);
    labels.place(
      {
        project: (p) => {
          const v = p.project(cam);
          return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
        },
        flat: pose.fold < FLAT && !explaining(),
        shut: pose.fold > 1 - FLAT && explaining(),
        gums: view.gums,
        narrow: narrow(),
        tight: sheet.w < 900,
        clear: view.clear,
        near,
      },
      probe && view.story && !sideBySide()
        ? {
            tags: probe.tags,
            from: now.seats.get(view.story.n)?.jaw.group.matrixWorld ?? new THREE.Matrix4(),
          }
        : undefined,
    );
    last = moving ? time : 0;
    if (moving) draw();
  }

  const ready = () => {
    if (later && laterIsPast !== past()) {
      later.end();
      later = undefined;
    }
    if (!compared() || later || !content) return;
    laterIsPast = past();
    const [rec, exam] = laterIsPast ? [content.rec, content.old] : [content.after, content.exam];
    later = createMouth(mood, rec, exam);
    later.pockets(exam, rec);
    rig.add(later.group);
  };
  const build = () => {
    if (!content) return;
    for (const undo of worn) undo();
    worn = [];
    now?.end();
    now = createMouth(mood, content.rec, content.exam);
    renderer.shadowMap.needsUpdate = true;
    rig.add(now.group);
    now.pockets(content.exam, content.rec);
    labels.build(now);
    write();
    dress();
    aim();
  };
  const hands = createHands(canvas, {
    turns: explaining,
    from: () => goal,
    press: (e) => {
      const at = now && toothAt(now, cam, canvas, e);
      if (at) on.press(at.n, at.surface);
    },
    over: (e) => {
      if (explaining() || !now || pose.fold > FLAT) return;
      const at = toothAt(now, cam, canvas, e);
      canvas.style.cursor = at ? 'pointer' : 'default';
      on.hover(at);
    },
    left: () => {
      if (!explaining()) on.hover(undefined);
    },
    started: () => {
      on.turned();
    },
    turn: (yaw, pitch) => {
      const near = view.story !== undefined;
      const [low, high] = near ? [-80, 80] : [-75, 24];
      goal.yaw = yaw;
      goal.pitch = THREE.MathUtils.clamp(pitch, low, high);
      Object.assign(pose, { yaw: goal.yaw, pitch: goal.pitch });
      draw();
    },
    zoom: (by) => {
      on.zoom(by);
    },
  });
  const pressNear = (e: MouseEvent) => {
    if (!now || !view.lens) return;
    lens.aim(now, view.chosen, view.face, view.gums);
    const at = toothAt(now, lens.eye, view.lens, e);
    if (at?.surface && at.n === view.chosen) on.near(at.surface);
  };
  const size = new ResizeObserver(() => {
    sheet = { ...sheet, w: host.clientWidth, h: host.clientHeight };
    if (sheet.w < 3) return;
    renderer.setSize(sheet.w, sheet.h, false);
    aim();
    write();
    if (!host.dataset['ready']) Object.assign(pose, goal);
    host.dataset['ready'] = 'true';
    // At once, or the sheet is empty until the next picture.
    cancelAnimationFrame(queued);
    frame(performance.now());
  });
  size.observe(host);

  return {
    /** The records changed: painted again, and built again only when something stands differently. */
    show(next: Content) {
      const old = content;
      content = next;
      later?.end();
      later = undefined;
      const form = (c: Content) => JSON.stringify(formOf(c.rec));
      const margins = (c: Content) =>
        JSON.stringify(Object.entries(c.exam).map(([k, v]) => [k, Math.max(0, v.margin ?? 0)]));
      clearTimeout(rest);
      if (!now || !old || form(old) !== form(next)) build();
      else {
        now.pockets(next.exam, next.rec);
        write();
        dress();
        if (margins(old) !== margins(next)) rest = setTimeout(build, REST);
      }
      ready();
    },
    look(next: View) {
      if (next.lens !== view.lens) {
        view.lens?.removeEventListener('click', pressNear);
        next.lens?.addEventListener('click', pressNear);
      }
      const turned = next.turn !== view.turn;
      const { yaw, pitch } = goal;
      if (next.spin && !view.spin) round = 0;
      const same =
        next.mode === view.mode && next.story?.id === view.story?.id && next.open === view.open;
      view = next;
      sheet = { ...sheet, foot: next.foot };
      canvas.style.cursor = explaining() ? 'grab' : 'default';
      ready();
      aim();
      // What was turned by hand stays so until something else is asked for.
      if (same && !turned && explaining()) Object.assign(goal, { yaw, pitch });
      write();
      dress();
    },
    end() {
      clearTimeout(rest);
      size.disconnect();
      cancelAnimationFrame(queued);
      hands.end();
      view.lens?.removeEventListener('click', pressNear);
      now?.end();
      later?.end();
      lights.end();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      layer.replaceChildren();
    },
  };
}
