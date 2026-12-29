// Where the closed jaws stand: turned to whatever is being explained; and how they go there.
import { isUpper, type Told } from '@shifa/dental-chart';
import * as THREE from 'three';
import type { Turn } from '../../told/look.ts';
import type { Sheet } from '../lay.ts';
import { V } from '../maths.ts';
import type { ToldMouth } from './mouth.ts';

const { degToRad: rad, radToDeg } = THREE.MathUtils;

export interface Pose {
  yaw: number;
  pitch: number;
  /** How wide the closed mouth is opened. */
  open: number;
  /** The height of the sheet in millimetres, and what it looks at. */
  fit: number;
  x: number;
  y: number;
  z: number;
  /** The other jaw goes out of the way. */
  part: number;
}
const REST: Pose = { yaw: 0, pitch: 0, open: 0, fit: 80, x: 0, y: 0, z: 0, part: 0 };

/** The whole mouth, turned as the hand or a view asked. */
export function wholePose({ w, h }: Sheet, size: number, turn: Turn, clear: boolean): Pose {
  // From behind the open ends of the jaws are the nearest, and stand lower.
  const behind = (1 - Math.cos(rad(turn.yaw))) / 2;
  const tall = 52 + turn.jaw * 36 + (clear ? 17 : 0) + behind * 16;
  return {
    ...REST,
    yaw: turn.yaw,
    pitch: turn.pitch,
    open: turn.jaw,
    z: (-24 - Math.abs(Math.sin(rad(turn.yaw))) * 9) * size,
    fit: Math.max(tall * Math.max(size, 0.92), (78 * size) / (w / h)),
  };
}
/** Close to one tooth, from the side its story is on. */
export function storyPose(
  { w, h }: Sheet,
  { places }: Pick<ToldMouth, 'places'>,
  story: Pick<Told, 'tooth' | 'view' | 'roots'>,
  open: boolean,
): Pose {
  const { tooth: n, view, roots } = story;
  const seat = places.get(n)?.seat;
  if (!seat) return REST;
  const up = isUpper(n) ? -1 : 1;
  const deep = open || roots;
  const pitch = view === 'top' && !deep ? 58 : 10;
  const mid = seat.at.clone().addScaledVector(V(0, up, 0), deep ? -3.5 : 3);
  // The last teeth have nothing behind them: look a little towards the front, where there is room.
  const place = n % 10;
  const ahead = place >= 6 ? places.get(n - 2)?.seat : undefined;
  if (ahead) mid.lerp(ahead.at.clone().setY(mid.y), place >= 7 && w / h > 1.4 ? 0.34 : 0.12);
  return {
    ...REST,
    part: 1,
    yaw: -radToDeg(Math.atan2(seat.out.x, seat.out.z)),
    pitch: up * pitch,
    x: mid.x,
    y: mid.y,
    z: mid.z - (isUpper(n) ? 0 : 3.4),
    fit: Math.max(deep ? 34 : 27, (deep ? 36 : 30) / Math.max(0.3, w / h)),
  };
}

/** Puts both jaws where the pose has them. `n`: the tooth that is told. */
export function stand(
  m: ToldMouth,
  rig: THREE.Object3D,
  pose: Pose,
  n: number | null,
  bare: boolean,
) {
  const target = V(pose.x, pose.y, pose.z);
  const hinge = V(0, 14, -78).multiplyScalar(m.size);
  rig.rotation.set(rad(pose.pitch), rad(pose.yaw), 0);
  for (const { upper, group, lid } of m.jaws) {
    const a = pose.open * 0.42 * (upper ? -0.35 : 0.65);
    group.rotation.set(a, 0, 0);
    const at = hinge.clone().sub(hinge.clone().applyEuler(group.rotation));
    // The upper teeth bite a little in front of the lower ones.
    if (!upper) at.add(V(0, 1.2 * (1 - pose.open), -3.4));
    at.sub(target);
    const mine = n === null || isUpper(n) === upper;
    if (!mine) at.y += (upper ? 1 : -1) * pose.part * 60;
    group.position.copy(at);
    lid.visible = !bare;
    group.visible = mine || pose.part < 0.97;
  }
}

const FINE: ReadonlySet<string> = new Set(['open', 'part']);
/** One step towards the goal, as long on a slow tablet as on a fast computer; true while moving. */
export function follow(pose: Pose, goal: Pose, ms: number, calm: boolean): boolean {
  const step = 1 - Math.exp(-Math.min(120, ms) / 115);
  let moving = false;
  for (const k of Object.keys(pose) as (keyof Pose)[]) {
    const d = goal[k] - pose[k];
    if (Math.abs(d) > (FINE.has(k) ? 0.002 : 0.04) && !calm) {
      pose[k] += d * step;
      moving = true;
    } else pose[k] = goal[k];
  }
  return moving;
}
/** The same way of looking, by the shorter way round. */
export function shorter(goal: Pose, from: Pose) {
  while (goal.yaw - from.yaw > 180) goal.yaw -= 360;
  while (goal.yaw - from.yaw < -180) goal.yaw += 360;
}
