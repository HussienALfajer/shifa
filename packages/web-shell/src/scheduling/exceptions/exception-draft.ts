// The exception form's draft (slice A-04-08 part 1; `A04Exceptions`; criteria 6, 26, 27, 30):
// a leave (whole days or hours of one day), an extra shift (one day, by time or by number) or a
// branch closure (whole days, a reason, «أخرى» with a text of up to 80 letters); «غياب طارئ
// اليوم» is a leave from now to the day's end. Checked on the client with the server's rules
// (`range`, `capacity_range`) before the preview and the save.
import type { CreateExceptionRequest, ExceptionKind, ScheduleException } from '../data.ts';

export const LEAVE_REASONS = ['travel', 'sick', 'personal', 'conference', 'other'] as const;
export const CLOSURE_REASONS = ['holiday', 'power', 'maintenance', 'other'] as const;
export const REASON_TEXT_MAX = 80;
const DAYS_MAX = 366;

export type Span = 'days' | 'part';

export interface ExceptionDraft {
  kind: ExceptionKind;
  memberId: string | null;
  span: Span;
  from: string;
  to: string;
  startTime: string | null;
  endTime: string | null;
  mode: 'slot' | 'queue';
  /** null: the step of the doctor's week in this branch (the server resolves it). */
  stepMinutes: number | null;
  capacity: number | null;
  reasonKey: string | null;
  reasonText: string;
  /** «غياب طارئ اليوم» (criterion 27): a leave from now to the day's end. */
  emergency: boolean;
}

export type DraftField =
  | 'memberId'
  | 'from'
  | 'to'
  | 'startTime'
  | 'endTime'
  | 'capacity'
  | 'reasonText';

const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** Time Input stops at 23:59: `00:00` as an end is the day's end, sent `24:00`. */
const endOf = (t: string) => (t === '00:00' ? 1440 : minutesOf(t));
const sentEnd = (t: string | null) => (t === '00:00' ? '24:00' : t);
const shownEnd = (t: string | null) => (t === '24:00' ? '00:00' : t);

export function newDraft(
  kind: ExceptionKind,
  today: string,
  memberId: string | null,
  step: number | null,
): ExceptionDraft {
  return {
    kind,
    memberId: kind === 'closure' ? null : memberId,
    span: 'days',
    from: today,
    to: today,
    startTime: kind === 'extra' ? '17:00' : null,
    endTime: kind === 'extra' ? '20:00' : null,
    mode: 'slot',
    stepMinutes: step,
    capacity: null,
    reasonKey: kind === 'leave' ? 'travel' : kind === 'closure' ? 'holiday' : null,
    reasonText: '',
    emergency: false,
  };
}

/** From now (to the 5 minutes before) to the day's end, today, reason «مرض». */
export function emergencyDraft(
  today: string,
  now: string,
  memberId: string | null,
): ExceptionDraft {
  const m = Math.floor(minutesOf(now) / 5) * 5;
  const start = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return {
    ...newDraft('leave', today, memberId, 15),
    span: 'part',
    startTime: start,
    endTime: '00:00',
    reasonKey: 'sick',
    emergency: true,
  };
}

/** An item as a draft, to edit (the kind, doctor and branch stay). */
export function draftFrom(item: ScheduleException, step: number | null): ExceptionDraft {
  return {
    kind: item.kind,
    memberId: item.memberId,
    span: item.startTime === null ? 'days' : 'part',
    from: item.from,
    to: item.to,
    startTime: item.startTime,
    endTime: shownEnd(item.endTime),
    mode: item.mode ?? 'slot',
    stepMinutes: item.stepMinutes ?? step,
    // `step` null keeps an inherited step inherited.
    capacity: item.capacity,
    reasonKey: item.reasonKey,
    reasonText: item.reasonText ?? '',
    emergency: false,
  };
}

const timed = (d: ExceptionDraft) =>
  d.kind === 'extra' || (d.kind === 'leave' && d.span === 'part');

/** The rules of the kind, field by field (the server answers the same with `range`). */
export function checkDraft(d: ExceptionDraft): Map<DraftField, string> {
  const found = new Map<DraftField, string>();
  if (d.kind !== 'closure' && d.memberId === null) found.set('memberId', 'required');
  const to = timed(d) ? d.from : d.to;
  const days = (Date.parse(to) - Date.parse(d.from)) / 86_400_000;
  if (to < d.from || days >= DAYS_MAX) found.set('to', 'range');
  if (timed(d)) {
    if (d.startTime === null) found.set('startTime', 'required');
    if (d.endTime === null) found.set('endTime', 'required');
    if (d.startTime !== null && d.endTime !== null && endOf(d.endTime) <= minutesOf(d.startTime)) {
      found.set('endTime', 'range');
    }
  }
  if (d.kind === 'extra' && d.mode === 'queue') {
    const c = d.capacity;
    if (c === null || c < 1 || c > 300) found.set('capacity', 'capacity_range');
  }
  if (d.kind === 'closure' && d.reasonKey === 'other') {
    const text = d.reasonText.trim();
    if (text.length === 0) found.set('reasonText', 'required');
    else if (text.length > REASON_TEXT_MAX) found.set('reasonText', 'range');
  }
  return found;
}

/** The fields shared by the add, the preview and the edit. */
function fieldsOf(d: ExceptionDraft) {
  const isTimed = timed(d);
  const extra = d.kind === 'extra';
  return {
    from: d.from,
    to: isTimed ? d.from : d.to,
    startTime: isTimed ? d.startTime : null,
    endTime: isTimed ? sentEnd(d.endTime) : null,
    mode: extra ? d.mode : null,
    stepMinutes: extra && d.mode === 'slot' ? d.stepMinutes : null,
    capacity: extra && d.mode === 'queue' ? d.capacity : null,
    reasonKey: extra ? null : d.reasonKey,
    reasonText: d.kind === 'closure' && d.reasonKey === 'other' ? d.reasonText.trim() : null,
  };
}

export const createBody = (d: ExceptionDraft, branchId: string): CreateExceptionRequest => ({
  branchId,
  kind: d.kind,
  memberId: d.kind === 'closure' ? null : d.memberId,
  ...fieldsOf(d),
});

export const updateBody = (d: ExceptionDraft, expectedUpdatedAt: string) => ({
  ...fieldsOf(d),
  expectedUpdatedAt,
});

/** A server path (`to`, `startTime`) as the form's field. */
export function fieldOf(path: string): DraftField | null {
  // The API names the request part first (`body.to`).
  const head = path.replace(/^(body|query|params)\./, '').split('.')[0] ?? '';
  const known: DraftField[] = [
    'memberId',
    'from',
    'to',
    'startTime',
    'endTime',
    'capacity',
    'reasonText',
  ];
  return (known as string[]).includes(head) ? (head as DraftField) : null;
}
