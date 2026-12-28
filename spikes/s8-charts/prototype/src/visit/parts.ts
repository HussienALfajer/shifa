// What the mouth screen lends the visit, and what the visit puts around it.
import type { ReactNode } from 'react';
import type { Chart } from '../dental/model.ts';
import type { SignsOf } from '../jaw/labels.ts';
import type { Shown } from '../mouth/records.ts';
import type { Story } from '../mouth/stories.ts';
import type { Tool } from '../mouth/tools.tsx';
import type { Teeth } from '../mouth/use-teeth.ts';
import type { Photo } from './past.ts';

/** What opens beside a tooth: its history, one of its photos, a new one. */
export interface Opens {
  onHistory: (n: number) => void;
  onPhoto: (p: Photo) => void;
  onAddPhoto: (n: number) => void;
}
export interface PanelParts {
  teeth: Teeth;
  lens: (el: HTMLCanvasElement | null) => void;
  phone: boolean;
  takeTool: (t: Tool) => void;
}
export interface VisitParts {
  panel: (p: PanelParts) => ReactNode;
  strip: (
    shown: Shown,
    onShown: (s: Shown) => void,
    parts: Pick<PanelParts, 'teeth' | 'phone'>,
  ) => ReactNode;
  /** The chart as it is drawn: what is shown of it, with what has no shape of its own in S8. */
  paint: (chart: Chart, shown: Shown) => Chart;
  signs: (shown: Shown) => SignsOf;
  /** What there is to tell the patient, what matters most first. */
  told: readonly Story[];
  /** What is for the whole mouth and on no tooth. */
  also: readonly string[];
  /** «شرح للمريض» was pressed: what is told is chosen before the patient looks. */
  onTell: (start: () => void) => void;
  /** Several teeth for one record; undefined while one is chosen at a time. */
  many: readonly number[] | undefined;
  onMany: (n: number) => void;
  flat: boolean;
  /** Nothing can be recorded: a press only shows the tooth. */
  readOnly: boolean;
}
