// The data of CalendarGrid (A-04-01, sheet A04SheetCalendarGrid). Times are "HH:mm" in the
// branch's zone; "24:00" ends a day.
import type { IconName } from '../icons/icon.tsx';
import type { BookingHue } from '../lib/booking-hues.ts';

/** An appointment: a block in its type's colour. */
export interface CalendarBlock {
  id: string;
  from: string;
  to: string;
  /** The patient's name (or, in a room column, the patient). */
  title: string;
  /** The type («استشارة جديدة»), or the doctor in a room column. */
  sub?: string | undefined;
  hue?: BookingHue | undefined;
  /** «حجز إضافي»: dashed, marked «إضافي». */
  extra?: boolean | undefined;
  confirmed?: boolean | undefined;
  /** «ينتظر موافقتك»: a booking the clinic has not accepted yet; marked with a clock (A-11a-05). */
  awaiting?: boolean | undefined;
  /** Two at once: 0 takes the start half, 1 the end half. */
  lane?: 0 | 1 | undefined;
  /** The appointment's page: the block is a link. */
  href?: string | undefined;
}

/** A numbered patient of a queue shift. */
export interface CalendarQueueRow {
  n: number;
  name: string;
  /** Booked over the capacity: its number in the warning colour. */
  extra?: boolean | undefined;
}

/** A queue shift: one block «12 من 30» with its numbers in order. */
export interface CalendarQueue {
  id: string;
  from: string;
  to: string;
  /** «دور مسائي» (default «بأرقام الدور»). */
  label?: string | undefined;
  taken: number;
  capacity: number;
  rows?: readonly CalendarQueueRow[] | undefined;
  /** «+ 7 أرقام أخرى». */
  more?: string | undefined;
  href?: string | undefined;
}

/** Leave or a closure: hatched, with its word. */
export interface CalendarShade {
  from: string;
  to: string;
  label: string;
  icon?: IconName | undefined;
}

/** A column: a doctor (avatar), a day (`dayNumber`) or a room (`icon`). */
export interface CalendarColumn {
  id: string;
  title: string;
  sub?: string | undefined;
  /** The avatar's name when it differs from the title («د. …» stripped). */
  avatarName?: string | undefined;
  /** A week's day: its number in a pill. */
  dayNumber?: string | undefined;
  /** A room, chair or device: its type icon in place of the avatar. */
  icon?: IconName | undefined;
  today?: boolean | undefined;
  /** No hours that day («لا دوام»). */
  offLabel?: string | undefined;
  /** Working hours: white, and a press books in them. */
  work?: readonly { from: string; to: string }[] | undefined;
  shades?: readonly CalendarShade[] | undefined;
  blocks?: readonly CalendarBlock[] | undefined;
  queues?: readonly CalendarQueue[] | undefined;
}

/** A day of the month view. */
export interface CalendarMonthDay {
  /** "YYYY-MM-DD": what `onPickDay` receives. */
  date: string;
  /** The day's number as shown. */
  label: string;
  /** «14 موعدًا». */
  count?: string | undefined;
  marks?: { text: string; kind?: 'leave' | 'closure' | undefined }[] | undefined;
  /** A queue's fill, 0 to 1: a thin bar. */
  fill?: number | undefined;
  /** Of the month before or after: faded. */
  outside?: boolean | undefined;
  today?: boolean | undefined;
  off?: boolean | undefined;
  closed?: boolean | undefined;
  /** What a screen reader hears (default: the number, the count and the marks). */
  ariaLabel?: string | undefined;
}

/** A press on a working band. */
export interface CalendarBookRequest {
  columnId: string;
  from: string;
  to: string;
  /** The pressed time ("HH:mm"): under the pointer, or the band's start from the keyboard. */
  at: string;
}
