// The client-only rules of A-04-08 part 1 (criteria 21, 22, 26, 27, 28): the week's shift checks
// with the server's reasons, templates, copying a day, another doctor's week, the totals; the
// exception form's checks; the official holidays with their estimated dates; the emergency leave.
import { describe, expect, it } from 'vitest';
import {
  checkDraft,
  emergencyDraft,
  newDraft,
} from '../src/scheduling/exceptions/exception-draft.ts';
import { upcomingHolidays } from '../src/scheduling/exceptions/holidays.ts';
import {
  checkWeek,
  copyDay,
  draftOf,
  fromOtherDoctor,
  fromTemplate,
  newShift,
  problemAt,
  shiftLoad,
  type WeekDraft,
  weekTotals,
} from '../src/scheduling/hours/week-draft.ts';
import { MONA, schedule, TODAY, UNSET } from './a04s-support.ts';

const empty = (): WeekDraft => draftOf(schedule(UNSET), null, TODAY);
const reasons = (d: WeekDraft) => [...checkWeek(d).values()].map((p) => `${p.field}:${p.reason}`);

describe('the week’s shift rules (criterion 28)', () => {
  it('a usual week passes', () => {
    const s = schedule();
    expect(checkWeek(draftOf(s, s.current, TODAY)).size).toBe(0);
  });

  it('two shifts of a day that overlap: overlap_same_day on the later one', () => {
    const d = fromTemplate(empty(), 'morning');
    d.shifts.push({
      ...newShift(d, 3),
      start: '12:00',
      end: '15:00',
      mode: 'slot',
      capacity: null,
    });
    expect(reasons(d)).toEqual(['start:overlap_same_day']);
  });

  it('touching shifts are fine', () => {
    const d = fromTemplate(empty(), 'morning');
    d.shifts.push({
      ...newShift(d, 3),
      start: '13:00',
      end: '15:00',
      mode: 'slot',
      capacity: null,
    });
    expect(checkWeek(d).size).toBe(0);
  });

  it('end before start, shorter than the step, capacity out of range, a missing time', () => {
    const d = empty();
    d.stepMinutes = 30;
    d.shifts = [
      { key: 'a', weekday: 0, start: '13:00', end: '09:00', mode: 'slot', capacity: null },
      { key: 'b', weekday: 1, start: '09:00', end: '09:20', mode: 'slot', capacity: null },
      { key: 'c', weekday: 2, start: '17:00', end: '21:00', mode: 'queue', capacity: 0 },
      { key: 'd', weekday: 3, start: '17:00', end: '21:00', mode: 'queue', capacity: 301 },
      { key: 'e', weekday: 4, start: null, end: '21:00', mode: 'slot', capacity: null },
    ];
    expect(reasons(d)).toEqual([
      'end:end_before_start',
      'end:shorter_than_step',
      'capacity:capacity_range',
      'capacity:capacity_range',
      'start:missing_time',
    ]);
  });

  it('a shift may end at midnight (00:00 as the end), never after', () => {
    const d = empty();
    d.shifts = [
      { key: 'a', weekday: 0, start: '20:00', end: '00:00', mode: 'slot', capacity: null },
    ];
    expect(checkWeek(d).size).toBe(0);
  });

  it('a server issue path lands on its shift', () => {
    const d = fromTemplate(empty(), 'morning');
    const at = problemAt(d, 'body.shifts.2.end', 'shorter_than_step');
    expect(at?.[0]).toBe(d.shifts[2]?.key);
    expect(at?.[1]).toEqual({ field: 'end', reason: 'shorter_than_step' });
    expect(problemAt(d, 'body.effectiveFrom', 'effective_date')).toBeNull();
  });
});

