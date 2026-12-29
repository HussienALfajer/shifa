// How the mouth is looked at while it is explained. Apart from the drawing: the page's buttons and the
// hands on the mouth change the same thing.
import type { Told } from '@shifa/dental-chart';

/** Now, both side by side, or after the treatment. */
export type ToldTime = 'now' | 'both' | 'after';
export interface Turn {
  readonly yaw: number;
  readonly pitch: number;
  /** How wide the mouth is open, 0 to 1. */
  readonly jaw: number;
}
export interface ToldLook {
  readonly time: ToldTime;
  /** A new one turns the mouth, also when it says the same as the last. */
  readonly turn: Turn;
  /** The mouth was turned by hand, so no view is the chosen one. */
  readonly byHand: boolean;
  /** The gum is clear over the whole mouth. */
  readonly clear: boolean;
  /** The tooth that is told is seen from the inside. */
  readonly open: boolean;
  /** How many times nearer than the whole picture. */
  readonly zoom: number;
  /** The mouth goes once round by itself. */
  readonly spin: boolean;
}
export const VIEWS = {
  front: { yaw: 0, pitch: 3, jaw: 0 },
  right: { yaw: 62, pitch: 5, jaw: 0 },
  left: { yaw: -62, pitch: 5, jaw: 0 },
  inside: { yaw: 180, pitch: 8, jaw: 0 },
  open: { yaw: 0, pitch: 4, jaw: 1 },
} as const satisfies Record<string, Turn>;
export type ViewName = keyof typeof VIEWS;

export const NEAREST = 3;
export const nearer = (zoom: number, by: number) => Math.min(NEAREST, Math.max(1, zoom * by));

/** The tooth or its treatment is hidden until the tooth or the bone is made clear. */
export const isDeep = (story: Told) =>
  story.after !== null && (story.inside || story.implant || story.buried);

/** Where the explanation of a tooth opens, or of the whole mouth. */
export function firstLook(story: Told | null): ToldLook {
  // With nothing wrong to show now, the plan is what there is to see.
  const both = story !== null && story.after !== null && story.tone === 'planned';
  return {
    time: both ? 'both' : 'now',
    turn: { ...VIEWS.front },
    byHand: false,
    clear: false,
    open: both && isDeep(story),
    zoom: 1,
    spin: false,
  };
}
/** Another time of the same story; what is done inside the tooth opens it. */
export const atTime = (look: ToldLook, story: Told, time: ToldTime): ToldLook => ({
  ...look,
  time,
  open: look.open || (time !== 'now' && isDeep(story)),
});
