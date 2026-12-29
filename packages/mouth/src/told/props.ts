import type { Teeth, Told } from '@shifa/dental-chart';
import type { Failure } from '../drawing.ts';
import type { MouthMarks } from '../marks.ts';
import type { ToldLook } from './look.ts';

export interface ToldWords {
  readonly mouth: string;
  readonly building: string;
  /** Whose side is on which edge of the flat drawing. */
  readonly right: string;
  readonly left: string;
  readonly now: string;
  readonly after: string;
}
export interface ToldProps {
  readonly teeth: Teeth;
  /** As the mouth is, and once everything planned is done; the same objects while it is explained. */
  readonly now: MouthMarks;
  readonly after: MouthMarks;
  /** The tooth that is told; null: the whole mouth. */
  readonly story: Told | null;
  readonly look: ToldLook;
  readonly words: ToldWords;
  readonly onPress: (n: number) => void;
  readonly onTurned: () => void;
  readonly onZoom: (by: number) => void;
  readonly onSpun: () => void;
  readonly onFail: (why: Failure) => void;
}