describe('starting a week and copying (improvements 23, 24; criteria 21, 22)', () => {
  it('«صباحي»: Saturday to Thursday 09:00–13:00 by time, every 15 minutes', () => {
    const d = fromTemplate(empty(), 'morning');
    expect(d.stepMinutes).toBe(15);
    expect(d.shifts.map((s) => [s.weekday, s.start, s.end, s.mode])).toEqual(
      [0, 1, 2, 3, 4, 5].map((w) => [w, '09:00', '13:00', 'slot']),
    );
  });

  it('«مسائي بأرقام الدور»: 17:00–21:00, 30 numbers', () => {
    const d = fromTemplate(empty(), 'eveningQueue');
    expect(d.shifts.every((s) => s.mode === 'queue' && s.capacity === 30 && s.weekday !== 6)).toBe(
      true,
    );
  });

  it('another doctor’s week is copied with its step, to edit before saving', () => {
    const d = fromOtherDoctor(empty(), schedule({ stepMinutes: 20 }));
    expect(d.stepMinutes).toBe(20);
    expect(d.shifts).toHaveLength(8);
  });

  it('copying a day replaces the chosen days’ shifts and keeps the rest', () => {
    const s = schedule();
    const d = copyDay(draftOf(s, s.current, TODAY), 2, [0, 6]);
    const of = (w: number) => d.shifts.filter((x) => x.weekday === w).map((x) => x.mode);
    expect(of(0)).toEqual(['slot', 'queue']);
    expect(of(6)).toEqual(['slot', 'queue']);
    expect(of(1)).toEqual(['slot']);
    expect(new Set(d.shifts.map((x) => x.key)).size).toBe(d.shifts.length);
  });

  it('a new shift follows the day’s last one as a queue evening', () => {
    const d = fromTemplate(empty(), 'morning');
    const next = newShift(d, 0);
    expect([next.start, next.end, next.mode]).toEqual(['17:00', '21:00', 'queue']);
    expect(newShift(empty(), 6)).toMatchObject({ start: '09:00', end: '13:00', mode: 'slot' });
  });
});

describe('the week’s numbers (improvement 26)', () => {
  it('days and hours of the week; slots of a time shift; minutes per number of a queue shift', () => {
    const s = schedule();
    const d = draftOf(s, s.current, TODAY);
    expect(weekTotals(d.shifts)).toEqual({ days: 6, minutes: 32 * 60 });
    const morning = d.shifts[0];
    const evening = d.shifts.find((x) => x.mode === 'queue');
    expect(morning && shiftLoad(morning, 15)).toBe(16);
    expect(evening && shiftLoad(evening, 15)).toBe(8);
  });

  it('a draft never starts before today', () => {
    const s = schedule();
    expect(draftOf(s, s.current, TODAY).from).toBe(TODAY);
    expect(draftOf(schedule({ memberId: MONA.memberId }), null, TODAY).until).toBeNull();
  });
});

describe('exceptions on the client (criteria 26, 27, 30)', () => {
  it('a leave of whole days passes; hours of one day need both times, end after start', () => {
    const leave = newDraft('leave', TODAY, MONA.memberId, 15);
    expect(checkDraft(leave).size).toBe(0);
    const part = { ...leave, span: 'part' as const, startTime: '13:00', endTime: '11:00' };
    expect([...checkDraft(part).entries()]).toEqual([['endTime', 'range']]);
  });

  it('a closure «أخرى» needs a text of at most 80 letters; a doctor’s leave needs a doctor', () => {
    const closure = { ...newDraft('closure', TODAY, null, 15), reasonKey: 'other' };
    expect(checkDraft(closure).get('reasonText')).toBe('required');
    expect(checkDraft({ ...closure, reasonText: 'ب'.repeat(81) }).get('reasonText')).toBe('range');
    expect(checkDraft(newDraft('leave', TODAY, null, 15)).get('memberId')).toBe('required');
  });

  it('a queue extra shift needs a capacity from 1 to 300', () => {
    const extra = { ...newDraft('extra', TODAY, MONA.memberId, 15), mode: 'queue' as const };
    expect(checkDraft(extra).get('capacity')).toBe('capacity_range');
    expect(checkDraft({ ...extra, capacity: 25 }).size).toBe(0);
  });

  it('«غياب طارئ اليوم»: a leave from now (to five minutes) to the day’s end, reason «مرض»', () => {
    const d = emergencyDraft(TODAY, '11:07', MONA.memberId);
    expect([d.kind, d.span, d.from, d.to, d.startTime, d.endTime, d.reasonKey]).toEqual([
      'leave',
      'part',
      TODAY,
      TODAY,
      '11:05',
      '00:00',
      'sick',
    ]);
    expect(d.emergency).toBe(true);
  });

  it('official holidays: the next ones from today, moon-sighting dates estimated', () => {
    const next = upcomingHolidays('2027-03-01');
    expect(next.map((h) => [h.from, h.estimated])).toEqual([
      ['2027-03-10', true],
      ['2027-03-18', false],
      ['2027-03-21', false],
    ]);
    expect(next[0]?.to).toBe('2027-03-12');
    expect(upcomingHolidays('2026-12-01', 1)[0]?.from).toBe('2026-12-08');
  });
});
