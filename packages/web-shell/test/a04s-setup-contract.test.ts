// The screen-to-API contract check of A-04-08 part 2 (slice step 1): every row of `A04Types`,
// `A04Rooms` and `A04BranchZone` against the built routes' contracts. Each row: the route exists
// with its method and path, the fixture answers the screens draw from parse with the route's
// response schema, and the bodies the screens send parse with its request schema. The e2e journey
// proves the same rows against the real backend.
import {
  AppointmentType,
  AppointmentTypeList,
  AppointmentTypePreview,
  Branch,
  BranchList,
  branchesList,
  branchesTimeZonePreview,
  branchesUpdate,
  CreateAppointmentTypeRequest,
  CreateRoomRequest,
  Room,
  RoomArchivePreview,
  RoomList,
  RoomOrderRequest,
  SchedulingArchiveRequest,
  StarterSetRequest,
  schedulingRoomArchivePreview,
  schedulingRoomsArchive,
  schedulingRoomsCreate,
  schedulingRoomsList,
  schedulingRoomsOrder,
  schedulingRoomsRestore,
  schedulingRoomsUpdate,
  schedulingTypePreview,
  schedulingTypesArchive,
  schedulingTypesCreate,
  schedulingTypesList,
  schedulingTypesRestore,
  schedulingTypesStarter,
  schedulingTypesUpdate,
  TimeZonePreview,
  TimeZonePreviewRequest,
  TypePreviewRequest,
  UpdateAppointmentTypeRequest,
  UpdateBranchRequest,
  UpdateRoomRequest,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { createRoomBody, orderBody, updateRoomBody } from '../src/scheduling/rooms/room-draft.ts';
import {
  createTypeBody,
  limitsRemoved,
  newTypeDraft,
  typeDraftOf,
  updateTypeBody,
} from '../src/scheduling/types/type-draft.ts';
import { zoneChange } from '../src/scheduling/zones.ts';
import {
  ARCHIVED_ROOM,
  ARCHIVED_TYPE,
  branch,
  COUNTS,
  OTHER_ROOMS,
  ROOMS,
  TYPES,
} from './a04s-setup-support.ts';
import { BASEL, BRANCH, ID, OTHER_BRANCH } from './a04s-support.ts';

const route = (c: { method: string; path: string }) => `${c.method} ${c.path}`;
const must = <T>(value: T | undefined): T => {
  if (value === undefined) throw new Error('missing fixture');
  return value;
};

describe('A04Types rows', () => {
  it('Cards: GET /scheduling/appointment-types answers the cards and the counts', () => {
    expect(route(schedulingTypesList)).toBe('GET /scheduling/appointment-types');
    const list = { items: TYPES, counts: { active: 3, archived: 1 } };
    expect(AppointmentTypeList.safeParse(list).success).toBe(true);
    const archived = { items: [ARCHIVED_TYPE], counts: { active: 3, archived: 1 } };
    expect(AppointmentTypeList.safeParse(archived).success).toBe(true);
  });

  it('Starter sets: POST …/starter takes the set and answers the types it added', () => {
    expect(route(schedulingTypesStarter)).toBe('POST /scheduling/appointment-types/starter');
    expect(StarterSetRequest.safeParse({ set: 'dental' }).success).toBe(true);
    expect(
      AppointmentTypeList.safeParse({ items: TYPES, counts: { active: 3, archived: 0 } }),
    ).toMatchObject({ success: true });
  });

  it('Add: POST /scheduling/appointment-types takes the body the form sends', () => {
    expect(route(schedulingTypesCreate)).toBe('POST /scheduling/appointment-types');
    const draft = { ...newTypeDraft(), name: 'قلع سن', durationMinutes: 30, bufferMinutes: 10 };
    expect(CreateAppointmentTypeRequest.safeParse(createTypeBody(draft)).success).toBe(true);
    const some = { ...draft, allDoctors: false, doctorIds: [BASEL.memberId], roomIds: [ID(62)] };
    const body = createTypeBody(some);
    expect(body).toMatchObject({ doctorIds: [BASEL.memberId], roomIds: [ID(62)] });
    expect(CreateAppointmentTypeRequest.safeParse(body).success).toBe(true);
    // «كل الأطباء» is null, never an empty list.
    expect(createTypeBody(draft).doctorIds).toBeNull();
  });

  it('Edit: PATCH …/:id takes only what changed and the stamp; answers the type', () => {
    expect(route(schedulingTypesUpdate)).toBe('PATCH /scheduling/appointment-types/:id');
    const stored = must(TYPES[1]);
    expect(AppointmentType.safeParse(stored).success).toBe(true);
    const body = updateTypeBody({ ...typeDraftOf(stored), durationMinutes: 60 }, stored);
    expect(body).toEqual({ durationMinutes: 60, expectedUpdatedAt: stored.updatedAt });
    expect(UpdateAppointmentTypeRequest.safeParse(body).success).toBe(true);
  });

  it('Limits removed: POST …/:id/preview takes the new doctors and rooms', () => {
    expect(route(schedulingTypePreview)).toBe('POST /scheduling/appointment-types/:id/preview');
    const stored = must(TYPES[1]);
    const fewer = { ...typeDraftOf(stored), doctorIds: [BASEL.memberId] };
    const body = must(limitsRemoved(fewer, stored) ?? undefined);
    expect(TypePreviewRequest.safeParse(body).success).toBe(true);
    // Adding a doctor removes nothing: no preview.
    expect(limitsRemoved(typeDraftOf(stored), stored)).toBeNull();
    const answer = {
      affectedCount: 2,
      byDoctor: [{ memberId: BASEL.memberId, name: BASEL.name, count: 2 }],
      byRoom: [],
    };
    expect(AppointmentTypePreview.safeParse(answer).success).toBe(true);
  });

  it('Archive, restore: POST …/:id/archive and …/restore take the stamp', () => {
    expect(route(schedulingTypesArchive)).toBe('POST /scheduling/appointment-types/:id/archive');
    expect(route(schedulingTypesRestore)).toBe('POST /scheduling/appointment-types/:id/restore');
    expect(
      SchedulingArchiveRequest.safeParse({ expectedUpdatedAt: ARCHIVED_TYPE.updatedAt }),
    ).toMatchObject({ success: true });
  });
});

describe('A04Rooms rows', () => {
  it('List: GET /scheduling/rooms answers the rooms by order and the counts per branch', () => {
    expect(route(schedulingRoomsList)).toBe('GET /scheduling/rooms');
    for (const items of [ROOMS, OTHER_ROOMS, [ARCHIVED_ROOM]]) {
      expect(RoomList.safeParse({ items, countsByBranch: COUNTS }).success).toBe(true);
    }
  });

  it('Add, rename: POST /scheduling/rooms and PATCH …/:id take the bodies the form sends', () => {
    expect(route(schedulingRoomsCreate)).toBe('POST /scheduling/rooms');
    expect(route(schedulingRoomsUpdate)).toBe('PATCH /scheduling/rooms/:id');
    const add = createRoomBody(OTHER_BRANCH, ' كرسي 3 ', 'chair');
    expect(add).toEqual({ branchId: OTHER_BRANCH, name: 'كرسي 3', kind: 'chair' });
    expect(CreateRoomRequest.safeParse(add).success).toBe(true);
    const stored = must(ROOMS[1]);
    const rename = updateRoomBody(stored, 'غرفة الضماد', stored.kind);
    expect(rename).toEqual({ name: 'غرفة الضماد', expectedUpdatedAt: stored.updatedAt });
    expect(UpdateRoomRequest.safeParse(rename).success).toBe(true);
    expect(Room.safeParse({ ...stored, name: 'غرفة الضماد' }).success).toBe(true);
  });

  it('Order: PUT /scheduling/rooms/order takes every active room once', () => {
    expect(route(schedulingRoomsOrder)).toBe('PUT /scheduling/rooms/order');
    const body = orderBody(
      BRANCH,
      ROOMS.map((r) => r.id),
    );
    expect(body.ids).toHaveLength(ROOMS.length);
    expect(RoomOrderRequest.safeParse(body).success).toBe(true);
  });

  it('Archive, restore: the preview first, then the stamp; the archive answers the moved count', () => {
    expect(route(schedulingRoomArchivePreview)).toBe('GET /scheduling/rooms/:id/archive-preview');
    expect(route(schedulingRoomsArchive)).toBe('POST /scheduling/rooms/:id/archive');
    expect(route(schedulingRoomsRestore)).toBe('POST /scheduling/rooms/:id/restore');
    expect(
      RoomArchivePreview.safeParse({ futureCount: 5, typeNames: ['إجراء صغير'] }).success,
    ).toBe(true);
    const archived = {
      ...must(ROOMS[1]),
      archivedAt: ARCHIVED_ROOM.archivedAt,
      movedToNeedsMoving: 5,
    };
    expect(Room.safeParse(archived).success).toBe(true);
  });
});

describe('A04BranchZone rows', () => {
  it('Branch cards: GET /branches answers each branch’s zone and stamp', () => {
    expect(route(branchesList)).toBe('GET /branches');
    expect(BranchList.safeParse({ active: [branch()], archived: [] }).success).toBe(true);
  });

  it('Impact: POST /branches/:id/time-zone-preview takes the zone', () => {
    expect(route(branchesTimeZonePreview)).toBe('POST /branches/:id/time-zone-preview');
    expect(TimeZonePreviewRequest.safeParse({ timeZone: 'Asia/Beirut' }).success).toBe(true);
    const answer = { offsetDiffers: true, futureCount: 38, outsideHoursCount: 6 };
    expect(TimeZonePreview.safeParse(answer).success).toBe(true);
  });

  it('Save: PATCH /branches/:id takes the zone with the stamp the form read', () => {
    expect(route(branchesUpdate)).toBe('PATCH /branches/:id');
    const stored = branch();
    const body = zoneChange(stored, 'Europe/Istanbul');
    expect(body).toEqual({ timeZone: 'Europe/Istanbul', expectedUpdatedAt: stored.updatedAt });
    expect(UpdateBranchRequest.safeParse(body).success).toBe(true);
    expect(Branch.safeParse({ ...stored, timeZone: 'Europe/Istanbul' }).success).toBe(true);
  });
});
