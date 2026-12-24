// The reception-day components of A-05 (sheets approved by the owner 2026-12-01, A-05-01), as
// documentation; bundle.ts appends this file to index.d.ts. The source of truth is packages/ui/src.
import type { BadgeTone } from './index-data.d.ts';

/** A mark on a queue row, said in words with its colour. */
export type QueueMark =
  | { kind: 'urgent'; reason?: string }
  | { kind: 'walk-in' }
  | { kind: 'over-capacity' }
  | { kind: 'late' }
  | { kind: 'no-shows'; count: number }
  | { kind: 'pending-sync' }
  | { kind: 'long-wait'; minutes: number }
  | { kind: 'no-show'; auto?: string };

export interface QueueWaitingEntry {
  id: string;
  number: string | number;
  name: string;
  file?: string;
  type?: string;
  /** «حضر 10:12 · موعده 10:00». */
  arrival?: string;
  /** "HH:mm", shown as «~10:45». */
  eta?: string;
  /** 45 or more adds «تنتظر منذ N د». */
  waitedMinutes?: number;
  marks?: QueueMark[];
}

export interface QueueBookedEntry {
  id: string;
  time: string;
  number?: string | number;
  name: string;
  file?: string;
  type?: string;
  /** Left as a no-show: the row offers the undo. */
  noShow?: { auto?: string };
  marks?: QueueMark[];
}

export interface QueueCardProps {
  doctor: string;
  avatarName?: string;
  /** «09:00–13:00 · بالوقت». */
  shift: string;
  room: string;
  waitingCount?: number;
  badge?: { label: string; tone: BadgeTone };
  /** The delay line; also edges the card in the warning colour. */
  delay?: string;
  inRoom?: { number: string | number; name: string; detail?: string; recallCount?: number };
  roomEmpty?: string;
  /** Under who is in the room: a CallConfirm for a call nobody confirmed. */
  callNotice?: unknown;
  /** In the server's order. */
  waiting: QueueWaitingEntry[];
  more?: string;
  waitingEmpty?: string;
  booked?: QueueBookedEntry[];
  bookedTitle?: string;
  done: number;
  noShow: number;
  footnote?: string;
  ended?: boolean;
  readOnly?: boolean;
  busy?: boolean;
  /** The board's key for «التالي» («F1»). */
  shortcut?: string;
  rooms?: { value: string; label: string }[];
  roomValue?: string;
}
export declare const QueueCard: (props: QueueCardProps) => unknown;

export interface TicketProps {
  /** The roll in millimetres (default 80). */
  width?: 80 | 58;
  variant?: 'normal' | 'provisional' | 'copy';
  clinic: string;
  branch: string;
  number: string | number;
  /** The doctor with the room, or the room alone. */
  label: string;
  ahead: number;
  eta: string;
  url?: string;
  printedAt: string;
  copyAt?: string;
}
export declare const Ticket: (props: TicketProps) => unknown;

export interface TvColumnProps {
  room: string;
  doctor?: string;
  now?: string | number | null;
  nowLabel?: string;
  next?: (string | number)[];
  delay?: string;
  waiting?: number;
  quiet?: boolean;
}
export declare const TvColumn: (props: TvColumnProps) => unknown;

export interface CallFlashProps {
  call: { id: string; number: string | number; to: string; recall?: boolean } | null;
  queued?: { number: string | number; to: string }[];
  /** Milliseconds on screen (default 8000); null: as long as `call` is given. */
  duration?: number | null;
  /** The bars that move while it is heard. */
  sounds?: boolean;
  /** A sound test: «اختبار», and that it calls nobody. */
  test?: boolean;
}
export declare const CallFlash: (props: CallFlashProps) => unknown;

export interface PairingCodeProps {
  code: string;
  url?: string;
  secondsLeft: number;
  hint?: string;
}
export declare const PairingCode: (props: PairingCodeProps) => unknown;
