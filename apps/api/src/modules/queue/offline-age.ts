// How old an offline command is, and which day it belongs to (spec A-05 criterion 22's edge case
// "after midnight"; audit SCH-02, BIL-2). The device's time is the only record of when reception
// made a change, and its clock may be slow, dead or ahead: the upload says what the device's clock
// shows as it sends (`sentAt`), so each command's time is moved by the measured difference first.
// * money taken or given (`issue_invoice`, `pay`, `deposit`, `refund`) and a chart registered:
//   accepted up to `maxAgeDays`, then `rejected` `too_old`;
// * a queue change: applied within `queueMaxAgeHours`; after that its day is over and it is the
//   conflict `not_today`, never applied.
import { OFFLINE_COMMAND_RULES, type OfflineCommandType } from '@shifa/contracts';

/** A difference below this is the request's own way to the server, not a wrong clock. */
const CLOCK_TOLERANCE_MS = 2 * 60_000;

/** What happened outside the queue's day: money in the drawer, a chart registered. */
const KEPT_LONGER: ReadonlySet<OfflineCommandType> = new Set([
  'register_patient',
  'issue_invoice',
  'pay',
  'deposit',
  'refund',
]);

/** How far the device's clock is behind the server's (negative: ahead); 0 when not told. */
export function clockOffset(sentAt: string | undefined, now: Date): number {
  if (sentAt === undefined) return 0;
  const offset = now.getTime() - Date.parse(sentAt);
  return Math.abs(offset) <= CLOCK_TOLERANCE_MS ? 0 : offset;
}

/** The device's time by the server's clock, never later than now. */
export function correctedTime(deviceTime: string, offset: number, now: Date): string {
  if (offset === 0) return deviceTime;
  return new Date(Math.min(Date.parse(deviceTime) + offset, now.getTime())).toISOString();
}

/** The moment that decides the command's day (a later one counts as now), or why it is too old. */
export function dayOf(
  type: OfflineCommandType,
  deviceTime: string,
  now: Date,
): Date | 'not_today' | 'too_old' {
  const at = new Date(deviceTime);
  const age = now.getTime() - at.getTime();
  if (age <= 0) return now;
  if (KEPT_LONGER.has(type)) {
    return age > OFFLINE_COMMAND_RULES.maxAgeDays * 86_400_000 ? 'too_old' : at;
  }
  return age > OFFLINE_COMMAND_RULES.queueMaxAgeHours * 3_600_000 ? 'not_today' : at;
}
