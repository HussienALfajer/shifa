// Fixtures of the A-04 reception screens (slice A-04-07; drawings `A04Book`, `A04Detail`,
// `A04NeedsMoving`, `A04ChartCard`, `A04Calendar` on "Shifa Screens · Clinic web", approved
// 2026-11-30): one branch in Damascus with a slot doctor and a queue doctor, two rooms, two types,
// and the answers of the A-04 routes, typed from the generated client and checked against the
// contracts by a04-contract.test.ts. Synthetic names and phones only.
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { SESSION } from './support.ts';

const random = createRandom(2026_12_01);
const name = (sex: 'male' | 'female') => {
  const n = generatePersonName(random, { sex, adult: true, region: 'aleppo' });
  return `${n.given} ${n.father} ${n.family}`;
};

export const AID = (n: number) => `5c2e8a10-7d1b-4e7a-9a40-1b2c3d4e5${String(n).padStart(3, '0')}`;
export const TENANT = AID(1);
export const BRANCH = AID(2);
export const OTHER_BRANCH = AID(3);
export const ZONE = 'Asia/Damascus';
export const DATE = '2026-12-03';
export const STAMP = '2026-12-01T08:00:00.000Z';

export const SLOT_DOCTOR = { memberId: AID(10), name: `د. ${name('male')}` };
export const QUEUE_DOCTOR = { memberId: AID(11), name: `د. ${name('female')}` };
export const NO_HOURS_DOCTOR = { memberId: AID(12), name: `د. ${name('male')}` };
export const DESK = name('female');
export const PATIENT = {
  id: AID(20),
  displayName: name('female'),
  fileNumber: 1042,
  noShowCount: 0,
};
export const OTHER_PATIENT = {
  id: AID(21),
  displayName: name('male'),
  fileNumber: 1043,
  noShowCount: 0,
};
export const PHONE = generatePhone(random, 'SY');
export const CLINIC_PHONE = generatePhone(random, 'SY');

export const ROOM_1 = { id: AID(30), name: 'غرفة 1' };
export const ROOM_2 = { id: AID(31), name: 'غرفة 2' };
export const CONSULT = {
  id: AID(40),
  name: 'استشارة جديدة',
  durationMinutes: 30,
  colour: 'teal',
};
export const FOLLOW_UP = { id: AID(41), name: 'مراجعة', durationMinutes: 15, colour: 'plum' };

type Card = Schemas['AppointmentCard'];
type Detail = Schemas['AppointmentDetail'];

const BOOK_KEYS = ['appointments.view', 'appointments.manage'];

export type A04Role = 'reception' | 'owner' | 'doctor' | 'accountant' | 'support';

/** The session of each role of the screens, in the branch. */
export function a04Session(role: A04Role, extra: string[] = []): SessionView {
  const base = { ...SESSION, tenantId: TENANT, branchId: BRANCH };
  const keys: Record<A04Role, string[]> = {
    owner: [
      'patients.view',
      'patients.manage',
      ...BOOK_KEYS,
      'appointments.overbook',
      'schedules.manage',
    ],
    reception: ['patients.view', 'patients.manage', ...BOOK_KEYS, 'schedules.manage'],
    doctor: ['patients.view', 'patients.manage', ...BOOK_KEYS, 'schedules.manage_own'],
    accountant: ['patients.view', 'appointments.view'],
    support: ['patients.view', ...BOOK_KEYS],
  };
  const roleName = {
    owner: 'owner',
    reception: 'receptionist',
    doctor: 'doctor',
    accountant: 'accountant',
    support: 'owner',
  } as const;
  return {
    ...base,
    platformAdmin: role === 'support',
    roles: [{ role: roleName[role], tenantId: TENANT, branchId: null }],
    permissions: [...keys[role], ...extra],
    ...(role === 'support'
      ? {
          support: {
            grantId: AID(90),
            clinicName: 'مجمع الشفاء الطبي',
            reason: 'مراجعة موعد',
            expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
            now: new Date().toISOString(),
          },
        }
      : {}),
  };
}

/** A slot booking at `time` (branch wall clock) on `DATE`. */
export function slotCard(n: number, time: string, extra: Partial<Card> = {}): Card {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const start = new Date(Date.UTC(2026, 11, 3, h - 3, m));
  return {
    id: AID(50 + n),
    branchId: BRANCH,
    doctor: SLOT_DOCTOR,
    patient: PATIENT,
    type: CONSULT,
    room: ROOM_2,
    approval: null,
    start: start.toISOString(),
    end: new Date(start.getTime() + 30 * 60_000).toISOString(),
    queue: null,
    status: 'booked',
    overbooked: false,
    source: 'phone',
    updatedAt: STAMP,
    reply: null,
    confirmedVia: null,
    ...extra,
  };
}

/** Number 13 of the 17:00–21:00 queue shift on `DATE`, expected at 18:36. */
export function queueCard(n: number, extra: Partial<Card> = {}): Card {
  return {
    ...slotCard(n, '17:00'),
    doctor: QUEUE_DOCTOR,
    type: FOLLOW_UP,
    room: null,
    end: '2026-12-03T18:00:00.000Z',
    queue: {
      number: 13,
      expectedAt: '2026-12-03T15:36:00.000Z',
      shiftStart: '2026-12-03T14:00:00.000Z',
      shiftEnd: '2026-12-03T18:00:00.000Z',
      arrivedAt: null,
      ahead: null,
    },
    ...extra,
  };
}

