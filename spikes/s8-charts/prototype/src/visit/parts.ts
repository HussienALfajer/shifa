// What the mouth screen lends the visit, and what the visit puts around it.
import type { ReactNode } from 'react';
import type { Chart } from '../dental/model.ts';
import type { SignsOf } from '../jaw/labels.ts';
import type { Shown } from '../mouth/records.ts';
import type { Tool } from '../mouth/tools.tsx';
import type { Teeth } from '../mouth/use-teeth.ts';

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
  /** The chart as it is drawn, with what has no shape of its own in S8. */
  paint: (chart: Chart) => Chart;
  signs: SignsOf;
  /** Several teeth for one record; undefined while one is chosen at a time. */
  many: readonly number[] | undefined;
  onMany: (n: number) => void;
  flat: boolean;
  /** Nothing can be recorded: a press only shows the tooth. */
  readOnly: boolean;
}
