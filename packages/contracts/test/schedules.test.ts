// A-04-03 contracts (criteria 4, 26–28): the week a save sends. The shift rules answer their
// reason at the shift's path: an end up to 24:00, `after_midnight` past it, `end_before_start`,
// `shorter_than_step` for a slot shift shorter than the step, `capacity_range` for a queue shift
// outside 1–300 (or a slot shift with a capacity), `overlap_same_day` for a later shift of the
// same day; touching shifts are fine. Steps 5, 10, 15, 20, 30; the cap 0–10.
import { describe, expect, it } from 'vitest';
import {
  ErrorCode,
  minutesOf,
  SetScheduleRequest,
  timeOf,
  ValidationIssueReason,
  type WeeklyShift,
} from '../src/index.ts';

const BRANCH = '8a7b6c5d-4e3f-4a1b-9c8d-7e6f5a4b3c2d';

const slot = (weekday: number, start: string, end: string): WeeklyShift => ({
  weekday,
  start,
  end,
  mode: 'slot',
  capacity: null,
});

function body(shifts: unknown[], extra: Record<string, unknown> = {}) {
  return {
    branchId: BRANCH,
    stepMinutes: 15,
    overbookLimit: 2,
    effectiveUntil: null,
    expectedUpdatedAt: null,
    shifts,
    ...extra,
  };
}

/** `[path, reason]` of each issue a body raises. */
function reasons(input: unknown): [string, unknown][] {
  const parsed = SetScheduleRequest.safeParse(input);
  if (parsed.success) return [];
  return parsed.error.issues.map((i) => [
    i.path.join('.'),
    (i as { params?: { reason?: unknown } }).params?.reason,
  ]);
}

describe('SetScheduleRequest', () => {
  it('accepts several shifts a day in both modes, touching, up to 24:00', () => {
    const shifts = [
      slot(0, '09:00', '13:00'),
      slot(0, '13:00', '14:00'),
      { weekday: 0, start: '17:00', end: '24:00', mode: 'queue', capacity: 300 },
    ];
    expect(SetScheduleRequest.safeParse(body(shifts)).success).toBe(true);
  });

  it('names each shift rule with its reason and path', () => {
    expect(reasons(body([slot(1, '22:00', '24:30')]))).toEqual([
      ['shifts.0.end', 'after_midnight'],
    ]);
    expect(reasons(body([slot(1, '24:00', '24:30')]))).toEqual([
      ['shifts.0.start', 'after_midnight'],
    ]);
    expect(reasons(body([slot(1, '12:00', '12:00')]))).toEqual([
      ['shifts.0.end', 'end_before_start'],
    ]);
    expect(reasons(body([slot(1, '12:00', '12:10')]))).toEqual([
      ['shifts.0.end', 'shorter_than_step'],
    ]);
    expect(reasons(body([{ ...slot(1, '09:00', '12:00'), capacity: 5 }]))).toEqual([
      ['shifts.0.capacity', 'capacity_range'],
    ]);
    expect(reasons(body([{ ...slot(1, '09:00', '12:00'), mode: 'queue', capacity: 301 }]))).toEqual(
      [['shifts.0.capacity', 'capacity_range']],
    );
    expect(reasons(body([slot(1, '09:00', '12:00'), slot(1, '11:00', '13:00')]))).toEqual([
      ['shifts.1.start', 'overlap_same_day'],
    ]);
    // Another weekday is no overlap.
    expect(reasons(body([slot(1, '09:00', '12:00'), slot(2, '11:00', '13:00')]))).toEqual([]);
  });

  it('keeps the steps and the cap in range', () => {
    for (const stepMinutes of [5, 10, 15, 20, 30]) {
      const ok = body([slot(0, '09:00', '12:00')], { stepMinutes });
      expect(SetScheduleRequest.safeParse(ok).success, String(stepMinutes)).toBe(true);
    }
    for (const extra of [{ stepMinutes: 25 }, { overbookLimit: 11 }, { overbookLimit: -1 }]) {
      const bad = body([slot(0, '09:00', '12:00')], extra);
      expect(SetScheduleRequest.safeParse(bad).success, JSON.stringify(extra)).toBe(false);
    }
  });

  it('every reason and code the hours routes answer is catalogued', () => {
    for (const reason of [
      'overlap_same_day',
      'end_before_start',
      'after_midnight',
      'shorter_than_step',
      'capacity_range',
      'effective_date',
      'range',
    ]) {
      expect(ValidationIssueReason.options, reason).toContain(reason);
    }
    for (const code of ['shift_overlap', 'exception_overlap', 'exception_past', 'stale']) {
      expect(ErrorCode.options, code).toContain(code);
    }
  });

  it('converts wall-clock times and minutes', () => {
    expect(minutesOf('09:30')).toBe(570);
    expect(timeOf(1440)).toBe('24:00');
    expect(timeOf(65)).toBe('01:05');
  });
});
