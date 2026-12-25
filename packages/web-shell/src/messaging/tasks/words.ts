// How a waiting message reads (slice A-09-06; drawing `A09Tasks`): what it is about, why it did not go
// by itself, when it is and how far, and the day it stands under. Pure: the clock is given.
import type { MessagingKey } from '@shifa/i18n';
import type { BadgeTone, IconName } from '@shifa/ui';
import type { AppointmentText } from '../../appointments/text.ts';
import { longDay } from '../../appointments/text.ts';
import { addDays, dayIn, dayMonth, wallClock } from '../../appointments/time.ts';
import { refusalText } from '../parts.tsx';
import type { Task } from '../reception-data.ts';
import type { MessagingText } from '../text.ts';

export const EVENT_WORD = {
  booked: 'tasksEventBooked',
  moved: 'tasksEventMoved',
  cancelled: 'tasksEventCancelled',
  reminder: 'tasksEventReminder',
  reminder_soon: 'tasksEventReminder',
  delay: 'tasksEventDelay',
  delay_cleared: 'tasksEventDelayCleared',
  follow_up: 'tasksEventFollowUp',
  installment: 'tasksEventInstallment',
  request_accepted: 'tasksEventRequestAccepted',
  request_declined: 'tasksEventRequestDeclined',
  request_unanswered: 'tasksEventRequestUnanswered',
} as const satisfies Record<Task['event'], MessagingKey>;

const WHY: Record<Task['reason'], [MessagingKey, BadgeTone, IconName]> = {
  no_opt_in: ['tasksWhyNoOptIn', 'neutral', 'minus'],
  opted_out: ['tasksWhyOptedOut', 'warning', 'warning'],
  failed: ['tasksWhyFailed', 'danger', 'x-circle'],
  maybe_sent: ['tasksWhyMaybe', 'warning', 'warning'],
  whatsapp_stopped: ['tasksWhyStopped', 'warning', 'warning'],
  too_late: ['tasksWhyTooLate', 'warning', 'warning'],
  no_reply: ['tasksWhyNoReply', 'info', 'clock'],
};

/** Who stopped the messages after the task was made is told by phone, whatever it was made for. */
export function whyOf(text: MessagingText, task: Pick<Task, 'reason' | 'callOnly'>) {
  const stopped = task.callOnly && !['too_late', 'no_reply'].includes(task.reason);
  const [key, tone, icon] = WHY[stopped ? 'opted_out' : task.reason];
  return { text: text(key), tone, icon };
}

/** Why a command on a row changed nothing. */
export function refusedWords(text: MessagingText, code: string, who: string | undefined): string {
  if (code === 'taken') {
    return who === undefined ? text('tasksTakenPlain') : text('tasksTaken', { name: who });
  }
  return code === 'task_closed' ? text('tasksClosed') : refusalText(text, code);
}

const MINUTE = 60_000;

/** «بعد 48 د», «بعد ساعتين», «غدًا», «بعد 3 أيام», «فات منذ يومين». */
export function dayLeft(text: MessagingText, date: string, today: string): string {
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  if (days === 0) return text('leftToday');
  if (days === 1) return text('leftTomorrow');
  return days < 0 ? text('leftOverdue', { count: -days }) : text('leftDays', { count: days });
}

function timeLeft(text: MessagingText, at: string, zone: string, now: number): string {
  const today = dayIn(now, zone);
  const day = dayIn(at, zone);
  if (day > today) return dayLeft(text, day, today);
  const minutes = Math.floor((Date.parse(at) - now) / MINUTE);
  if (minutes < 0) return text('leftPast');
  if (minutes === 0) return text('leftNow');
  if (minutes < 60) return text('leftMinutes', { count: minutes });
  // Never more than there is: down to the half hour.
  const count = Math.floor(minutes / 60);
  return text(minutes % 60 >= 30 ? 'leftHoursHalf' : 'leftHours', { count });
}

export interface TaskWhen {
  /** The appointment's day, or the day it is due. */
  day: string;
  /** «11:30», or «24/12» for a day alone. */
  time: string;
  left: string;
}

export function whenOf(text: MessagingText, task: Task, zone: string, now: number): TaskWhen {
  const at = task.appointment?.startsAt ?? task.closesAt;
  if (task.appointment === null && task.dueDate !== null) {
    const { dueDate: day } = task;
    return { day, time: dayMonth(day), left: dayLeft(text, day, dayIn(now, zone)) };
  }
  return { day: dayIn(at, zone), time: wallClock(at, zone), left: timeLeft(text, at, zone, now) };
}

/** «اليوم · الأربعاء 23 كانون الأول». */
export function dayTitle(
  text: MessagingText,
  days: AppointmentText,
  day: string,
  today: string,
): string {
  const long = longDay(days, day);
  if (day === today) return text('dayToday', { day: long });
  return day === addDays(today, 1) ? text('dayTomorrow', { day: long }) : long;
}

/** The rows under their days, in the server's order. */
export function byDay<T>(rows: readonly T[], dayOf: (row: T) => string): [string, T[]][] {
  const days = new Map<string, T[]>();
  for (const row of rows) {
    const day = dayOf(row);
    const known = days.get(day);
    if (known) known.push(row);
    else days.set(day, [row]);
  }
  return [...days];
}
