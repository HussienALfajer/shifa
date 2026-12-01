// The week editor's draft (slice A-04-08 part 1; `A04Hours`; criteria 4, 5, 21, 22, 26–29): the
// step, the overbooking cap, the dates and the shifts of seven days, filled from a week the
// server answered, from a template or from another doctor's week (all on the client), and checked
// here first with the reasons the server uses (`overlap_same_day`, `end_before_start`,
// `after_midnight`, `shorter_than_step`, `capacity_range`), so a refusal is seen on its line before
// anything is sent.
import type { Schedule, ScheduleWeek, SetScheduleRequest, WeeklyShift } from '../data.ts';

export const STEPS = [5, 10, 15, 20, 30] as const;
export const DEFAULT_STEP = 15;
export const DEFAULT_OVERBOOK = 2;
export const OVERBOOK_MAX = 10;
export const CAPACITY_MIN = 1;
export const CAPACITY_MAX = 300;
export const DEFAULT_CAPACITY = 30;
const DAY_END = 1440;

export type ShiftReason =
  | 'overlap_same_day'
  | 'end_before_start'
  | 'after_midnight'
  | 'shorter_than_step'
  | 'capacity_range'
  | 'missing_time';

export interface ShiftDraft {
  /** A key of the editor's own: rows keep their focus while others change. */
  key: string;
  weekday: number;
  start: string | null;
  end: string | null;
  mode: 'slot' | 'queue';
  capacity: number | null;
}

export interface WeekDraft {
  stepMinutes: number;
  overbookLimit: number;
  /** «يسري من»: today or later. */
  from: string;
  /** «حتى (اختياري)»: null for the usual week. */
  until: string | null;
  shifts: ShiftDraft[];
}

export interface ShiftProblem {
  field: 'start' | 'end' | 'capacity';
  reason: ShiftReason;
}

let next = 0;
const newKey = () => {
  next += 1;
  return `s${String(next)}`;
};

export const minutes = (time: string): number =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/**
 * An end's minutes: Time Input stops at 23:59, so the day's end is typed and shown as `00:00` and
 * sent as `24:00` (spec edge case "Midnight").
 */
export const endMinutes = (time: string): number => (time === '00:00' ? DAY_END : minutes(time));
const shownEnd = (time: string) => (time === '24:00' ? '00:00' : time);
const sentEnd = (time: string) => (time === '00:00' ? '24:00' : time);

const byTime = (a: ShiftDraft, b: ShiftDraft) =>
  a.weekday - b.weekday || (a.start ?? '').localeCompare(b.start ?? '');

export const shiftsOf = (shifts: readonly WeeklyShift[]): ShiftDraft[] =>
  shifts
    .map((s) => ({
      key: newKey(),
      weekday: s.weekday,
      start: s.start,
      end: shownEnd(s.end),
      mode: s.mode,
      capacity: s.capacity,
    }))
    .sort(byTime);

/** A draft of `week` (or an empty week), dated from today at the earliest. */
export function draftOf(schedule: Schedule, week: ScheduleWeek | null, today: string): WeekDraft {
  const from = week && week.effectiveFrom > today ? week.effectiveFrom : today;
  return {
    stepMinutes: schedule.stepMinutes,
    overbookLimit: schedule.overbookLimit,
    from,
    until: week?.effectiveUntil ?? null,
    shifts: shiftsOf(week?.shifts ?? []),
  };
}

/** A new shift on `weekday`: after the day's last one, or 09:00–13:00 by time. */
export function newShift(draft: WeekDraft, weekday: number): ShiftDraft {
  const last = draft.shifts.filter((s) => s.weekday === weekday && s.end !== null).at(-1);
  const startAt = last?.end ? Math.min(endMinutes(last.end) + 240, DAY_END - 60) : 9 * 60;
  const hhmm = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return last?.end
    ? {
        key: newKey(),
        weekday,
        start: hhmm(startAt),
        end: shownEnd(hhmm(Math.min(startAt + 240, DAY_END))),
        mode: 'queue',
        capacity: DEFAULT_CAPACITY,
      }
    : { key: newKey(), weekday, start: '09:00', end: '13:00', mode: 'slot', capacity: null };
}

export type TemplateName = 'morning' | 'eveningQueue';

/** «صباحي» (Saturday–Thursday 09:00–13:00 by time) or «مسائي بأرقام الدور» (17:00–21:00, 30). */
export function fromTemplate(draft: WeekDraft, name: TemplateName): WeekDraft {
  const days = [0, 1, 2, 3, 4, 5];
  const shifts = days.map(
    (weekday): ShiftDraft =>
      name === 'morning'
        ? { key: newKey(), weekday, start: '09:00', end: '13:00', mode: 'slot', capacity: null }
        : {
            key: newKey(),
            weekday,
            start: '17:00',
            end: '21:00',
            mode: 'queue',
            capacity: DEFAULT_CAPACITY,
          },
  );
  return { ...draft, stepMinutes: DEFAULT_STEP, shifts };
}

