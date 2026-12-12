// A-04-02 (spec A-04 criteria 1–3, 21–24; screen contract rows of `A04Types`, `A04Rooms`,
// `A04BranchZone`): the shapes of the zone, rooms and appointment types. A zone the runtime does
// not know fails with the `time_zone` reason; the booking palette is eight keys; durations,
// buffers and names keep their ranges; a type's doctors are `null` (all) or a non-empty list.
import { describe, expect, it } from 'vitest';
import {
  AppointmentType,
  BOOKING_COLOURS,
  BookingColour,
  Branch,
  CreateAppointmentTypeRequest,
  CreateBranchRequest,
  CreateRoomRequest,
  ErrorCode,
  IanaTimeZone,
  isIanaTimeZone,
  Room,
  RoomKind,
  RoomListQuery,
  RoomOrderRequest,
  SchedulingArchiveRequest,
  StarterSetRequest,
  schedulingRoomsList,
  schedulingTypesStarter,
  UpdateAppointmentTypeRequest,
  UpdateBranchRequest,
  UpdateRoomRequest,
  ValidationIssue,
} from '../src/index.ts';

const STAMP = '2026-12-05T06:00:00.000Z';
const ID = '6f1b6b1e-1c1a-4c35-9f0d-2a1d4d0c9a11';

describe('IANA time zones', () => {
  it('accepts zones the runtime knows, UTC included', () => {
    for (const zone of ['Asia/Damascus', 'Europe/Berlin', 'America/Santiago', 'UTC']) {
      expect(isIanaTimeZone(zone), zone).toBe(true);
      expect(IanaTimeZone.safeParse(zone).success, zone).toBe(true);
    }
  });

  it('refuses unknown or malformed names with the reason `time_zone`', () => {
    for (const zone of ['Asia/Aleppo', 'damascus', '', '+03:00', 'Asia/Damascus '.repeat(10)]) {
      expect(isIanaTimeZone(zone), zone).toBe(false);
      const parsed = IanaTimeZone.safeParse(zone);
      expect(parsed.success, zone).toBe(false);
    }
    const parsed = UpdateBranchRequest.safeParse({ timeZone: 'Mars/Olympus' });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0]).toMatchObject({
      path: ['timeZone'],
      params: { reason: 'time_zone' },
    });
  });

  it('a validation issue may carry a reason key', () => {
    expect(
      ValidationIssue.parse({ path: 'body.timeZone', code: 'custom', reason: 'time_zone' }),
    ).toEqual({ path: 'body.timeZone', code: 'custom', reason: 'time_zone' });
    expect(
      ValidationIssue.safeParse({ path: 'body', code: 'custom', reason: 'nope' }).success,
    ).toBe(false);
  });
});

describe('branch zone and stamp', () => {
  it('a branch carries its zone and its last save', () => {
    const shape = Branch.shape;
    expect(Object.keys(shape)).toEqual(expect.arrayContaining(['timeZone', 'updatedAt']));
  });

  it('the form may send a zone on create and edit, and expectedUpdatedAt on edit', () => {
    expect(CreateBranchRequest.parse({ name: 'فرع', timeZone: 'Asia/Damascus' })).toMatchObject({
      timeZone: 'Asia/Damascus',
    });
    expect(
      UpdateBranchRequest.parse({ timeZone: 'Europe/Berlin', expectedUpdatedAt: STAMP }),
    ).toEqual({ timeZone: 'Europe/Berlin', expectedUpdatedAt: STAMP });
    expect(UpdateBranchRequest.parse({ name: 'فرع' })).toEqual({ name: 'فرع' });
  });
});

