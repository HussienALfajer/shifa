// The enlarged tooth: a second eye close to the chosen one, drawn into a sheet of its own.
import type { Surface } from '@shifa/dental-chart';
import * as THREE from 'three';
import { isFront } from '../marks.ts';
import type { Jaw, Place } from './jaw.ts';
import { LENS } from './lay.ts';
import { V } from './maths.ts';

/** From where the chosen tooth is seen, in degrees from above: the side that is worked on. */
export function turnTo(n: number, surface: Surface | undefined): number {
  if (surface === 'L') return -62;
  const cheek = surface === 'B' || surface === 'V' || (isFront(n) && surface !== 'O');
  return cheek ? 68 : 0;
}
const { degToRad: rad } = THREE.MathUtils;

export function createLens(calm: boolean) {
  const eye = new THREE.PerspectiveCamera(LENS, 1, 5, 400);
  let turned: number | undefined;
  /** Looks at the tooth; true while it is still turning. */
  const aim = ({ upper, group }: Jaw, { seat }: Place, goal: number): boolean => {
    const d = goal - (turned ?? goal);
    const moving = Math.abs(d) >= 0.5 && !calm;
    turned = moving ? goal - d * 0.82 : goal;
    const a = rad(turned);
    const aside = Math.abs(Math.sin(a));
    const up = V(0, upper ? -1 : 1, 0);
    const out = V(seat.out.x, 0, seat.out.z).normalize();
    const from = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(out, Math.sin(a));
    const close = seat.kind === 'molar' ? seat.half * 2 + 6 : 12.7;
    const span = close + (Math.abs(turned) / 68) * 2;
    const at = seat.at.clone().addScaledVector(up, 2 - 1.5 * aside);
    // The top of the glass is the top of the chart, or the way of the bite when seen from the side.
    const top = V(0, 0, Math.cos(a))
      .addScaledVector(V(0, 1, 0), aside * 3)
      .normalize();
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
export function copyTo(sheet: HTMLCanvasElement, renderer: THREE.WebGLRenderer, draw: () => void) {
  const paper = sheet.getContext('2d');
  const ratio = renderer.getPixelRatio();
  const from = renderer.domElement;
  const side = Math.min(Math.round(sheet.clientWidth * ratio), from.width, from.height);
  if (!paper || side === 0) return;
  if (sheet.width !== side) {
    sheet.width = side;
    sheet.height = side;
  }
  const px = side / ratio;
  renderer.setScissorTest(true);
  renderer.setViewport(0, 0, px, px);
  renderer.setScissor(0, 0, px, px);
  renderer.clear();
  draw();
  paper.clearRect(0, 0, side, side);
  paper.drawImage(from, 0, from.height - side, side, side, 0, 0, side, side);
}
