// Where the mouth stands on the sheet: two arches open like a book, or closed jaws turned to
// whatever is being explained; and how it goes from one to the other.
import * as THREE from 'three';
import { isUpper } from '../art/tooth.ts';
import type { Story } from '../mouth/stories.ts';
import { V } from './maths.ts';
import type { Mouth } from './mouth.ts';

/** A long lens, so that the open arches keep their measure. */
export const LENS = 14;
const { degToRad: rad, radToDeg } = THREE.MathUtils;

export interface Pose {
  /** 0 is open like a book, 1 is closed as jaws. */
  fold: number;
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
  /** The light goes down. */
  mood: number;
}
export const START: Pose = {
  fold: 0,
  yaw: 0,
  pitch: 0,
  open: 0,
  fit: 80,
  x: 0,
  y: 0,
  z: 0,
  part: 0,
  mood: 0,
};
export interface Sheet {
  w: number;
  h: number;
  /** Kept free at the bottom for what lies over the sheet. */
  foot: number;
}
export interface Turn {
  yaw: number;
  pitch: number;
  jaw: number;
}

/** Side by side on a wide sheet, one above the other on a phone. */
function lying({ w, h, foot }: Sheet, size: number, gums: boolean) {
  const free = h - foot;
  const beside = w > 640;
  const mm = beside
    ? Math.max((size * 78) / free, (size * 150 + (gums ? (w < 900 ? 54 : 38) : 16)) / w)
    : Math.max((size * 128 + (gums ? 52 : 15)) / free, (size * 74 + (gums ? 36 : 16)) / w);
  const lift = (foot / 2) * mm;
  return beside
    ? { fit: mm * h, at: [V((w / 4) * mm, lift - 1, 0), V((-w / 4) * mm, lift, 0)] as const }
    : {
        fit: mm * h,
        at: [V(0, (free / 4) * mm + lift - 1, 0), V(0, (-free / 4) * mm + lift, 0)] as const,
      };
}

export function recordPose(sheet: Sheet, size: number, gums: boolean): Pose {
  return { ...START, fit: lying(sheet, size, gums).fit };
}
/** The whole mouth, turned as the hand or a view asked. */
export function wholePose({ w, h, foot }: Sheet, size: number, turn: Turn, clear: boolean): Pose {
  const free = h - foot;
  const tall = 52 + turn.jaw * 30 + (clear ? 17 : 0);
  return {
    ...START,
    fold: 1,
    mood: 1,
    yaw: turn.yaw,
    pitch: turn.pitch,
    open: turn.jaw,
    z: (-24 - Math.abs(Math.sin(rad(turn.yaw))) * 9) * size,
    fit: Math.max(tall * Math.max(size, 0.92), (78 * size) / (w / free)) * (h / free),
  };
}
/** Close to one tooth, from the side its story is on. */
export function storyPose({ w, h, foot }: Sheet, m: Mouth, story: Story, open: boolean): Pose {
  const s = m.seats.get(story.n);
  if (!s) return { ...START, fold: 1, mood: 1 };
  const up = s.jaw.upper ? -1 : 1;
  const free = h - foot;
  const o = s.out.clone().multiplyScalar(story.view === 'tongue' ? -1 : 1);
  const deep = open || story.roots;
  const pitch =
    story.view === 'top' && !deep ? 58 : story.view === 'tongue' ? 30 : story.gum ? 0 : 10;
  const mid = s.at.clone().addScaledVector(V(0, up, 0), deep ? -3.5 : 3);
  // The last teeth have nothing behind them: look a little towards the front.
  const place = story.n % 10;
  const ahead = place >= 6 ? m.seats.get(story.n - 2) : undefined;
  if (ahead) mid.lerp(ahead.at.clone().setY(mid.y), place >= 7 ? 0.34 : 0.12);
  return {
    ...START,
    fold: 1,
    mood: 1,
    part: 1,
    yaw: -radToDeg(Math.atan2(o.x, o.z)),
    pitch: up * pitch,
    x: mid.x,
    y: mid.y,
    z: mid.z - (s.jaw.upper ? 0 : 3.4),
    fit: Math.max(deep ? 34 : 27, (deep ? 36 : 30) / Math.max(0.3, w / free)) * (h / free),
  };
}

/** Puts both jaws where the pose has them. */
export function stand(
  m: Mouth,
  rig: THREE.Object3D,
  pose: Pose,
  sheet: Sheet,
  gums: boolean,
  story: Story | undefined,
) {
  const e = pose.fold;
  const { at } = lying(sheet, m.size, gums);
  const target = V(pose.x, pose.y, pose.z);
  const centre = V(0, 0, -26.5 * m.size);
  const hinge = V(0, 14, -78).multiplyScalar(m.size);
  rig.rotation.set(rad(pose.pitch), rad(pose.yaw), 0);
  m.jaws.forEach((j, i) => {
    const g = j.group;
    const a = pose.open * 0.42 * (j.upper ? -0.35 : 0.65);
    const flat = (j.upper ? -Math.PI / 2 : Math.PI / 2) * (1 - e);
    g.rotation.set(flat + a * e, 0, 0);
    const lies = at[i]!.clone().sub(centre.clone().applyEuler(g.rotation));
    const shut = hinge.clone().sub(hinge.clone().applyEuler(new THREE.Euler(a, 0, 0)));
    // The upper teeth bite a little in front of the lower ones.
    if (!j.upper) shut.add(V(0, 1.2 * (1 - pose.open), -3.4));
    shut.sub(target);
    const mine = !story || isUpper(story.n) === j.upper;
    if (!mine) shut.y += (j.upper ? 1 : -1) * pose.part * 60;
    g.position.copy(lies.lerp(shut, e));
    // From above the open side of the gum is not seen, and must not be: it would close the mouth.
    j.lid.visible = !m.bare && e > 0.5;
    g.visible = mine || pose.part < 0.97 || e < 0.5;
  });
}

const FINE: ReadonlySet<string> = new Set(['fold', 'open', 'part', 'mood']);
/** One step towards the goal, as long on a slow tablet as on a fast computer; true while moving. */
export function follow(pose: Pose, goal: Pose, ms: number, still: boolean): boolean {
  const step = 1 - Math.exp(-Math.min(120, ms) / 115);
  let moving = false;
  for (const k of Object.keys(pose) as (keyof Pose)[]) {
    const d = goal[k] - pose[k];
    if (Math.abs(d) > (FINE.has(k) ? 0.002 : 0.04) && !still) {
      pose[k] += d * step;
      moving = true;
    } else pose[k] = goal[k];
  }
  return moving;
}