// A-05-02: «حضر» and «لم يحضر» stay closed in the A-04 fixtures.
const NO_QUEUE = { arrive: false, noShow: false };
export const ALLOW_ALL = { confirm: true, reschedule: true, cancel: true, ...NO_QUEUE };
export const ALLOW_NONE = { confirm: false, reschedule: false, cancel: false, ...NO_QUEUE };
/** A-05-02: the history line's actor and device fields, for a member's change without a device. */
export const BY_MEMBER = {
  actorKind: 'member' as const,
  source: null,
  deviceLabel: null,
  deviceTime: null,
  ticketNumber: null,
};

export function detail(card: Card = slotCard(1, '10:15'), extra: Partial<Detail> = {}): Detail {
  return {
    ...card,
    patient: { ...card.patient, sex: 'female', birthDate: '1992-05-14', contactPhone: PHONE },
    note: 'تحضر صورة الأشعة',
    cancelReason: null,
    cancelledByName: null,
    cancelledAt: null,
    declineReason: null,
    online: null,
    similar: null,
    history: [
      {
        at: STAMP,
        actorName: DESK,
        action: 'created',
        from: null,
        fromQueueNumber: null,
        queueNumber: null,
        reason: null,
        channel: null,
        ...BY_MEMBER,
      },
    ],
    allowed: { ...ALLOW_ALL },
    clinicPhone: CLINIC_PHONE,
    dayRefusal: null,
    lateArrival: null,
    ...extra,
  };
}

export const DOCTORS: Schemas['BookingDoctorList'] = {
  doctors: [
    { ...SLOT_DOCTOR, hasSchedule: true },
    { ...QUEUE_DOCTOR, hasSchedule: true },
    { ...NO_HOURS_DOCTOR, hasSchedule: false },
  ],
};

const typeOf = (
  t: typeof CONSULT,
  roomIds: string[],
  doctorIds: string[] | null,
): Schemas['AppointmentType'] => ({
  ...t,
  colour: t.colour as Schemas['AppointmentType']['colour'],
  bufferMinutes: 0,
  doctorIds,
  doctorNames: [],
  roomIds,
  roomNames: [],
  roomBranchIds: roomIds.length > 0 ? [BRANCH] : [],
  usedCount: 0,
  lastUsedAt: null,
  futureCount: 0,
  archivedAt: null,
  updatedAt: STAMP,
  defaultServiceId: null,
});

export const TYPES: Schemas['AppointmentTypeList'] = {
  items: [
    typeOf(CONSULT, [ROOM_1.id, ROOM_2.id], [SLOT_DOCTOR.memberId]),
    typeOf(FOLLOW_UP, [], null),
  ],
  counts: { active: 2, archived: 0 },
};

const roomOf = (r: typeof ROOM_1, order: number): Schemas['Room'] => ({
  ...r,
  branchId: BRANCH,
  kind: 'room',
  order,
  typeNames: [],
  todayCount: 0,
  futureCount: 0,
  archivedAt: null,
  updatedAt: STAMP,
});

export const ROOMS: Schemas['RoomList'] = {
  items: [roomOf(ROOM_1, 0), roomOf(ROOM_2, 1)],
  countsByBranch: [{ branchId: BRANCH, active: 2, archived: 0 }],
};

const at = (time: string, date = DATE) => {
  const [y = 0, mo = 0, d = 0] = date.split('-').map(Number);
  const [h = 0, m = 0] = time.split(':').map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h - 3, m)).toISOString();
};

/** Free time of the slot doctor on `DATE`: 09:00–13:00 at 15 minutes, 10:00 and 10:15 taken. */
export function freeTime(extra: Partial<Schemas['FreeTime']> = {}): Schemas['FreeTime'] {
  const starts = ['09:00', '09:15', '09:30', '10:30', '11:00', '14:15', '18:00'];
  return {
    holds: [],
    timeZone: ZONE,
    days: [
      {
        date: DATE,
        shifts: [
          {
            shiftId: '09:00',
            start: '09:00',
            end: '13:00',
            mode: 'slot',
            overbookUsed: 1,
            overbookLimit: 3,
          },
        ],
        slots: starts.map((s) => ({
          start: at(s),
          shiftId: '09:00',
          freeRoomIds: [ROOM_2.id, ROOM_1.id],
        })),
        queues: [],
      },
    ],
    nextFreeDate: null,
    earliest: at('09:00'),
    ...extra,
  };
}

/** Free time of the queue doctor: the 17:00–21:00 shift, 12 of 30 taken. */
export function queueTime(taken = 12, capacity = 30): Schemas['FreeTime'] {
  return {
    holds: [],
    timeZone: ZONE,
    days: [
      {
        date: DATE,
        shifts: [
          {
            shiftId: '17:00',
            start: '17:00',
            end: '21:00',
            mode: 'queue',
            overbookUsed: 0,
            overbookLimit: 2,
          },
        ],
        slots: [],
        queues: [
          {
            shiftId: '17:00',
            date: DATE,
            start: '17:00',
            end: '21:00',
            capacity,
            taken,
            nextNumber: taken + 1,
            nextExpectedAt: '2026-12-03T15:36:00.000Z',
          },
        ],
      },
    ],
    nextFreeDate: null,
    earliest: null,
  };
}

export { at as instantAt };
