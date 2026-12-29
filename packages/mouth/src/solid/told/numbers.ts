// The numbers of the teeth over the closed mouth. A picture only: the same teeth are buttons under it.
import * as THREE from 'three';
import { openGap } from '../../marks.ts';
import type { Sheet } from '../lay.ts';
import { V } from '../maths.ts';
import type { ToldMouth } from './mouth.ts';

export function createNumbers(layer: HTMLElement) {
  const spans = new Map<number, HTMLElement>();
  const world = new THREE.Vector3();
  return {
    write({ places, marks }: ToldMouth) {
      spans.clear();
      for (const n of places.keys()) {
        const own = marks[n];
        if (own && openGap(own)) continue;
        const span = document.createElement('span');
        span.textContent = String(n);
        spans.set(n, span);
      }
      layer.replaceChildren(...spans.values());
    },
    /** `clear`: the numbers stand past the ends of the roots. */
    place(m: ToldMouth, eye: THREE.Camera, { w, h }: Sheet, clear: boolean) {
      for (const [n, span] of spans) {
        const place = m.places.get(n);
        if (!place) continue;
        const { seat, jaw } = place;
        const out = V(seat.out.x, 0, seat.out.z).normalize();
        const facing = out.transformDirection(jaw.group.matrixWorld).z > 0.45;
        span.hidden = !facing;
        if (!facing) continue;
        const up = jaw.upper ? -1 : 1;
        world.copy(seat.at).setY(seat.at.y - up * (clear ? 17 : 7.5));
        world.applyMatrix4(jaw.group.matrixWorld);
        world.z += clear ? 0 : 8;
        world.project(eye);
        const [x, y] = [((world.x + 1) / 2) * w, ((1 - world.y) / 2) * h];
        span.style.transform = `translate(${String(x)}px, ${String(y)}px) translate(-50%, -50%)`;
      }
    },
  };
}
