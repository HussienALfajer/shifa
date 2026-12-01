// An exception as a row of the list (slice A-04-08 part 1; `A04Exceptions` row "List"; criterion
// 6; gaps 24–28): the dates as its title, the kind's badge, «موعدان تحتاج نقلاً» when bookings of
// the branch wait because of it (A-04-05), «لا تُفتح» for an extra shift inside a leave or closure;
// the doctor (or «كل أطباء الفرع»), what it is (hours, mode, reason) and who added it. The tools
// edit and remove what has not ended (past ones are read only, gap 27); a doctor's own page reads
// the branch's closures only.
import type { RecordListItem } from '@shifa/ui';
import type { ScheduleException } from '../data.ts';
import { dayName, daysBetween, rangeDate, shortDate, todayIn } from '../format.ts';
import { REASON_WORD, type SchedulingText } from '../text.ts';

export const KIND_LOOK = {
  leave: { badge: 'kindLeave', part: 'kindLeavePart', tone: 'warning', icon: 'calendar' },
  extra: { badge: 'kindExtra', part: 'kindExtra', tone: 'success', icon: 'calendar-plus' },
  closure: { badge: 'kindClosure', part: 'kindClosure', tone: 'info', icon: 'buildings' },
} as const;

/** «الثلاثاء 1/12» for one day, «20–24/12 · 5 أيام» for several. */
export function whenText(text: SchedulingText, e: ScheduleException, today: string): string {
  if (e.from === e.to) return `${dayName(e.from)} ${shortDate(e.from, today)}`;
  const days = text('daysCount', { count: daysBetween(e.from, e.to) });
  return `${rangeDate(e.from, e.to, today)} · ${days}`;
}

const shownEnd = (t: string) => (t === '24:00' ? '00:00' : t);

/** «يوم كامل · سفر», «11:00–13:00 · مؤتمر», «17:00–21:00 · بأرقام الدور، 25». */
export function whatText(text: SchedulingText, e: ScheduleException): string {
  const hours =
    e.startTime && e.endTime
      ? `${e.startTime}–${shownEnd(e.endTime)}`
      : e.from === e.to
        ? text('wholeDay')
        : '';
  let detail = '';
  if (e.kind === 'extra') {
    detail =
      e.mode === 'queue'
        ? text('extraQueue', { capacity: e.capacity ?? 0 })
        : e.stepMinutes === null
          ? text('extraSlotWeek')
          : text('extraSlot', { step: e.stepMinutes });
  } else if (e.reasonKey === 'other' && e.reasonText) detail = e.reasonText;
  else if (e.reasonKey) detail = text(REASON_WORD[e.reasonKey] ?? 'reasonOther');
  return [hours, detail].filter((x) => x !== '').join(' · ');
}

export function whoText(text: SchedulingText, e: ScheduleException): string {
  return e.kind === 'closure' ? text('allDoctors') : (e.doctorName ?? '');
}

export function byText(
  text: SchedulingText,
  e: ScheduleException,
  today: string,
  timeZone: string,
): string {
  if (e.to < today) return e.kind === 'closure' ? text('endedClosure') : text('ended');
  // The day it was added in the branch's zone, not UTC's.
  const date = shortDate(todayIn(timeZone, Date.parse(e.createdAt)), today);
  return e.createdByName ? text('addedBy', { name: e.createdByName, date }) : date;
}

export interface RowActions {
  edit: (e: ScheduleException) => void;
  remove: (e: ScheduleException) => void;
}

export function rowOf(
  text: SchedulingText,
  e: ScheduleException,
  opts: {
    today: string;
    timeZone: string;
    stack: boolean;
    canEdit: boolean;
    actions: RowActions;
  },
): RecordListItem {
  const look = KIND_LOOK[e.kind];
  const badge = text(e.kind === 'leave' && e.startTime ? look.part : look.badge);
  const date = whenText(text, e, opts.today);
  const details: RecordListItem['details'] = [
    { badge, tone: look.tone },
    ...(e.affectedCount > 0
      ? [{ badge: text('affectedBadge', { count: e.affectedCount }), tone: 'danger' as const }]
      : []),
    ...(e.inactive ? [{ badge: text('inactiveBadge'), tone: 'neutral' as const }] : []),
    ...(e.removedAt ? [{ badge: text('removedBadge'), tone: 'neutral' as const }] : []),
  ];
  const cells = [
    { text: whoText(text, e) },
    { text: whatText(text, e) },
    { text: byText(text, e, opts.today, opts.timeZone), kind: 'muted' as const },
  ];
  const past = e.to < opts.today || e.removedAt !== null;
  const tools =
    opts.canEdit && !past
      ? [
          {
            icon: 'pencil' as const,
            label: text('editItem', { kind: badge, date }),
            onClick: () => {
              opts.actions.edit(e);
            },
          },
          {
            icon: 'trash' as const,
            label: text('removeItem', { kind: badge, date }),
            onClick: () => {
              opts.actions.remove(e);
            },
          },
        ]
      : undefined;
  const base = { id: e.id, title: date, icon: look.icon, ...(past ? { dim: true } : {}) };
  if (opts.stack) {
    return {
      ...base,
      details: [...details, { text: cells[0]?.text ?? '' }, { text: cells[1]?.text ?? '' }],
      ...(tools ? { tools } : {}),
    };
  }
  return { ...base, details, cells, ...(tools ? { tools } : {}) };
}
