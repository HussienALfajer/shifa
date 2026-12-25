// How a notice reads (slice A-09-06; drawing `A09Bell`): its tone, its words, when it came and where it
// leads. Pure: the clock is given.
import type { IconName, NoticeTone } from '@shifa/ui';
import { DEFAULT_ZONE } from '../../appointments/book/use-booking.ts';
import { wallClock } from '../../appointments/time.ts';
import type { Notice } from '../reception-data.ts';
import { type MessagingText, momentOf } from '../text.ts';

const LOOK: Record<Notice['kind'], [NoticeTone, IconName]> = {
  cancel_request: ['warning', 'x-circle'],
  unclear_reply: ['info', 'info'],
  late_reply: ['warning', 'x-circle'],
  tasks_due: ['warning', 'clock'],
  whatsapp_paused: ['danger', 'warning'],
  whatsapp_unlinked: ['danger', 'warning'],
  whatsapp_unseen: ['warning', 'phone'],
  online_booking: ['info', 'calendar-plus'],
  booking_request: ['warning', 'clock'],
  online_move: ['info', 'calendar'],
  online_cancel: ['info', 'x-circle'],
  verification_decided: ['info', 'check-circle'],
  licence_ending: ['warning', 'clock'],
};

const ABOUT = {
  cancel_request: ['bellCancel', 'bellCancelMany'],
  unclear_reply: ['bellUnclear', 'bellUnclearMany'],
  late_reply: ['bellLate', 'bellLateMany'],
  online_booking: ['bellBooked', 'bellBookedMany'],
  booking_request: ['bellRequest', 'bellRequestMany'],
  online_move: ['bellMoved', 'bellMovedMany'],
  online_cancel: ['bellCancelled', 'bellCancelledMany'],
} as const;

export type NoticePlace =
  | 'appointment'
  | 'queue'
  | 'tasks'
  | 'whatsapp'
  | 'requests'
  | 'calendar'
  | 'verification';

/** Where several of a kind are seen together. */
const TOGETHER = {
  cancel_request: ['queue', 'bellOpenQueue'],
  unclear_reply: ['queue', 'bellOpenQueue'],
  late_reply: ['queue', 'bellOpenQueue'],
  online_booking: ['calendar', 'bellOpenCalendar'],
  booking_request: ['requests', 'bellOpenRequests'],
  online_move: ['calendar', 'bellOpenCalendar'],
  online_cancel: ['calendar', 'bellOpenCalendar'],
} as const;

export interface NoticeWords {
  tone: NoticeTone;
  icon: IconName;
  title: string;
  detail: string | undefined;
  place: NoticePlace;
  link: string;
}

export function noticeWords(text: MessagingText, notice: Notice, now: number): NoticeWords {
  const { kind, count, subject, handledBy } = notice;
  const [tone, icon] = LOOK[kind];
  if (kind === 'tasks_due') {
    const soonest = subject?.startsAt ?? null;
    return {
      tone,
      icon,
      title: text('bellTasks', { count }),
      detail:
        soonest === null
          ? undefined
          : text('bellTasksSoonest', { time: wallClock(soonest, DEFAULT_ZONE) }),
      place: 'tasks',
      link: text('openList'),
    };
  }
  if (kind === 'whatsapp_paused' || kind === 'whatsapp_unlinked' || kind === 'whatsapp_unseen') {
    const [title, detail] = {
      whatsapp_paused: ['bellPaused', 'bellPausedText'] as const,
      whatsapp_unlinked: ['bellUnlinked', 'bellUnlinkedText'] as const,
      whatsapp_unseen: ['bellUnseen', 'bellUnseenText'] as const,
    }[kind];
    return {
      tone,
      icon,
      title: text(title),
      detail: text(detail),
      place: 'whatsapp',
      link: text('bellOpenWhatsapp'),
    };
  }
  if (kind === 'verification_decided' || kind === 'licence_ending') {
    const ending = kind === 'licence_ending';
    return {
      tone,
      icon,
      title: text(ending ? 'bellLicence' : 'bellVerified'),
      detail: text(ending ? 'bellLicenceText' : 'bellVerifiedText'),
      place: 'verification',
      link: text('bellOpenVerification'),
    };
  }
  const [one, many] = ABOUT[kind];
  const [together, togetherLink] = TOGETHER[kind];
  const alone = subject !== null && subject.appointmentId !== null;
  const doctor = subject?.doctorName ?? null;
  const startsAt = subject?.startsAt ?? null;
  const about =
    startsAt === null
      ? undefined
      : doctor === null
        ? momentOf(text, startsAt, now)
        : text('bellWith', { when: momentOf(text, startsAt, now), doctor });
  // A request is answered on its page, alone or not.
  const opens = alone && kind !== 'booking_request';
  return {
    tone: handledBy === null ? tone : 'info',
    icon: handledBy === null ? icon : 'check',
    title: alone
      ? text(one, { name: subject.patientName ?? text('nameHidden') })
      : text(many, { count }),
    detail: handledBy === null ? about : text('bellHandled', { name: handledBy }),
    place: opens ? 'appointment' : together,
    link: text(opens ? 'bellOpenAppointment' : togetherLink),
  };
}

const HOUR_MS = 60 * 60_000;

/** «قبل 6 دقائق» within the hour, then «اليوم 08:12», «أمس 13:40». */
export function noticeAt(text: MessagingText, at: string, now: number): string {
  const ago = now - Date.parse(at);
  return ago < HOUR_MS
    ? text('bellMinutes', { count: Math.max(0, Math.floor(ago / 60_000)) })
    : momentOf(text, at, now);
}
