// The data QueueCard shows (A-05-01, sheet A05SheetQueueCard).
import type { ReactNode } from 'react';
import type { BadgeTone } from '../badge/badge.tsx';

export type QueueMark =
  /** «طارئ: إصابة»: moved to the front with a reason; the row gets a danger line. */
  | { kind: 'urgent'; reason?: string | undefined }
  /** «بدون موعد». */
  | { kind: 'walk-in' }
  /** «فوق السعة»: a queue number past the shift's capacity. */
  | { kind: 'over-capacity' }
  /** «متأخر عن موعده»: arrived more than 10 minutes late, placed by arrival. */
  | { kind: 'late' }
  /** «لم يحضر 3 مرات»: the patient's no-show count. */
  | { kind: 'no-shows'; count: number }
  /** «بانتظار المزامنة»: changed offline, not yet on the server (improvement 11). */
  | { kind: 'pending-sync' }
  /** «تنتظر منذ 48 د»; added by the card from `waitedMinutes` too. */
  | { kind: 'long-wait'; minutes: number }
  /** «لم يحضر · تلقائيًا 14:00» on a booked row that left as a no-show. */
  | { kind: 'no-show'; auto?: string | undefined }
  /** «طلب إلغاء»: the patient answered a reminder so, and a person decides (A-09-06). */
  | { kind: 'cancel-requested' }
  /** «رد غير محدد»: an answer that was neither word. */
  | { kind: 'unclear-reply' }
  /** «مؤكد · واتساب»: confirmed by the patient's own answer. */
  | { kind: 'confirmed-whatsapp' }
  /** «سجّل وصوله بنفسه 11:28»: by the code on the waiting-room screen (A-11b-06). */
  | { kind: 'self-arrived'; at: string }
  /** «ويب», «تطبيق»: booked by the patient online (A-11a-05). */
  | { kind: 'online'; source: 'web' | 'app' }
  /** «ملف مشابه»: the chart the booking made looks like another one. */
  | { kind: 'similar' }
  /** «ينتظر موافقتك»: a request nobody answered; the row then has no «حضر». */
  | { kind: 'awaiting-approval' };

/** A row menu's actions, as `onRowAction` receives them. */
export type QueueRowAction = 'call' | 'urgent' | 'move' | 'skip' | 'ticket' | 'no-show';
/** The card menu's actions, as `onCardAction` receives them. */
export type QueueCardAction = 'walk-in' | 'delay' | 'back-to-waiting' | 'print';

/**
 * Shows «العلامات الحيوية» on the patient (`onVitals`), for a member who records them, on a read
 * only card too; `taken` adds «قيست العلامات» (A-07-12).
 */
export type QueueVitals = 'due' | 'taken';

export interface QueueWaitingEntry {
  id: string;
  /** The queue number («13», or a provisional «م17» offline). */
  number: string | number;
  name: string;
  file?: string | undefined;
  /** The visit type («مراجعة»). */
  type?: string | undefined;
  /** The arrival as the screen says it («حضر 10:12 · موعده 10:00»). */
  arrival?: string | undefined;
  /** "HH:mm", shown as «~10:45»: never a promise. */
  eta?: string | undefined;
  /** Minutes since arrival; 45 or more adds the long-wait mark. */
  waitedMinutes?: number | undefined;
  marks?: readonly QueueMark[] | undefined;
  vitals?: QueueVitals | undefined;
}

export interface QueueBookedEntry {
  id: string;
  /** The appointment time ("HH:mm", or «~11:12» for a queue number). */
  time: string;
  /** Shown in the pill instead of the time (a booked queue number). */
  number?: string | number | undefined;
  name: string;
  file?: string | undefined;
  type?: string | undefined;
  /** Left as a no-show (by hand, or automatically at a time): the row offers the undo. */
  noShow?: { auto?: string | undefined } | undefined;
  marks?: readonly QueueMark[] | undefined;
}

export interface QueueInRoom {
  /** What `onVitals` receives; needed with `vitals`. */
  id?: string | undefined;
  vitals?: QueueVitals | undefined;
  number: string | number;
  name: string;
  /** «مراجعة · في الغرفة منذ 10:31 (9 د)». */
  detail?: string | undefined;
  /** How many times the number was called again. */
  recallCount?: number | undefined;
}

export interface QueueRoomOption {
  value: string;
  label: string;
}

export interface QueueCardProps {
  /** «د. سامر حداد»: the heading and the card's name. */
  doctor: string;
  /** The avatar's name (default: the doctor without «د.»). */
  avatarName?: string | undefined;
  /** «09:00–13:00 · بالوقت». */
  shift: string;
  /** «العيادة 3». */
  room: string;
  waitingCount?: number | undefined;
  /** A state badge in the head («تبدأ 11:00», «انتهت الفترة»). */
  badge?: { label: string; tone: BadgeTone } | undefined;
  /** The delay line («متأخر 15 د · تأخّر في البدء · سُجّل 10:05»); also edges the card. */
  delay?: string | undefined;
  inRoom?: QueueInRoom | undefined;
  /** Said when nobody is in the room («الغرفة فارغة.»). */
  roomEmpty?: string | undefined;
  /** Under who is in the room: a CallConfirm when nobody confirmed that the call was heard. */
  callNotice?: ReactNode;
  /** In the server's order; the first is called next. */
  waiting: readonly QueueWaitingEntry[];
  /** Below a cut list («و5 آخرون»). */
  more?: string | undefined;
  /** Said when nobody waits («لا أحد في الانتظار الآن.»). */
  waitingEmpty?: string | undefined;
  /** Today's booked patients not arrived yet, and the no-shows. */
  booked?: readonly QueueBookedEntry[] | undefined;
  /** Replaces «لم يحضروا بعد · N». */
  bookedTitle?: string | undefined;
  done: number;
  noShow: number;
  /** At the footer's end («آخر نداء 10:31»). */
  footnote?: string | undefined;
  /** The shift has ended: no calls, no menus; the undo of a no-show stays. */
  ended?: boolean | undefined;
  /** No control at all (accounting, a support session). */
  readOnly?: boolean | undefined;
  /** «التالي» waits for the server. */
  busy?: boolean | undefined;
  /** The board's key for this card's «التالي» («F1»), announced on the button. */
  shortcut?: string | undefined;
  /** The rooms of the branch, chosen in the card menu («الغرفة اليوم»). */
  rooms?: readonly QueueRoomOption[] | undefined;
  roomValue?: string | undefined;
  onRoomChange?: ((value: string) => void) | undefined;
  onNext?: (() => void) | undefined;
  onRecall?: (() => void) | undefined;
  onEditDelay?: (() => void) | undefined;
  onArrive?: ((id: string) => void) | undefined;
  onUndoNoShow?: ((id: string) => void) | undefined;
  /** Shows «لم يصل» on a waiting patient who recorded their own arrival (`self-arrived`). */
  onNotHere?: ((id: string) => void) | undefined;
  onRowAction?: ((action: QueueRowAction, id: string) => void) | undefined;
  onCardAction?: ((action: QueueCardAction) => void) | undefined;
  onVitals?: ((id: string) => void) | undefined;
  /** The doctor's heading level (default 3: the board's h1, a section h2, then the cards). */
  headingLevel?: 2 | 3 | 4 | undefined;
  className?: string | undefined;
}
