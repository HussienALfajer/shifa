// Fixtures of «الدور اليوم» (slice A-05-11; drawing `A05Board` on "Shifa Screens · Clinic web",
// approved 2026-12-01; screen contract section «الدور اليوم»): one branch in Damascus on Thursday
// 3 December 2026 at 10:40, a slot doctor in room 3 with a patient in the room, two waiting and
// two not yet arrived, a queue-shift doctor before their shift, and the answers of the A-05 routes,
// typed from the generated client and parsed with the contracts by a05-board-contract.test.ts.
// Synthetic names only (`@shifa/testing`).
import type { Schemas } from '@shifa/api-client-ts';
import type { SessionView } from '@shifa/contracts';
import { createRandom, generatePersonName } from '@shifa/testing';
import { AID, BRANCH, ROOM_2, TENANT, ZONE } from './a04-support.ts';
import { SESSION } from './support.ts';

export type Today = Schemas['QueueToday'];
export type Card = Schemas['QueueCard'];
export type Entry = Schemas['QueueEntry'];
export type Call = Schemas['QueueCall'];
export type Ticket = Schemas['Ticket'];

const random = createRandom(2026_12_03);
const name = (sex: 'male' | 'female') => {
  const n = generatePersonName(random, { sex, adult: true, region: 'aleppo' });
  return `${n.given} ${n.family}`;
};

export const NOW = '2026-12-03T07:40:00.000Z'; // 10:40 in Damascus
export const DATE = '2026-12-03';
/** An instant at `time` (Damascus wall clock, UTC+3) on `DATE`. */
export const at = (time: string) => {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return new Date(Date.UTC(2026, 11, 3, h - 3, m)).toISOString();
};

export const SAMER = { memberId: AID(110), name: `د. ${name('male')}` };
export const DIMA = { memberId: AID(111), name: `د. ${name('female')}` };
export const ROOM_3 = { id: AID(130), name: 'العيادة 3' };
export const ROOM_4 = { id: AID(131), name: 'العيادة 4' };
export const FOLLOW = { id: AID(140), name: 'مراجعة' };
/** «غرفة 2» of the branch's rooms (GET /scheduling/rooms answers the A-04 list). */
export const ROOM_ID_2 = ROOM_2.id;

export const IN_ROOM_NAME = name('female');
export const FIRST_NAME = name('male');
export const SECOND_NAME = name('female');
export const BOOKED_NAME = name('male');
export const LATE_NAME = name('female');
export const GONE_NAME = name('male');

export const Q_SAMER = AID(150);
export const Q_DIMA = AID(151);
export const E_IN_ROOM = AID(160);
export const E_FIRST = AID(161);
export const E_SECOND = AID(162);
export const E_BOOKED = AID(163);
export const E_LATE = AID(164);
export const E_GONE = AID(165);

export function entry(id: string, who: string, extra: Partial<Entry> = {}): Entry {
  return {
    appointmentId: id,
    approval: null,
    ticketNumber: null,
    status: 'booked',
    source: 'phone',
    patient: {
      id: AID(Number(id.slice(-3)) + 300),
      displayName: who,
      fileNumber: 1000 + Number(id.slice(-3)),
      ageYears: 34,
      noShowCount: 0,
    },
    type: FOLLOW,
    slotStart: at('10:00'),
    arrivedAt: null,
    arrivedBy: null,
    calledAt: null,
    inRoomSince: null,
    expectedAt: null,
    ahead: null,
    marks: [],
    emergencyReason: null,
    recallCount: 0,
    noShowBy: null,
    noShowAt: null,
    reply: null,
    confirmedVia: null,
    ...extra,
  };
}

export const IN_ROOM = entry(E_IN_ROOM, IN_ROOM_NAME, {
  ticketNumber: 12,
  status: 'in_room',
  arrivedAt: at('09:50'),
  calledAt: at('10:31'),
  inRoomSince: at('10:31'),
  recallCount: 2,
});
export const FIRST = entry(E_FIRST, FIRST_NAME, {
  ticketNumber: 13,
  status: 'waiting',
  slotStart: at('10:15'),
  arrivedAt: at('09:52'),
  expectedAt: at('10:45'),
  ahead: 0,
  marks: ['emergency'],
  emergencyReason: 'trauma',
});
export const SECOND = entry(E_SECOND, SECOND_NAME, {
  ticketNumber: 14,
  status: 'waiting',
  source: 'walk_in',
  slotStart: null,
  arrivedAt: at('10:20'),
  expectedAt: at('11:05'),
  ahead: 1,
  marks: ['walk_in', 'manual_order'],
  patient: {
    id: AID(320),
    displayName: SECOND_NAME,
    fileNumber: 1162,
    ageYears: 51,
    noShowCount: 3,
  },
});
export const BOOKED = entry(E_BOOKED, BOOKED_NAME, { slotStart: at('11:00') });
export const LATE = entry(E_LATE, LATE_NAME, { slotStart: at('11:15'), status: 'confirmed' });
export const GONE = entry(E_GONE, GONE_NAME, {
  status: 'no_show',
  slotStart: at('09:15'),
  noShowBy: 'system',
  noShowAt: at('09:45'),
});

export const LAST_CALL: NonNullable<Card['lastCall']> = {
  callId: AID(179),
  number: 12,
  at: at('10:31'),
  deviceLabel: 'استقبال-1',
  phraseKey: 'd.clinic.3',
  confirm: null,
};

