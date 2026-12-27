// The components of A-13 (sheet approved by the owner 2026-12-26, A-13-01), as documentation;
// bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.
import type { IconProps } from './index.d.ts';

export interface WaitingListProps {
  'aria-label': string;
  items: {
    icon: IconProps['name'];
    name: string;
    /** Where, and since when. */
    detail?: string;
    /** Left out when the row is one thing. */
    count?: string;
    /** Several branches: the row opens in place. */
    places?: { name: string; count: string }[];
  }[];
  /** In the list's place: «لا شيء ينتظرك الآن». In code: WaitingNote. */
  note?: string;
}
export declare const WaitingList: (props: WaitingListProps) => unknown;

export interface HiddenFigureProps {
  label: string;
  /** What it covers, beside «مخفي». */
  scope?: string;
  /** Shown after «إظهار». In code the screen asks the server for it at the press. */
  value: string;
  lines?: string[];
  /** Fixes one state of the five. */
  state?:
    | { kind: 'hidden' | 'loading' | 'failed' }
    | { kind: 'shown'; value: string; lines?: string[] }
    | { kind: 'unavailable'; reason: string };
}
export declare const HiddenFigure: (props: HiddenFigureProps) => unknown;

export interface SetupStepsProps {
  title: string;
  summary: string;
  /** The steps done, in one line. */
  done?: string;
  /** The steps left, each with its place among all of them. */
  steps: { number: string; title: string; detail?: string }[];
}
export declare const SetupSteps: (props: SetupStepsProps) => unknown;

export interface BranchLinesProps {
  'aria-label': string;
  heads: { name: string; figures: [string, string]; waiting: string };
  /** The short name of the last figure on a phone. */
  waitingShort: string;
  /** Two figures, or one sentence in their place. */
  lines: {
    name: string;
    figures: [string, string] | string;
    waiting: string;
    /** What this line's own figures are, where the lines are not of one kind. */
    labels?: [string, string];
  }[];
  /** Plain rows: nothing may be switched. */
  still?: boolean;
}
export declare const BranchLines: (props: BranchLinesProps) => unknown;
