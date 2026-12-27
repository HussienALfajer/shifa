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
    press: (e: PointerEvent) => void;
    over: (e: PointerEvent) => void;
    started: () => void;
    turn: (yaw: number, pitch: number) => void;
  },
) {
  let grab: { x: number; y: number; yaw: number; pitch: number; moved: boolean } | undefined;
  const stop = new AbortController();
  const { signal } = stop;
  const far = (e: PointerEvent) =>
    grab ? Math.hypot(e.clientX - grab.x, e.clientY - grab.y) : Number.POSITIVE_INFINITY;
  sheet.addEventListener(
    'pointerdown',
    (e) => {
      const { yaw, pitch } = on.from();
      grab = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false };
      if (on.turns()) sheet.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  sheet.addEventListener(
    'pointermove',
    (e) => {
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
      if (grab && !grab.moved && far(e) < 8) on.press(e);
      grab = undefined;
    },
    { signal },
  );
  sheet.addEventListener(
    'pointercancel',
    () => {
      grab = undefined;
    },
    { signal },
  );
  return {
    end: () => {
      stop.abort();
    },
  };
}
