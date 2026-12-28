// What the screen of teeth and gums is given.
import type { Chart } from '../dental/model.ts';
import type { Exam } from '../perio/model.ts';
import type { Before } from '../perio/use-entry.ts';
import type { VisitParts } from '../visit/parts.ts';

// One value for ever, so that what is remembered stays so.
/** Room between the jaws and what lies over them, in pixels. */
export const GAP = 24;
export const NONE = {};
export const NO_TEETH: readonly number[] = [];
export const same = (chart: Chart) => chart;

export interface MouthProps {
  chart: Chart;
  canUndo: boolean;
  onChart: (next: Chart) => void;
  onUndo: () => void;
  exam: Exam;
  before: Exam;
  beforeDate: string | undefined;
  skipped: readonly number[];
  examPast: readonly Before[];
  onExamPast: (next: readonly Before[]) => void;
  onExam: (next: Exam) => void;
  onSkip: (n: number) => void;
  /** Where the screen opens. */
  opens?: 'teeth' | 'gums';
  /** The walk was asked for. */
  onTour?: () => void;
  /** Something is chosen or asked for, and not recorded. */
  onUnsaved?: (is: boolean) => void;
  /** Inside a visit (B-01a): what stands around the same mouth. */
  visit?: VisitParts;
}
