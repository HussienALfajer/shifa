// The screen-to-API contract check of A-04-08 part 1 (slice step 1): every row of `A04Hours` and
// `A04Exceptions` against the built routes' contracts. Each row: the route exists with its method
// and path, the fixture answers the screens draw from parse with the route's response schema, and
// the bodies the screens send parse with its request schema. The e2e journeys prove the same rows
// against the real backend.
import {
  CreateScheduleExceptionRequest,
  ExceptionPreview,
  ResolvedShiftList,
  Schedule,
  ScheduleDoctorList,
  ScheduleException,
  ScheduleExceptionList,
  SchedulePreview,
  SetScheduleRequest,
  schedulingExceptionsCreate,
  schedulingExceptionsList,
  schedulingExceptionsPreview,
  schedulingExceptionsRemove,
  schedulingExceptionsUpdate,
  schedulingScheduleGet,
  schedulingSchedulePendingCancel,
  schedulingSchedulePreview,
  schedulingScheduleSet,
  schedulingSchedulesList,
  schedulingShifts,
  UpdateScheduleExceptionRequest,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import {
  createBody,
  emergencyDraft,
  newDraft,
  updateBody,
} from '../src/scheduling/exceptions/exception-draft.ts';
import { draftOf, fromTemplate, requestOf } from '../src/scheduling/hours/week-draft.ts';
import {
  BRANCH,
  day,
  doctors,
  exception,
  MONA,
  SAMER,
  schedule,
  TODAY,
  UNSET,
} from './a04s-support.ts';

const route = (c: { method: string; path: string }) => `${c.method} ${c.path}`;

describe('A04Hours rows', () => {
  it('Doctor list: GET /scheduling/schedules answers the list the screen draws', () => {
    expect(route(schedulingSchedulesList)).toBe('GET /scheduling/schedules');
    expect(ScheduleDoctorList.safeParse(doctors()).success).toBe(true);
  });

  it('A doctor’s week: GET /scheduling/schedules/:id with current, pending, temporary, other branches', () => {
    expect(route(schedulingScheduleGet)).toBe('GET /scheduling/schedules/:id');
    expect(Schedule.safeParse(schedule()).success).toBe(true);
    expect(Schedule.safeParse(schedule(UNSET)).success).toBe(true);
    const temporary = { effectiveFrom: day(60), effectiveUntil: day(90), shifts: [] };
    expect(Schedule.safeParse(schedule({ temporary })).success).toBe(true);
  });

  it('Bookings affected: POST …/:id/preview takes the save body and answers the count', () => {
    expect(route(schedulingSchedulePreview)).toBe('POST /scheduling/schedules/:id/preview');
    expect(SchedulePreview.safeParse({ affectedCount: 3, firstDates: [day(6)] }).success).toBe(
      true,
    );
  });

  it('Save: PUT /scheduling/schedules/:id takes the body the editor sends', () => {
    expect(route(schedulingScheduleSet)).toBe('PUT /scheduling/schedules/:id');
    const s = schedule();
    const body = requestOf(draftOf(s, s.current, TODAY), BRANCH, s.updatedAt);
    expect(SetScheduleRequest.safeParse(body).success).toBe(true);
    // Before the first save the stamp is null; a template fills the week.
    const unset = schedule({ ...UNSET, memberId: MONA.memberId });
    const first = requestOf(
      fromTemplate(draftOf(unset, null, TODAY), 'eveningQueue'),
      BRANCH,
      null,
    );
    expect(SetScheduleRequest.safeParse(first).success).toBe(true);
    expect(Schedule.safeParse({ ...s, movedToNeedsMoving: 3 }).success).toBe(true);
  });

  it('A shift ending at midnight is sent as 24:00 (typed 00:00)', () => {
    const s = schedule({
      current: {
        effectiveFrom: '2026-09-01',
        effectiveUntil: null,
        shifts: [{ weekday: 2, start: '20:00', end: '24:00', mode: 'queue', capacity: 20 }],
      },
    });
    const draft = draftOf(s, s.current, TODAY);
    expect(draft.shifts[0]?.end).toBe('00:00');
    const body = requestOf(draft, BRANCH, s.updatedAt);
    expect(body.shifts[0]?.end).toBe('24:00');
    expect(SetScheduleRequest.safeParse(body).success).toBe(true);
  });

  it('Cancel the scheduled change: DELETE …/:id/pending', () => {
    expect(route(schedulingSchedulePendingCancel)).toBe('DELETE /scheduling/schedules/:id/pending');
  });

  it('The doctor’s resolved shifts: GET /scheduling/shifts', () => {
    expect(route(schedulingShifts)).toBe('GET /scheduling/shifts');
    expect(ResolvedShiftList.safeParse({ timeZone: 'Asia/Damascus', shifts: [] }).success).toBe(
      true,
    );
  });
});

describe('A04Exceptions rows', () => {
  it('List: GET /scheduling/exceptions answers items by date', () => {
    expect(route(schedulingExceptionsList)).toBe('GET /scheduling/exceptions');
    const list = {
      timeZone: 'Asia/Damascus',
      items: [
        exception(1, { affectedCount: 2 }),
        exception(2, { removedAt: TODAY + 'T09:00:00.000Z' }),
      ],
      total: 2,
    };
    expect(ScheduleExceptionList.safeParse(list).success).toBe(true);
  });

  it('Impact before saving: POST /scheduling/exceptions/preview takes the create body', () => {
    expect(route(schedulingExceptionsPreview)).toBe('POST /scheduling/exceptions/preview');
    expect(
      ExceptionPreview.safeParse({
        affectedCount: 1,
        items: [
          {
            appointmentId: SAMER.memberId,
            start: `${day(1)}T08:00:00.000Z`,
            number: null,
            patient: { displayName: 'س' },
            type: { name: 'مراجعة' },
          },
        ],
        inactive: false,
      }).success,
    ).toBe(true);
  });

  it('Add: the bodies of a leave, part leave, extra shift, closure and emergency parse', () => {
    expect(route(schedulingExceptionsCreate)).toBe('POST /scheduling/exceptions');
    const leave = newDraft('leave', day(1), SAMER.memberId, 15);
    const part = { ...leave, span: 'part' as const, startTime: '11:00', endTime: '13:00' };
    const extra = newDraft('extra', day(4), SAMER.memberId, 15);
    const queue = { ...extra, mode: 'queue' as const, capacity: 25 };
    const closure = { ...newDraft('closure', day(5), null, 15), to: day(7) };
    const other = { ...closure, reasonKey: 'other', reasonText: 'تعقيم العيادة' };
    const emergency = emergencyDraft(TODAY, '10:43', SAMER.memberId);
    for (const d of [leave, part, extra, queue, closure, other, emergency]) {
      const parsed = CreateScheduleExceptionRequest.safeParse(createBody(d, BRANCH));
      expect(parsed.success, d.kind).toBe(true);
    }
    expect(emergency.startTime).toBe('10:40');
    expect(createBody(emergency, BRANCH).endTime).toBe('24:00');
    expect(ScheduleException.safeParse({ ...exception(3), movedToNeedsMoving: 2 }).success).toBe(
      true,
    );
  });

  it('Edit, remove: PATCH and DELETE /scheduling/exceptions/:id', () => {
    expect(route(schedulingExceptionsUpdate)).toBe('PATCH /scheduling/exceptions/:id');
    expect(route(schedulingExceptionsRemove)).toBe('DELETE /scheduling/exceptions/:id');
    const item = exception(1);
    const body = updateBody(newDraft('leave', day(2), BRANCH, 15), item.updatedAt);
    expect(UpdateScheduleExceptionRequest.safeParse(body).success).toBe(true);
    const removed = { ...item, removedAt: item.updatedAt, returnedFromNeedsMoving: 2 };
    expect(ScheduleException.safeParse(removed).success).toBe(true);
  });
});
