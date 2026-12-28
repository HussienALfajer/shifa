// The enlarged tooth: a second eye close to the chosen one, drawn into a sheet of its own.
import * as THREE from 'three';
import type { Surface } from '../art/tooth.ts';
import type { Side } from '../perio/model.ts';
import { V } from './maths.ts';
import type { Mouth } from './mouth.ts';
import { LENS } from './pose.ts';

export type Face = 'top' | 'cheek' | 'tongue';
/** From where the chosen tooth is seen: the side that is worked on. */
export function faceOf(
  n: number | undefined,
  surface: Surface | undefined,
  /** The side whose gum is measured; undefined on the teeth. */
  gum: Side | undefined,
): Face {
  if (gum) return gum === 'lingual' ? 'tongue' : 'cheek';
  if (surface === 'L') return 'tongue';
  const front = n !== undefined && n % 10 <= 3;
  return surface === 'B' || (front && surface !== 'O') ? 'cheek' : 'top';
}
const TURN: Readonly<Record<Face, number>> = { top: 0, cheek: 68, tongue: -62 };
const { degToRad: rad } = THREE.MathUtils;

export function createLens(calm: boolean) {
  const eye = new THREE.PerspectiveCamera(LENS, 1, 5, 400);
  let turned: number | undefined;
  /** Looks at the tooth; undefined when there is none, else whether it is still turning. */
  const aim = (m: Mouth, n: number | undefined, face: Face, gums: boolean): boolean | undefined => {
    const seat = n === undefined ? undefined : m.seats.get(n);
    if (!seat) return undefined;
    const goal = TURN[face];
    const d = goal - (turned ?? goal);
    const moving = Math.abs(d) >= 0.5 && !calm;
    turned = moving ? goal - d * 0.82 : goal;
    const a = rad(turned);
    const aside = Math.abs(Math.sin(a));
    const { upper, group } = seat.jaw;
    const up = V(0, upper ? -1 : 1, 0);
    const out = V(seat.out.x, 0, seat.out.z).normalize();
    const from = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(out, Math.sin(a));
    const close = seat.kind === 'molar' ? seat.half * 2 + 6 : 12.7;
    const span = (gums ? 23 : close) + (Math.abs(turned) / 68) * 2;
    const at = seat.at.clone().addScaledVector(up, 2 - (gums ? 5 : 1.5) * aside);
    // The top of the glass is the top of the chart, or the way of the bite when seen from the side.
    const top = V(0, 0, Math.cos(a))
      .addScaledVector(V(0, 1, 0), aside * 3)
      .normalize();
    group.updateWorldMatrix(true, false);
    const q = group.getWorldQuaternion(new THREE.Quaternion());
    at.applyMatrix4(group.matrixWorld);
    const far = span / 2 / Math.tan(rad(LENS / 2));
    eye.position.copy(at).addScaledVector(from.applyQuaternion(q), far);
    eye.up.copy(top.applyQuaternion(q));
    eye.lookAt(at);
    eye.updateMatrixWorld();
    return moving;
  };
  return { eye, aim };
}

/** Draws into the corner of the large sheet and copies it: one graphics context is enough. */
export function copyTo(
  sheet: HTMLCanvasElement,
  renderer: THREE.WebGLRenderer,
  render: () => void,
) {
  const c = sheet.getContext('2d');
  const ratio = renderer.getPixelRatio();
  const side = Math.round(sheet.clientWidth * ratio);
  if (!c || side === 0) return;
  if (sheet.width !== side) {
    sheet.width = side;
    sheet.height = side;
  }
  const px = side / ratio;
  renderer.setScissorTest(true);
  renderer.setViewport(0, 0, px, px);
  renderer.setScissor(0, 0, px, px);
  renderer.clear();
  render();
  const from = renderer.domElement;
  c.clearRect(0, 0, side, side);
  c.drawImage(from, 0, from.height - side, side, side, 0, 0, side, side);
}
