import type { Surface, Teeth } from '@shifa/dental-chart';
import type { ReactNode } from 'react';
import type { MouthMarks, MouthSigns, Sign, Tone } from './marks.ts';
import type { MouthWords } from './words.ts';

/** `solid`: three.js, the approved mouth. `flat`: SVG, for a device that is too weak for it. */
export type Drawing = 'solid' | 'flat';

/** The small marks laid over the drawing, drawn by @shifa/ui so that they are the legend's own. */
export interface Pieces {
  readonly mark: (tone: Tone | 'implantPlan') => ReactNode;
  readonly sign: (sign: Sign) => ReactNode;
}

/** What both drawings take, and the presses both give. */
export interface MouthProps {
  readonly teeth: Teeth;
  readonly marks: MouthMarks;
  readonly signs?: MouthSigns | undefined;
  /** The teeth the next record goes on. */
  readonly chosen: readonly number[];
  /** Their surfaces chosen for it. */
  readonly picked?: readonly Surface[] | undefined;
  readonly words: MouthWords;
  /** The name of a tooth's button: which it is and what it has (`toothLabel`). */
  readonly labelOf: (n: number) => string;
  readonly pieces: Pieces;
  /** A press on a tooth, and on which of its surfaces; null: on its number, root or empty place. */
  readonly onPress: (n: number, surface: Surface | null) => void;
}
