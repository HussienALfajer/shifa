// «الزيارة (اختياري)» (slice A-07-14; drawing `A07Attach`; spec A-07 criteria 2, 22): the chart's visits
// in words, and the one offered first. A visit the member does not read comes without its time and
// doctor: it is today's (A-07-09).
import { dayIn, fullDate, todayIn, wallClock } from '../../appointments/time.ts';
import type { ClinicalText } from '../text.ts';
import type { AttachContext } from './data.ts';
import type { VisitChoice } from './queue-store.ts';

type Item = AttachContext['visits'][number];

export const NO_VISIT = 'none';
export const VISIT_NOW = 'now';

export const isToday = ({ startedAt }: Item, zone: string) =>
  startedAt === null || dayIn(startedAt, zone) === todayIn(zone);

export function visitWords(text: ClinicalText, visit: Item, zone: string): string {
  if (visit.startedAt === null) return text('attachVisitToday');
  const when = isToday(visit, zone)
    ? text('attachVisitTodayAt', { time: wallClock(visit.startedAt, zone) })
    : fullDate(dayIn(visit.startedAt, zone));
  return visit.doctorName === null ? when : `${when} · ${visit.doctorName}`;
}

/** Today's visit when there is one; else the one the patient is in now, if the server is there. */
export function offeredVisit(context: AttachContext | undefined, zone: string): string {
  if (!context) return NO_VISIT;
  return context.visits.find((v) => isToday(v, zone))?.id ?? VISIT_NOW;
}

export const choiceOf = (value: string): VisitChoice =>
  value === NO_VISIT
    ? { kind: 'none' }
    : value === VISIT_NOW
      ? { kind: 'now' }
      : { kind: 'visit', id: value };
