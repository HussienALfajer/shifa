// Slice A-05-14's contract check (screen contract sections «مراجع بدون موعد» and arrival, checked
// against the built API before coding): every answer the walk-in and arrival page tests use
// parses with the contract's own schema, so the screens are tested on what the API sends.
import {
  AddWalkInRequest,
  AddWalkInResult,
  CalendarDay,
  CalendarQueueNumber,
  DuplicateCandidates,
  ErrorBody,
  PatientAppointmentsCard,
  PatientSearchResults,
  QueueWalkInOptions,
  Ticket,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { patientCard, queueDoctor } from './a04-views.ts';
import { at, ticket } from './a05-board-support.ts';
import {
  BRANCH,
  candidate,
  FOLLOW_UP,
  NEW_PHONE,
  options,
  overOptions,
  SAMER,
  searchResult,
  WALKER_ID,
  walkInResult,
} from './a05w-support.ts';

describe('the walk-in’s answers parse with the contracts', () => {
  it('GET /queue/walk-in-options: in a shift now, before, ended, over capacity', () => {
    expect(QueueWalkInOptions.safeParse(options()).success).toBe(true);
    expect(QueueWalkInOptions.safeParse(overOptions()).success).toBe(true);
  });

  it('POST /queue/walk-ins: the body for a chart and for a new one, and the answer', () => {
    const base = {
      commandId: '0f6d4a3e-1b2c-4d5e-8f90-a1b2c3d4e5f6',
      deviceTime: at('10:41'),
      branchId: BRANCH,
      doctorMemberId: SAMER.memberId,
      typeId: FOLLOW_UP.id,
    };
    expect(AddWalkInRequest.safeParse({ ...base, patientId: WALKER_ID }).success).toBe(true);
    const fresh = {
      ...base,
      newPatient: {
        id: '1f6d4a3e-1b2c-4d5e-8f90-a1b2c3d4e5f6',
        givenName: 'اسم',
        familyName: 'كنية',
        fatherName: null,
        contactPhone: NEW_PHONE,
        sex: 'male',
        age: { value: 41, unit: 'years' },
      },
    };
    expect(AddWalkInRequest.safeParse(fresh).success).toBe(true);
    expect(AddWalkInResult.safeParse(walkInResult()).success).toBe(true);
    expect(Ticket.safeParse(ticket(17, { copy: true })).success).toBe(true);
  });

  it('A-03’s search with the no-show count, and the duplicate check', () => {
    const results = { results: [searchResult()], truncated: false, limitedToMyPatients: false };
    expect(PatientSearchResults.safeParse(results).success).toBe(true);
    expect(DuplicateCandidates.safeParse({ candidates: [candidate()] }).success).toBe(true);
  });

  it('the refusals the drawer draws', () => {
    expect(ErrorBody.safeParse({ code: 'no_shift_now', message: 'x' }).success).toBe(true);
    expect(ErrorBody.safeParse({ code: 'possible_duplicate', message: 'x' }).success).toBe(true);
  });
});

describe('the arrival’s answers parse with the contracts', () => {
  it('the day list’s queue numbers carry status, source and arrival', () => {
    const doctor = queueDoctor();
    const number = doctor.queues[0]?.numbers[0];
    expect(number).toMatchObject({ status: 'booked', source: 'phone', arrivedAt: null });
    const day = {
      timeZone: 'Asia/Damascus',
      date: '2026-12-03',
      today: true,
      scope: 'all',
      doctors: [doctor],
      holds: [],
      rooms: [],
      closure: null,
      needsMovingCount: 0,
      hasAnySchedule: true,
    };
    expect(CalendarDay.safeParse(day).success).toBe(true);
    // The schema names them (a number without them is refused).
    expect(CalendarQueueNumber.safeParse({ ...number, status: undefined }).success).toBe(false);
    expect(Object.keys(CalendarQueueNumber.shape)).toEqual(
      expect.arrayContaining(['status', 'source', 'arrivedAt']),
    );
  });

  it('the chart card carries the no-show count', () => {
    expect(PatientAppointmentsCard.safeParse(patientCard({ noShowCount: 2 })).success).toBe(true);
    const bare = { ...patientCard(), noShowCount: undefined };
    expect(PatientAppointmentsCard.safeParse(bare).success).toBe(false);
  });
});