describe('rooms', () => {
  it('kinds are room, chair and device', () => {
    expect(RoomKind.options).toEqual(['room', 'chair', 'device']);
  });

  it('a name is 1 to 60 characters, not only spaces', () => {
    expect(
      CreateRoomRequest.safeParse({ branchId: ID, name: 'كرسي 1', kind: 'chair' }).success,
    ).toBe(true);
    expect(CreateRoomRequest.safeParse({ branchId: ID, name: '   ', kind: 'room' }).success).toBe(
      false,
    );
    expect(
      CreateRoomRequest.safeParse({ branchId: ID, name: 'غ'.repeat(61), kind: 'room' }).success,
    ).toBe(false);
    expect(CreateRoomRequest.safeParse({ branchId: ID, name: 'غرفة', kind: 'bed' }).success).toBe(
      false,
    );
  });

  it('edits and archives send expectedUpdatedAt', () => {
    expect(UpdateRoomRequest.safeParse({ name: 'غرفة' }).success).toBe(false);
    expect(UpdateRoomRequest.safeParse({ name: 'غرفة', expectedUpdatedAt: STAMP }).success).toBe(
      true,
    );
    expect(SchedulingArchiveRequest.safeParse({}).success).toBe(false);
    expect(SchedulingArchiveRequest.safeParse({ expectedUpdatedAt: STAMP }).success).toBe(true);
  });

  it('the list takes a branch and whether archived rooms are shown (false by default)', () => {
    expect(RoomListQuery.parse({ branchId: ID })).toEqual({ branchId: ID, archived: false });
    expect(RoomListQuery.parse({ branchId: ID, archived: 'true' })).toEqual({
      branchId: ID,
      archived: true,
    });
    expect(RoomListQuery.safeParse({}).success).toBe(false);
    expect(schedulingRoomsList.path).toBe('/scheduling/rooms');
  });

  it('the order names the branch and every active room once', () => {
    expect(RoomOrderRequest.safeParse({ branchId: ID, ids: [ID] }).success).toBe(true);
    expect(RoomOrderRequest.safeParse({ branchId: ID, ids: ['x'] }).success).toBe(false);
  });

  it('a room in an answer', () => {
    expect(
      Room.parse({
        id: ID,
        branchId: ID,
        name: 'كرسي 1',
        kind: 'chair',
        order: 0,
        typeNames: ['حشوة'],
        // A-04-05: today's and future bookings.
        todayCount: 2,
        futureCount: 9,
        archivedAt: null,
        updatedAt: STAMP,
      }),
    ).toMatchObject({ kind: 'chair', order: 0 });
  });
});

describe('appointment types', () => {
  const body = {
    name: 'استشارة جديدة',
    durationMinutes: 20,
    bufferMinutes: 5,
    colour: 'teal',
    doctorIds: null,
    roomIds: [],
  };

  it('the booking palette is eight keys (criterion 21)', () => {
    expect(BOOKING_COLOURS).toEqual([
      'teal',
      'blue',
      'indigo',
      'plum',
      'rose',
      'amber',
      'olive',
      'slate',
    ]);
    expect(BookingColour.options).toEqual([...BOOKING_COLOURS]);
  });

  it('duration 5–240, buffer 0–60, a palette colour', () => {
    expect(CreateAppointmentTypeRequest.safeParse(body).success).toBe(true);
    for (const bad of [
      { durationMinutes: 4 },
      { durationMinutes: 241 },
      { durationMinutes: 12.5 },
      { bufferMinutes: -1 },
      { bufferMinutes: 61 },
      { colour: 'red' },
      { name: '' },
      { name: 'ن'.repeat(61) },
      { doctorIds: [] },
    ]) {
      expect(
        CreateAppointmentTypeRequest.safeParse({ ...body, ...bad }).success,
        JSON.stringify(bad),
      ).toBe(false);
    }
  });

  it('doctors: null for all, or a list; rooms: a list, empty for none', () => {
    expect(CreateAppointmentTypeRequest.parse({ ...body, doctorIds: [ID] }).doctorIds).toEqual([
      ID,
    ]);
    expect(CreateAppointmentTypeRequest.parse(body).doctorIds).toBeNull();
  });

  it('an edit sends expectedUpdatedAt and any of the fields', () => {
    expect(UpdateAppointmentTypeRequest.safeParse({ durationMinutes: 30 }).success).toBe(false);
    expect(
      UpdateAppointmentTypeRequest.safeParse({ durationMinutes: 30, expectedUpdatedAt: STAMP })
        .success,
    ).toBe(true);
  });

  it('starter sets per specialty (improvement 32)', () => {
    expect(StarterSetRequest.safeParse({ set: 'dental' }).success).toBe(true);
    expect(StarterSetRequest.safeParse({ set: 'cardiology' }).success).toBe(false);
    expect(schedulingTypesStarter.path).toBe('/scheduling/appointment-types/starter');
  });

  it('a type in an answer', () => {
    expect(
      AppointmentType.parse({
        id: ID,
        name: 'حشوة',
        durationMinutes: 45,
        bufferMinutes: 10,
        colour: 'blue',
        doctorIds: null,
        doctorNames: [],
        roomIds: [ID],
        roomNames: ['كرسي 1'],
        roomBranchIds: [ID],
        // A-04-05: the type's use.
        usedCount: 12,
        lastUsedAt: STAMP,
        futureCount: 3,
        archivedAt: null,
        updatedAt: STAMP,
        // A-06-04a: the service a visit of the type starts with.
        defaultServiceId: null,
      }),
    ).toMatchObject({ colour: 'blue' });
  });
});

describe('error codes', () => {
  it('the codes the scheduling routes answer are catalogued', () => {
    for (const code of [
      'name_taken',
      'types_exist',
      'already_archived',
      'not_archived',
      'order_changed',
      'stale',
    ]) {
      expect(ErrorCode.options, code).toContain(code);
    }
  });
});
