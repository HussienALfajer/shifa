// A press finds a tooth and its surface; a pull turns the jaw.
import * as THREE from 'three';
import { SURFACES, type Surface } from '../art/tooth.ts';
import type { Mouth } from './mouth.ts';

export interface Found {
  n: number;
  surface: Surface | undefined;
}
const ray = new THREE.Raycaster();
/** How near to the middle of an empty place a press on the gum still means it, in millimetres. */
const NEAR = 5;

export function toothAt(
  m: Mouth,
  eye: THREE.Camera,
  sheet: HTMLElement,
  e: { clientX: number; clientY: number },
): Found | undefined {
  const r = sheet.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * 2 - 1;
  const y = 1 - ((e.clientY - r.top) / r.height) * 2;
  ray.setFromCamera(new THREE.Vector2(x, y), eye);
  const solids = m.jaws
    .filter((j) => j.group.visible)
    .flatMap((j) => [
      ...[...j.teeth.values()].filter((t) => t.group.visible).map((t) => t.group),
      ...j.links.map((l) => l.mesh),
      j.ridge.mesh,
      ...j.rest,
    ]);
  const [first] = ray.intersectObjects(solids, true);
  if (!first) return undefined;
  const n = first.object.userData['n'] as number | undefined;
  if (n !== undefined) {
    const place = m.seats.get(n)?.jaw.teeth.get(n);
    const name = place?.crown === first.object ? place.surfaces[first.face?.a ?? -1] : undefined;
    return { n, surface: SURFACES.find((s) => s === name) };
  }
  const jaw = m.jaws.find((j) => j.ridge.mesh === first.object);
  if (!jaw) return undefined;
  const at = jaw.group.worldToLocal(first.point.clone());
  const empty = jaw.seats.find((s) => {
    const bare = !jaw.teeth.get(s.n)?.crown;
    return bare && Math.hypot(s.at.x - at.x, s.at.z - at.z) < NEAR;
  });
  return empty && { n: empty.n, surface: undefined };
}

export function createHands(
  sheet: HTMLCanvasElement,
  on: {
    /** Whether a pull turns the jaw now, and from where. */
    turns: () => boolean;
    from: () => { yaw: number; pitch: number };
    press: (e: MouseEvent) => void;
    over: (e: PointerEvent) => void;
    /** The mouse is no longer over the drawing. */
    left: () => void;
    started: () => void;
    turn: (yaw: number, pitch: number) => void;
    /** Two fingers or the wheel: so many times nearer. */
    zoom: (by: number) => void;
  },
) {
  let grab: { x: number; y: number; yaw: number; pitch: number; moved: boolean } | undefined;
  /** The finger was lifted where it was put down: a press, once the browser says `click`. Acting
   * sooner changes the page under the finger, and the same tap then presses what came there. */
  let pressed = false;
  const fingers = new Map<number, { x: number; y: number }>();
  /** How far apart two fingers are. */
  const apart = () => {
    const [a, b] = [...fingers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const stop = new AbortController();
  const { signal } = stop;
  const far = (e: PointerEvent) =>
    grab ? Math.hypot(e.clientX - grab.x, e.clientY - grab.y) : Number.POSITIVE_INFINITY;
  sheet.addEventListener(
    'pointerdown',
    (e) => {
      pressed = false;
      if (on.turns()) {
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        // Its end has to be heard of, wherever the finger is lifted.
        sheet.setPointerCapture(e.pointerId);
      }
      if (fingers.size > 1) {
        // A second finger makes it a pinch: neither a press nor a pull.
        grab = undefined;
        return;
      }
      const { yaw, pitch } = on.from();
      grab = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false };
    },
    { signal },
  );
  sheet.addEventListener(
    'pointermove',
    (e) => {
      if (fingers.size > 1 && fingers.has(e.pointerId)) {
        const old = apart();
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (on.turns() && old > 0) on.zoom(apart() / old);
        return;
      }
      if (!grab) {
        if (e.pointerType === 'mouse') on.over(e);
        return;
      }
      if (!on.turns()) return;
      if (far(e) > 6 && !grab.moved) {
        grab.moved = true;
        on.started();
      }
      if (!grab.moved) return;
      on.turn(grab.yaw + (e.clientX - grab.x) * 0.4, grab.pitch + (e.clientY - grab.y) * 0.35);
    },
    { signal },
  );
  sheet.addEventListener(
    'pointerup',
    (e) => {
      fingers.delete(e.pointerId);
      pressed = grab !== undefined && !grab.moved && far(e) < 8;
      grab = undefined;
    },
    { signal },
  );
  sheet.addEventListener(
    'click',
    (e) => {
      if (pressed) on.press(e);
      pressed = false;
    },
    { signal },
  );
  sheet.addEventListener(
    'pointerleave',
    () => {
      on.left();
    },
    { signal },
  );
  sheet.addEventListener(
    'pointercancel',
    (e) => {
      fingers.delete(e.pointerId);
      grab = undefined;
    },
    { signal },
  );
  sheet.addEventListener(
    'wheel',
    (e) => {
      if (!on.turns()) return;
      e.preventDefault();
      on.zoom(Math.exp(-e.deltaY * 0.0015));
    },
    { signal, passive: false },
  );
  return {
    end: () => {
      stop.abort();
    },
  };
}
