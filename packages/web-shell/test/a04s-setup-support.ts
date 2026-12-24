// Fixtures of the A-04 setup screens (slice A-04-08 part 2; drawings `A04Types`, `A04Rooms` and
// `A04BranchZone` on "Shifa Screens · Clinic web", approved 2026-11-30): the clinic of part 1
// (two branches, the same members), its appointment types and rooms, and the answers of the
// type, room and branch zone routes, typed from the contracts so a contract change breaks them.
// Synthetic names only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import {
  BASEL,
  BRANCH,
  BRANCH_NAME,
  ID,
  LINA,
  MONA,
  OTHER_BRANCH,
  OTHER_BRANCH_NAME,
  SAMER,
  settingsApi,
} from './a04s-support.ts';
import { type FakeApi, json } from './support.ts';

export type AppointmentType = Schemas['AppointmentType'];
export type Room = Schemas['Room'];
export type Branch = Schemas['Branch'];

export const STAMP = '2026-11-30T08:00:00.000Z';

export const TYPES_PAGE = '/settings/scheduling/types';
export const ROOMS_PAGE = '/settings/scheduling/rooms';

export function room(n: number, extra: Partial<Room> = {}): Room {
  return {
    id: ID(60 + n),
    branchId: BRANCH,
    name: `غرفة ${String(n)}`,
    kind: 'room',
    order: n - 1,
    typeNames: [],
    todayCount: 0,
    futureCount: 0,
    archivedAt: null,
    updatedAt: STAMP,
    ...extra,
  };
}

/** The main branch's rooms by order: two rooms, a dental chair and a device. */
export const ROOMS: Room[] = [
  room(1, { todayCount: 9 }),
  room(2, { typeNames: ['إجراء صغير'], todayCount: 6, futureCount: 18 }),
  room(3, { name: 'كرسي 1', kind: 'chair', typeNames: ['حشوة'], todayCount: 2 }),
  room(4, { name: 'جهاز تخطيط القلب', kind: 'device', typeNames: ['تخطيط قلب'] }),
];
export const OTHER_ROOMS: Room[] = [
  room(5, { branchId: OTHER_BRANCH, name: 'غرفة الجميلية', order: 0, todayCount: 4 }),
];
export const ARCHIVED_ROOM = room(9, {
  name: 'غرفة الأشعة القديمة',
  order: 0,
  archivedAt: '2026-09-03T08:00:00.000Z',
});

export const COUNTS = [
  { branchId: BRANCH, active: 4, archived: 1 },
  { branchId: OTHER_BRANCH, active: 1, archived: 0 },
];

export function type(n: number, extra: Partial<AppointmentType> = {}): AppointmentType {
  return {
    id: ID(70 + n),
    name: `نوع ${String(n)}`,
    durationMinutes: 20,
    bufferMinutes: 0,
    colour: 'teal',
    doctorIds: null,
    doctorNames: [],
    roomIds: [],
    roomNames: [],
    roomBranchIds: [],
    usedCount: 0,
    lastUsedAt: null,
    futureCount: 0,
    archivedAt: null,
    updatedAt: STAMP,
    defaultServiceId: null,
    ...extra,
  };
}

/** The clinic's active types by name. */
export const TYPES: AppointmentType[] = [
  type(1, {
    name: 'استشارة جديدة',
    durationMinutes: 20,
    bufferMinutes: 5,
    usedCount: 214,
    lastUsedAt: new Date(Date.now() - 3_600_000).toISOString(),
  }),
  type(2, {
    name: 'إجراء صغير',
    durationMinutes: 45,
    bufferMinutes: 10,
    colour: 'plum',
    doctorIds: [BASEL.memberId, SAMER.memberId],
    doctorNames: [BASEL.name, SAMER.name],
    roomIds: [ID(62), ID(65)],
    roomNames: ['غرفة 2', 'غرفة الجميلية'],
    roomBranchIds: [BRANCH, OTHER_BRANCH],
    usedCount: 61,
    futureCount: 37,
  }),
  type(3, { name: 'تخطيط قلب', durationMinutes: 15, bufferMinutes: 5, colour: 'amber' }),
];
export const ARCHIVED_TYPE = type(7, {
  name: 'استشارة عن بعد',
  colour: 'slate',
  usedCount: 12,
  archivedAt: '2026-10-01T08:00:00.000Z',
});

export const typesList = (items = TYPES, counts = { active: TYPES.length, archived: 1 }) =>
  json(200, { items, counts });

/** The answers of the type and room routes for a member; tests override `api.answers`. */
export function setupApi(role: Parameters<typeof settingsApi>[0] = 'owner'): FakeApi {
  const api = settingsApi(role);
  api.answers['/api/scheduling/doctors'] = (_body, url) =>
    json(200, {
      doctors:
        url.searchParams.get('branchId') === OTHER_BRANCH
          ? [{ ...SAMER, hasSchedule: true }]
          : [
              { ...BASEL, hasSchedule: true },
              { ...LINA, hasSchedule: true },
              { ...SAMER, hasSchedule: true },
              { ...MONA, hasSchedule: false },
            ],
    });
  api.answers['/api/scheduling/appointment-types'] = (body, url) =>
    body !== undefined
      ? json(201, type(9, body as Partial<AppointmentType>))
      : url.searchParams.get('archived') === 'true'
        ? typesList([ARCHIVED_TYPE])
        : typesList();
  api.answers['/api/scheduling/rooms'] = (body, url) => {
    if (body !== undefined) return json(201, room(8, body as Partial<Room>));
    const other = url.searchParams.get('branchId') === OTHER_BRANCH;
    const archived = url.searchParams.get('archived') === 'true';
    const items = archived ? (other ? [] : [ARCHIVED_ROOM]) : other ? OTHER_ROOMS : ROOMS;
    return json(200, { items, countsByBranch: COUNTS });
  };
  return api;
}

export const BRANCH_NAMES = { [BRANCH]: BRANCH_NAME, [OTHER_BRANCH]: OTHER_BRANCH_NAME };

/** A branch of «الفروع» with its zone and stamp (A-04-02). */
export function branch(extra: Partial<Branch> = {}): Branch {
  return {
    id: BRANCH,
    name: BRANCH_NAME,
    address: null,
    phone: null,
    archivedAt: null,
    memberCount: 4,
    city: null,
    area: null,
    timeZone: 'Asia/Damascus',
    updatedAt: STAMP,
    pin: null,
    landmark: null,
    publicPhone: null,
    placeCheck: null,
    ...extra,
  };
}

/** The owner on «الفروع» with the two branches; `PATCH` answers the branch with the body. */
export function zoneApi(role: 'owner' | 'support' = 'owner'): FakeApi {
  const api = settingsApi(role);
  const other = branch({ id: OTHER_BRANCH, name: OTHER_BRANCH_NAME, memberCount: 2 });
  api.answers['/api/branches'] = () => json(200, { active: [branch(), other], archived: [] });
  api.answers[`/api/branches/${BRANCH}`] = (body) =>
    json(200, branch({ ...(body as Partial<Branch>), updatedAt: '2026-12-01T09:00:00.000Z' }));
  api.answers[`/api/branches/${BRANCH}/time-zone-preview`] = () =>
    json(200, { offsetDiffers: false, futureCount: 0, outsideHoursCount: 0 });
  api.answers['/api/team/members'] = () => json(200, { members: [] });
  api.answers['/api/clinic/settings'] = () => json(200, { idleMinutes: 30 });
  return api;
}
