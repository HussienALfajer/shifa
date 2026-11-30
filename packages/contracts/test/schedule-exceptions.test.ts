// A-04-03 contracts (criterion 30): the shape of a leave, an extra shift and a closure. Dates in
// order and at most a year; hours only on one day; an extra shift on one date with its times and
// mode (`capacity_range` for a queue without a capacity); reason keys per kind; a closure's
// «أخرى» needs a short text, the other keys none; a closure names no doctor.
import { describe, expect, it } from 'vitest';
import { CreateScheduleExceptionRequest, exceptionIssues } from '../src/index.ts';

const BRANCH = '8a7b6c5d-4e3f-4a1b-9c8d-7e6f5a4b3c2d';
const DOCTOR = '3c1d9e2a-7b4f-4a8e-9c6d-1e2f3a4b5c6d';

const base = {
  branchId: BRANCH,
  memberId: DOCTOR,
  from: '2026-12-05',
  to: '2026-12-05',
  startTime: null,
  endTime: null,
  mode: null,
  stepMinutes: null,
  capacity: null,
  reasonKey: null,
  reasonText: null,
};

const ok = (body: Record<string, unknown>) =>
  CreateScheduleExceptionRequest.safeParse({ ...base, ...body }).success;

function reasons(body: Record<string, unknown>): unknown[] {
  const parsed = CreateScheduleExceptionRequest.safeParse({ ...base, ...body });
  if (parsed.success) return [];
  return parsed.error.issues.map((i) => (i as { params?: { reason?: unknown } }).params?.reason);
}

describe('CreateScheduleExceptionRequest', () => {
  it('accepts each kind in its shape', () => {
    expect(ok({ kind: 'leave', reasonKey: 'travel', to: '2026-12-09' })).toBe(true);
    expect(ok({ kind: 'leave', reasonKey: 'sick', startTime: '10:00', endTime: '12:00' })).toBe(
      true,
    );
    expect(ok({ kind: 'extra', startTime: '17:00', endTime: '24:00', mode: 'slot' })).toBe(true);
    expect(
      ok({ kind: 'extra', startTime: '17:00', endTime: '20:00', mode: 'queue', capacity: 30 }),
    ).toBe(true);
    expect(ok({ kind: 'closure', memberId: null, reasonKey: 'holiday' })).toBe(true);
    expect(
      ok({ kind: 'closure', memberId: null, reasonKey: 'other', reasonText: 'صيانة المولدة' }),
    ).toBe(true);
  });

  it('names the date and time rules `range`', () => {
    expect(reasons({ kind: 'leave', reasonKey: 'travel', to: '2026-12-04' })).toContain('range');
    expect(reasons({ kind: 'leave', reasonKey: 'travel', to: '2027-12-06' })).toContain('range');
    expect(
      reasons({
        kind: 'leave',
        reasonKey: 'travel',
        to: '2026-12-06',
        startTime: '09:00',
        endTime: '10:00',
      }),
    ).toContain('range');
    expect(reasons({ kind: 'extra', mode: 'slot' })).toContain('range');
    expect(
      reasons({ kind: 'extra', startTime: '12:00', endTime: '11:00', mode: 'slot' }),
    ).toContain('range');
    expect(
      reasons({ kind: 'extra', startTime: '09:00', endTime: '10:00', mode: 'queue' }),
    ).toContain('capacity_range');
  });

  it('keeps reason keys and texts to their kind', () => {
    expect(ok({ kind: 'leave', reasonKey: 'holiday' })).toBe(false);
    expect(ok({ kind: 'leave', reasonKey: 'other', reasonText: 'نص' })).toBe(false);
    expect(ok({ kind: 'closure', memberId: null, reasonKey: 'travel' })).toBe(false);
    expect(ok({ kind: 'closure', memberId: null, reasonKey: 'other' })).toBe(false);
    expect(
      ok({ kind: 'closure', memberId: null, reasonKey: 'other', reasonText: 'ن'.repeat(81) }),
    ).toBe(false);
    expect(ok({ kind: 'closure', reasonKey: 'holiday' })).toBe(false);
    expect(ok({ kind: 'leave', memberId: null, reasonKey: 'travel' })).toBe(false);
  });

  it('checks an edit against the stored kind', () => {
    const edit = { ...base, from: '2026-12-05', to: '2026-12-06' };
    expect(exceptionIssues({ ...edit, reasonKey: 'travel' }, 'leave')).toEqual([]);
    expect(
      exceptionIssues({ ...edit, startTime: '09:00', endTime: '10:00', mode: 'slot' }, 'extra'),
    ).toEqual(expect.arrayContaining([{ path: 'to', reason: 'range' }]));
  });
});
