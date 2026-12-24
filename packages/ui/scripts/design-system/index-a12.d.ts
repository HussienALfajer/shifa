// The components of A-12 (sheets approved by the owner 2026-12-24, A-12-01), as documentation;
// bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.
import type { BadgeProps } from './index.d.ts';

export interface FigureTileProps {
  /** Side by side, as many as fit; two on a phone's line. */
  tiles: {
    label: string;
    /** As it is read: «6,917.95 دولار». */
    value: string;
    /** The arrow has no colour: a rise is not always good. */
    change?: { trend: 'up' | 'down' | 'none'; text: string };
    captions?: string[];
    /** Opens the rows behind it: a button. */
    opens?: boolean;
  }[];
}
export declare const FigureTile: (props: FigureTileProps) => unknown;

export interface ReportChartProps {
  'aria-label': string;
  /** bars: groups, figures beside them; time: days or months, left to right. */
  kind: 'bars' | 'time';
  /** One or two names: the first of two is outlined, the last filled. */
  series: string[];
  items: {
    key: string;
    label: string;
    /** One per series; `amount` sets the length, `text` is what is read. */
    values: { amount: number; text: string; rows?: boolean }[];
  }[];
  /** time: the longest bar's figure at the top line. */
  topLabel?: string;
  /** time: the line above the plot until a day is read. */
  hint?: string;
}
export declare const ReportChart: (props: ReportChartProps) => unknown;

export interface ReportTableCellData {
  /** «—» when there is none. */
  text: string;
  sub?: string;
  tone?: 'muted' | 'strong' | 'warning';
  /** Underlined; opens the rows behind it. */
  opens?: boolean;
}
export interface ReportTableProps {
  caption: string;
  /** The first names the rows. */
  columns: string[];
  rows: {
    label: string;
    sub?: string;
    badge?: { label: string; tone: BadgeProps['tone'] };
    cells: ReportTableCellData[];
  }[];
  total?: { label: string; cells: ReportTableCellData[] };
  note?: string;
  /** Rows shown before «أظهر الباقي» (12). */
  cap?: number;
}
export declare const ReportTable: (props: ReportTableProps) => unknown;
