// A press finds a tooth and its surface.
import type { Surface } from '@shifa/dental-chart';
import * as THREE from 'three';
import { crownOf } from './crown.ts';
import type { Jaw } from './jaw.ts';

export interface Found {
  readonly n: number;
  readonly surface: Surface | null;
}
const ray = new THREE.Raycaster();
/** How near to the middle of an empty place a press on the gum still means it, in millimetres. */
const NEAR = 5;

export function toothAt(
  jaws: readonly Jaw[],
  eye: THREE.Camera,
  sheet: HTMLElement,
  at: { readonly clientX: number; readonly clientY: number },
): Found | null {
  const box = sheet.getBoundingClientRect();
  const x = ((at.clientX - box.left) / box.width) * 2 - 1;
  const y = 1 - ((at.clientY - box.top) / box.height) * 2;
  ray.setFromCamera(new THREE.Vector2(x, y), eye);
  const solids = jaws.flatMap(({ places, soft }) => [
    ...[...places.values()].flatMap((p) => (p.crown.visible ? [p.crown] : [])),
    ...soft.children,
  ]);
  const [first] = ray.intersectObjects(solids, false);
  if (!first) return null;
  const n = first.object.userData['n'] as number | undefined;
  if (n !== undefined) {
    const crown = jaws.some((j) => j.places.get(n)?.crown === first.object);
    const side = crown ? crownOf(n).surfaces[first.face?.a ?? -1] : undefined;
    return { n, surface: side ?? null };
  }
  const jaw = jaws.find((j) => j.soft === first.object.parent);
  if (!jaw || first.object.name !== 'ridge') return null;
  const on = jaw.group.worldToLocal(first.point.clone());
  // The nearest: two front places stand closer to each other than a press may miss.
  let best: { readonly n: number; readonly far: number } | null = null;
  for (const { crown, seat } of jaw.places.values()) {
    const far = Math.hypot(seat.at.x - on.x, seat.at.z - on.z);
    if (!crown.visible && far < (best?.far ?? NEAR)) best = { n: seat.n, far };
  }
  return best && { n: best.n, surface: null };
}