/** A screen that never said how it sounds. */
export const SOUND_UNKNOWN: Today['voice']['windowSound'] = {
  state: 'unknown',
  percent: null,
  until: null,
  silentSince: null,
  packVersion: null,
};

/** A branch that does not call by voice. */
export const NO_VOICE: Today['voice'] = {
  enabled: false,
  mutedUntil: null,
  mutedByName: null,
  windowSound: SOUND_UNKNOWN,
  window: null,
};

export function samerCard(extra: Partial<Card> = {}): Card {
  return {
    queueId: Q_SAMER,
    doctor: SAMER,
    occurrence: {
      date: DATE,
      start: at('09:00'),
      end: at('13:00'),
      mode: 'slot',
      capacity: null,
      taken: 14,
    },
    room: { ...ROOM_3, source: 'default' },
    state: 'live',
    delay: {
      minutes: 15,
      started: false,
      reason: 'late_start',
      recordedByName: name('female'),
      recordedAt: at('10:05'),
      told: null,
    },
    inRoom: IN_ROOM,
    waiting: [FIRST, SECOND],
    notArrived: [BOOKED, LATE],
    notArrivedCount: 2,
    exits: [GONE],
    counts: { waiting: 2, done: 9, noShow: 1 },
    lastCall: LAST_CALL,
    nextOccurrence: null,
    autoNoShowAt: at('14:00'),
    version: 7,
    ...extra,
  };
}

export function dimaCard(extra: Partial<Card> = {}): Card {
  return {
    queueId: Q_DIMA,
    doctor: DIMA,
    occurrence: {
      date: DATE,
      start: at('11:00'),
      end: at('15:00'),
      mode: 'queue',
      capacity: 20,
      taken: 3,
    },
    room: { ...ROOM_4, source: 'default' },
    state: 'before',
    delay: null,
    inRoom: null,
    waiting: [],
    notArrived: [],
    notArrivedCount: 0,
    exits: [],
    counts: { waiting: 0, done: 0, noShow: 0 },
    lastCall: null,
    nextOccurrence: null,
    autoNoShowAt: at('16:00'),
    version: 2,
    ...extra,
  };
}

export const SCREEN_HALL = AID(170);
export const SCREEN_DOOR = AID(171);

export const HALL: Today['screens'][number] = {
  id: SCREEN_HALL,
  name: 'شاشة الصالة',
  status: 'online',
  lastSeenAt: at('10:39'),
  lastCall: { number: 12, label: 'العيادة 3', at: at('10:31'), result: null },
  sound: SOUND_UNKNOWN,
};

export function today(extra: Partial<Today> = {}): Today {
  return {
    timeZone: ZONE,
    date: DATE,
    now: NOW,
    hasShiftsToday: true,
    cards: [samerCard(), dimaCard()],
    summary: { waiting: 2, inRoom: 1, done: 9, noShow: 1, avgWaitMinutes: 18 },
    screens: [
      HALL,
      {
        id: SCREEN_DOOR,
        name: 'شاشة المدخل',
        status: 'offline',
        lastSeenAt: at('08:55'),
        lastCall: null,
        sound: SOUND_UNKNOWN,
      },
    ],
    ticketLabel: 'doctor_and_room',
    voice: NO_VOICE,
    ...extra,
  };
}

export function call(n: number, extra: Partial<Call> = {}): Call {
  return {
    callId: AID(180 + n),
    queueId: Q_SAMER,
    ticketNumber: n,
    label: 'العيادة 3',
    at: at('10:41'),
    recall: false,
    byDeviceLabel: 'استقبال-1',
    ...extra,
  };
}

export function ticket(n: number, extra: Partial<Ticket> = {}): Ticket {
  return {
    clinicName: 'مجمع الشفاء الطبي',
    branchName: 'فرع الشهباء',
    label: `${SAMER.name} · العيادة 3`,
    ticketNumber: n,
    ahead: 2,
    expectedAt: at('11:25'),
    printedAt: at('10:41'),
    width: '80',
    url: 'https://clinic.test/q/AbCdEfGhIjKlMnOpQrStUv',
    provisional: false,
    copy: false,
    optIn: null,
    ...extra,
  };
}

export type A05Role = 'owner' | 'reception' | 'doctor' | 'accountant' | 'support';

const QUEUE_KEYS: Record<A05Role, string[]> = {
  owner: ['queue.view', 'queue.manage', 'queue.call', 'queue.setup.manage', 'patients.view'],
  reception: ['queue.view', 'queue.manage', 'queue.call', 'appointments.view', 'patients.view'],
  doctor: ['queue.view', 'queue.manage', 'queue.call', 'appointments.view'],
  accountant: ['queue.view', 'appointments.view'],
  support: ['queue.view', 'appointments.view', 'patients.view'],
};

export function a05Session(role: A05Role): SessionView {
  return {
    ...SESSION,
    tenantId: TENANT,
    branchId: BRANCH,
    platformAdmin: role === 'support',
    roles: [
      {
        role: role === 'reception' ? 'receptionist' : role === 'support' ? 'owner' : role,
        tenantId: TENANT,
        branchId: null,
      },
    ],
    permissions: QUEUE_KEYS[role],
    ...(role === 'support'
      ? {
          support: {
            grantId: AID(190),
            clinicName: 'مجمع الشفاء الطبي',
            reason: 'مراجعة الدور',
            expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
            now: new Date().toISOString(),
          },
        }
      : {}),
  };
}
