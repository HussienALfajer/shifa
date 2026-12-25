// How a sent or waiting message reads in «الرسائل» (slice A-09-06; drawing `A09Messages`): what it is
// about, by which way and when, what became of it and why. Pure: the clock is given. A message that
// waits for a member is never said to be sent.
import type { MessagingKey } from '@shifa/i18n';
import type { MessageStateKind } from '@shifa/ui';
import { joined } from '../../appointments/text.ts';
import { dayIn, dayMonth, wallClock } from '../../appointments/time.ts';
import type { MessageHead } from '../reception-data.ts';
import { type MessagingText, momentOf } from '../text.ts';
import type { MessageHistory } from './data.ts';

const ABOUT = {
  booked: 'messagesBookedOf',
  moved: 'messagesMovedOf',
  cancelled: 'messagesCancelledOf',
  reminder: 'messagesReminderOf',
  reminder_soon: 'messagesSoonOf',
  delay: 'messagesDelayOf',
  delay_cleared: 'messagesDelayClearedOf',
  follow_up: 'messagesFollowUpOf',
  installment: 'messagesInstallmentOf',
  // A-11a: the clinic's answer to an online request, or none in time.
  request_accepted: 'messagesRequestAcceptedOf',
  request_declined: 'messagesRequestDeclinedOf',
  request_unanswered: 'messagesRequestUnansweredOf',
} as const satisfies Record<MessageHead['event'], MessagingKey>;

const WHY: Record<NonNullable<MessageHead['reason']>, MessagingKey> = {
  no_opt_in: 'historyNoOptIn',
  opted_out: 'historyOptedOut',
  failed: 'historyFailed',
  maybe_sent: 'historyMaybe',
  whatsapp_stopped: 'historyWhatsappStopped',
  too_late: 'historyTooLate',
  no_reply: 'historyNoReply',
  changed: 'historyChanged',
  expired: 'historyExpired',
  event_off: 'historyEventOff',
  replaced: 'historyReplaced',
  settled: 'historySettled',
  clinic_suspended: 'historySuspended',
  told_at_booking: 'historyToldAtBooking',
  dismissed: 'historyDismissed',
};

/** With a member, who has not sent it yet: the server keeps why beside `manual`. */
export const waitsForMember = (m: Pick<MessageHead, 'state' | 'reason'>) =>
  m.state === 'manual' && m.reason !== null;

export function stateOf(m: Pick<MessageHead, 'state' | 'reason'>): MessageStateKind {
  if (!waitsForMember(m)) return m.state;
  return m.reason === 'failed' ? 'failed' : 'waiting';
}

/** «تذكير بموعد 24/12 10:15». */
export function aboutOf(text: MessagingText, m: MessageHead, zone: string): string {
  const { subjectAt, dueDate } = m;
  const when =
    subjectAt === null
      ? dueDate === null
        ? ''
        : dayMonth(dueDate)
      : `${dayMonth(dayIn(subjectAt, zone))} ${wallClock(subjectAt, zone)}`;
  return text(ABOUT[m.event], { when }).trim();
}

function wayOf(text: MessagingText, m: MessageHead): string {
  if (m.state === 'called') {
    return m.byName === null ? text('messagesCallPlain') : text('messagesCall', { name: m.byName });
  }
  if (m.state === 'manual' && !waitsForMember(m)) {
    return m.byName === null
      ? text('messagesManualPlain')
      : text('messagesManual', { name: m.byName });
  }
  if (m.channel === 'whatsapp') return text('messagesWhatsapp');
  if (m.channel === 'push') return text('messagesPush');
  return m.channel === 'inbox' ? text('messagesInbox') : '';
}

/** Whether the phone turned the messages on. */
export type OptInState = MessageHistory['optIn']['state'];

/** «واتساب · اليوم 10:15», «تخرج اليوم 10:20». */
export function lineOf(text: MessagingText, m: MessageHead, now: number, on: OptInState): string {
  // No hour is promised for what WhatsApp will not carry.
  if (m.state === 'waiting' && on !== 'on') return '';
  const when =
    m.state === 'waiting' && m.dueAt !== null
      ? text('messagesDue', { when: momentOf(text, m.dueAt, now) })
      : momentOf(text, m.at, now);
  return joined(wayOf(text, m), when);
}

export function whyOf(text: MessagingText, m: MessageHead, on: OptInState): string | null {
  if (m.reason !== null) return text(WHY[m.reason]);
  if (m.state !== 'waiting') return null;
  if (on === 'on') return text('historyWaiting');
  return text(on === 'never' ? 'historyNeverWaits' : 'historyStoppedWaits');
}

/** Shown while there is one that says something: not of what never left, nor of a call. */
export const hasText = (m: Pick<MessageHead, 'state'>) =>
  m.state !== 'dropped' && m.state !== 'called';

const RESENT = ['reminder', 'moved', 'cancelled'] as const;
export type Resendable = (typeof RESENT)[number];

/**
 * What this row offers to send again: the newest message of its event, when it did not go and no
 * member has it, while the appointment still says the same. The server decides again.
 */
export function resendOf(
  m: MessageHead,
  items: readonly MessageHead[],
  appointment: { status: string; startsAt: string },
  now: number,
): Resendable | null {
  const event = RESENT.find((e) => e === m.event);
  if (event === undefined || !['dropped', 'failed', 'maybe'].includes(m.state)) return null;
  if (items.find((i) => i.event === m.event)?.id !== m.id) return null;
  if (Date.parse(appointment.startsAt) <= now) return null;
  const { status } = appointment;
  const stillTrue =
    event === 'cancelled' ? status === 'cancelled' : status === 'booked' || status === 'confirmed';
  return stillTrue ? event : null;
}
