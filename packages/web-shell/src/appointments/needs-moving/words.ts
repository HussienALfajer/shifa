// The words of a row of «مواعيد تحتاج نقلاً» (slice A-04-07 part 3; `A04NeedsMoving`): the cause
// with its detail and when it was added («إجازة الطبيب · أُضيف 30/11», «أُرشفت الغرفة: غرفة 1 ·
// …»; a closure's reason key in words, other text as typed), the appointment's day and time or
// number, and the nearest free time «الخميس 03/12 · 10:00», all in the branch zone.
import type { AppointmentsKey } from '@shifa/i18n';
import type { NeedsMovingItem } from '../data.ts';
import { type AppointmentText, CAUSE_WORD, joined, shortDay } from '../text.ts';
import { dayIn, dayMonth, wallClock } from '../time.ts';

const CLOSURE_WORD: Record<string, AppointmentsKey> = {
  holiday: 'closureHoliday',
  power: 'closurePower',
  maintenance: 'closureMaintenance',
};

/** A closure's reason: its key in words, or the text the clinic typed. */
export function reasonWord(text: AppointmentText, reason: string | null): string | null {
  if (reason === null) return null;
  const key = CLOSURE_WORD[reason];
  return key === undefined ? reason : text(key);
}

export function causeLine(text: AppointmentText, item: NeedsMovingItem, zone: string): string {
  const cause = text(CAUSE_WORD[item.cause]);
  const date = dayMonth(dayIn(item.causeAt, zone));
  const detail = reasonWord(text, item.causeDetail);
  return detail === null
    ? text('nmAdded', { cause, date })
    : text('nmAddedDetail', { cause, detail, date });
}

export function whenOf(text: AppointmentText, item: NeedsMovingItem, zone: string): string {
  const day = shortDay(text, dayIn(item.start, zone));
  return item.queue
    ? joined(day, text('queueNumber', { number: item.queue.number }))
    : joined(day, wallClock(item.start, zone));
}

export const nearestWhen = (text: AppointmentText, start: string, zone: string) =>
  joined(shortDay(text, dayIn(start, zone)), wallClock(start, zone));