/** Another doctor's week in this branch, copied into the draft to edit before saving. */
export function fromOtherDoctor(draft: WeekDraft, other: Schedule): WeekDraft {
  const week = other.current ?? other.pending ?? other.temporary;
  return { ...draft, stepMinutes: other.stepMinutes, shifts: shiftsOf(week?.shifts ?? []) };
}

/** Copies `weekday`'s shifts onto `to` (each day's own shifts replaced; improvement 23). */
export function copyDay(draft: WeekDraft, weekday: number, to: readonly number[]): WeekDraft {
  const source = draft.shifts.filter((s) => s.weekday === weekday);
  const kept = draft.shifts.filter((s) => !to.includes(s.weekday) || s.weekday === weekday);
  const copies = to
    .filter((d) => d !== weekday)
    .flatMap((d) => source.map((s) => ({ ...s, key: newKey(), weekday: d })));
  return { ...draft, shifts: [...kept, ...copies].sort(byTime) };
}

/** The shift rules in the server's order; the first reason per shift, on its field. */
export function checkWeek(draft: WeekDraft): Map<string, ShiftProblem> {
  const found = new Map<string, ShiftProblem>();
  draft.shifts.forEach((shift, i) => {
    if (shift.start === null || shift.end === null) {
      found.set(shift.key, {
        field: shift.start === null ? 'start' : 'end',
        reason: 'missing_time',
      });
      return;
    }
    const start = minutes(shift.start);
    const end = endMinutes(shift.end);
    let problem: ShiftProblem | null = null;
    if (start >= DAY_END) problem = { field: 'start', reason: 'after_midnight' };
    else if (end > DAY_END) problem = { field: 'end', reason: 'after_midnight' };
    else if (end <= start) problem = { field: 'end', reason: 'end_before_start' };
    else if (shift.mode === 'slot' && end - start < draft.stepMinutes) {
      problem = { field: 'end', reason: 'shorter_than_step' };
    }
    const c = shift.capacity;
    if (
      !problem &&
      shift.mode === 'queue' &&
      (c === null || c < CAPACITY_MIN || c > CAPACITY_MAX)
    ) {
      problem = { field: 'capacity', reason: 'capacity_range' };
    }
    const clash = draft.shifts.slice(0, i).some((o) => {
      if (o.weekday !== shift.weekday || o.start === null || o.end === null) return false;
      return minutes(o.start) < end && start < endMinutes(o.end);
    });
    if (!problem && clash) problem = { field: 'start', reason: 'overlap_same_day' };
    if (problem) found.set(shift.key, problem);
  });
  return found;
}

/** The save body (and the preview's): shifts in the draft's order, the server's paths by index. */
export function requestOf(
  draft: WeekDraft,
  branchId: string,
  expectedUpdatedAt: string | null,
): SetScheduleRequest {
  return {
    branchId,
    stepMinutes: draft.stepMinutes,
    overbookLimit: draft.overbookLimit,
    effectiveFrom: draft.from,
    effectiveUntil: draft.until,
    shifts: draft.shifts.map((s) => ({
      weekday: s.weekday,
      start: s.start ?? '00:00',
      end: sentEnd(s.end ?? '00:00'),
      mode: s.mode,
      capacity: s.mode === 'queue' ? s.capacity : null,
    })),
    expectedUpdatedAt,
  };
}

/** A server issue path without its request part (`body.shifts.2.end` → `shifts.2.end`). */
export const fieldPath = (path: string): string => path.replace(/^(body|query|params)\./, '');

/** The shift a server path names (`body.shifts.2.end` → the third shift, `end`). */
export function problemAt(
  draft: WeekDraft,
  path: string,
  reason: string | null,
): [string, ShiftProblem] | null {
  const [head, index, field] = fieldPath(path).split('.');
  const shift = head === 'shifts' ? draft.shifts[Number(index)] : undefined;
  if (!shift) return null;
  const f = field === 'capacity' || field === 'start' ? field : 'end';
  return [shift.key, { field: f, reason: (reason ?? 'end_before_start') as ShiftReason }];
}

/** Days with a shift and the week's minutes (improvement 26). */
export function weekTotals(shifts: readonly ShiftDraft[]): { days: number; minutes: number } {
  const days = new Set<number>();
  let total = 0;
  for (const s of shifts) {
    if (s.start === null || s.end === null) continue;
    const m = endMinutes(s.end) - minutes(s.start);
    if (m <= 0) continue;
    days.add(s.weekday);
    total += m;
  }
  return { days: days.size, minutes: total };
}

/** A slot shift's appointments of one step, or a queue shift's minutes per number. */
export function shiftLoad(shift: ShiftDraft, step: number): number | null {
  if (shift.start === null || shift.end === null) return null;
  const m = endMinutes(shift.end) - minutes(shift.start);
  if (m <= 0) return null;
  if (shift.mode === 'slot') return Math.floor(m / step);
  return shift.capacity && shift.capacity > 0 ? Math.round(m / shift.capacity) : null;
}

/** The draft as a comparable value: unsaved changes show when it differs from the start. */
export const fingerprint = (draft: WeekDraft): string =>
  JSON.stringify({
    ...draft,
    shifts: draft.shifts.map((s) => [s.weekday, s.start, s.end, s.mode, s.capacity]),
  });
