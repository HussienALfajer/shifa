// The scheduling components of A-04 (sheets approved by the owner 2026-11-30, A-04-01), as
// documentation; bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.
import type { IconName } from './index.d.ts';

/** The eight fixed booking palette colours (`--shifa-color-booking-*`). */
type BookingHue = 'teal' | 'blue' | 'indigo' | 'plum' | 'rose' | 'amber' | 'olive' | 'slate';

export interface CalendarBlock {
  id: string;
  /** "HH:mm" in the branch's zone. */
  from: string;
  to: string;
  /** The patient. */
  title: string;
  /** The type, or the doctor in a room column. */
  sub?: string;
  hue?: BookingHue;
  /** «حجز إضافي»: dashed, marked «إضافي». */
  extra?: boolean;
  confirmed?: boolean;
  /** Two at once: 0 the start half, 1 the end half. */
  lane?: 0 | 1;
  href?: string;
}

export interface CalendarColumn {
  id: string;
  title: string;
  sub?: string;
  avatarName?: string;
  /** A week's day: its number in a pill. */
  dayNumber?: string;
  /** A room: its type icon in place of the avatar. */
  icon?: IconName;
  today?: boolean;
  offLabel?: string;
  work?: { from: string; to: string }[];
  shades?: { from: string; to: string; label: string; icon?: IconName }[];
  blocks?: CalendarBlock[];
  queues?: {
    id: string;
    from: string;
    to: string;
    label?: string;
    taken: number;
    capacity: number;
    rows?: { n: number; name: string; extra?: boolean }[];
    more?: string;
    href?: string;
  }[];
}

export interface CalendarMonthDay {
  /** "YYYY-MM-DD". */
  date: string;
  label: string;
  count?: string;
  marks?: { text: string; kind?: 'leave' | 'closure' }[];
  /** 0 to 1: a queue's fill. */
  fill?: number;
  outside?: boolean;
  today?: boolean;
  off?: boolean;
  closed?: boolean;
  ariaLabel?: string;
}

export interface CalendarGridProps {
  'aria-label': string;
  /** time (default) or month. */
  view?: 'time' | 'month';
  columns?: CalendarColumn[];
  /** The first and last hour (8 and 14 by default). */
  from?: number;
  to?: number;
  /** "HH:mm": the now line. */
  now?: string;
  readOnly?: boolean;
  loading?: boolean;
  /** On a board the action is its label. */
  empty?: { title: string; description?: string; action?: string };
  weeks?: CalendarMonthDay[][];
  weekdays?: string[];
}
export declare const CalendarGrid: (props: CalendarGridProps) => unknown;

export interface SlotPickerProps {
  /** slots (default) or queue. */
  mode?: 'slots' | 'queue';
  label?: string;
  meta?: string;
  /** free (default), taken (for «حجز إضافي»), gone (taken meanwhile). */
  slots?: { time: string; state?: 'free' | 'taken' | 'gone' }[];
  shifts?: {
    id: string;
    title: string;
    sub?: string;
    taken: number;
    capacity: number;
    next?: number;
    eta?: string;
    overbook?: boolean;
  }[];
  /** The time or shift chosen at first. */
  defaultValue?: string;
  earliest?: { label: string; note?: string };
  foot?: string;
  loading?: boolean;
  empty?: { title: string; description?: string; action?: string };
}
export declare const SlotPicker: (props: SlotPickerProps) => unknown;

export interface SwatchPickerProps {
  /** Default «اللون» / «Colour». */
  label?: string;
  hint?: string;
  defaultValue?: BookingHue;
  /** How many types use each colour. */
  counts?: Partial<Record<BookingHue, number>>;
  disabled?: boolean;
}
export declare const SwatchPicker: (props: SwatchPickerProps) => unknown;

export interface WeekStripProps {
  /** Seven days from Saturday. */
  days: { from: string; to: string; kind: 'slot' | 'queue' | 'other' | 'conflict' }[][];
  label?: string;
  hideTitle?: boolean;
  from?: number;
  to?: number;
  otherLabel?: string;
  summary?: string;
  loading?: boolean;
}
export declare const WeekStrip: (props: WeekStripProps) => unknown;
