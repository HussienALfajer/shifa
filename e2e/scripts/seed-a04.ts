// The A-04 journeys' clinic (slice A-04-07; backlog A-04-05 "the e2e seed's synthetic week"):
// built through the real API from the owner's page, so every booking passes the same placement,
// exclusion constraints and history as a person's. The seventh seeded clinic (multi-branch, seed.ts)
// gets: a second branch, a slot doctor and a queue doctor in the main branch, a doctor working
// both branches, a second receptionist and an accountant (their links kept in memory for the
// journeys), two rooms, two types, the doctors' weeks, eight charts, a week of bookings in both
// modes in the pattern of `syntheticAppointments` (@shifa/testing: every other slot start, the
// first queue numbers), one overbooked booking, and a leave and a closure added after the
// bookings, so «مواعيد تحتاج نقلاً» holds the bookings they cover. Synthetic names and phones only.
import type { Page } from '@playwright/test';
import type {
  AppointmentCard,
  AppointmentType,
  Branch,
  BranchList,
  MemberAdded,
  PatientChart,
  Room,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { expectCall } from '../support/page.ts';

const ZONE = 'Asia/Damascus';
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const random = createRandom(2026_12_04);
const person = (sex: 'male' | 'female') => {
  const n = generatePersonName(random, { sex, adult: true, region: 'aleppo' });
  return { given: n.given, father: n.father, family: n.family };
};
const fullName = (p: { given: string; father: string; family: string }) =>
  `${p.given} ${p.father} ${p.family}`;

/** `YYYY-MM-DD` in Damascus, `days` after today. */
export function damascusDate(days = 0): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(Date.now());
  const at = new Date(`${today}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

/** A Damascus wall-clock time of a date as an instant (+03:00 all year). */
export const damascusAt = (date: string, time: string) =>
  new Date(`${date}T${time}:00+03:00`).toISOString();

export interface A04Member {
  id: string;
  name: string;
  phone: string;
  /** The one-time setup link (in memory only; open with `openSecretLink`). */
  link: string;
}

export interface A04World {
  branchId: string;
  secondBranchId: string;
  slotDoctor: A04Member;
  queueDoctor: A04Member;
  bothDoctor: A04Member;
  receptionist: A04Member;
  accountant: A04Member;
  rooms: Room[];
  consult: AppointmentType;
  followUp: AppointmentType;
  charts: PatientChart[];
  bookings: AppointmentCard[];
  /** The date of the slot doctor's leave (its bookings need moving). */
  leaveDate: string;
  /** The second branch's closure date. */
  closureDate: string;
}

const slot = (weekday: number, start: string, end: string) => ({
  weekday,
  start,
  end,
  mode: 'slot',
  capacity: null,
});
const queue = (weekday: number, start: string, end: string, capacity: number) => ({
  weekday,
  start,
  end,
  mode: 'queue',
  capacity,
});

async function addMember(page: Page, role: string, branchId: string | null): Promise<A04Member> {
  const who = person(role === 'accountant' ? 'male' : 'female');
  const name = role === 'doctor' ? `د. ${fullName(who)}` : fullName(who);
  const phone = generatePhone(random, 'SY');
  const added = await expectCall<MemberAdded>(page, 201, 'POST', '/team/members', {
    name,
    phone,
    roles: [{ role, branchId }],
  });
  return { id: added.member.id, name, phone, link: added.link.url };
}

async function week(page: Page, memberId: string, branchId: string, shifts: unknown[]) {
  await expectCall(page, 200, 'PUT', `/scheduling/schedules/${memberId}`, {
    branchId,
    stepMinutes: 15,
    overbookLimit: 2,
    effectiveUntil: null,
    expectedUpdatedAt: null,
    shifts,
  });
}

const empty = {
  memberId: null,
  startTime: null,
  endTime: null,
  mode: null,
  stepMinutes: null,
  capacity: null,
  reasonKey: null,
  reasonText: null,
};

/**
 * Builds the world from the page of the seventh clinic's signed-in, enrolled owner. `activate`
 * uses a member's setup link elsewhere (a throwaway browser context): a doctor books only once
 * active (400 `doctor_not_member` before).
 */
export async function seedA04World(
  page: Page,
  activate: (member: A04Member) => Promise<void>,
): Promise<A04World> {
  const branches = await expectCall<BranchList>(page, 200, 'GET', '/branches');
  const main = branches.active[0];
  if (!main) throw new Error('the clinic has no branch');
  const second = await expectCall<Branch>(page, 201, 'POST', '/branches', {
    name: 'فرع العزيزية',
  });
  const slotDoctor = await addMember(page, 'doctor', null);
  const queueDoctor = await addMember(page, 'doctor', null);
  const bothDoctor = await addMember(page, 'doctor', null);
  const receptionist = await addMember(page, 'receptionist', main.id);
  const accountant = await addMember(page, 'accountant', null);
  for (const doctor of [slotDoctor, queueDoctor, bothDoctor]) await activate(doctor);

  const rooms: Room[] = [];
  for (const name of ['غرفة 1', 'غرفة 2']) {
    rooms.push(
      await expectCall<Room>(page, 201, 'POST', '/scheduling/rooms', {
        branchId: main.id,
        name,
        kind: 'room',
      }),
    );
  }
  const consult = await expectCall<AppointmentType>(
    page,
    201,
    'POST',
    '/scheduling/appointment-types',
    {
      name: 'استشارة جديدة',
      durationMinutes: 30,
      bufferMinutes: 0,
      colour: 'teal',
      doctorIds: null,
      roomIds: rooms.map((r) => r.id),
    },
  );
  const followUp = await expectCall<AppointmentType>(
    page,
    201,
    'POST',
    '/scheduling/appointment-types',
    {
      name: 'مراجعة',
      durationMinutes: 15,
      bufferMinutes: 0,
      colour: 'plum',
      doctorIds: null,
      roomIds: [],
    },
  );

  await week(
    page,
    slotDoctor.id,
    main.id,
    EVERY_DAY.map((d) => slot(d, '09:00', '13:00')),
  );
  await week(
    page,
    queueDoctor.id,
    main.id,
    EVERY_DAY.map((d) => queue(d, '17:00', '21:00', 30)),
  );
  await week(
    page,
    bothDoctor.id,
    main.id,
    EVERY_DAY.map((d) => slot(d, '09:00', '12:00')),
  );
  await week(
    page,
    bothDoctor.id,
    second.id,
    EVERY_DAY.map((d) => slot(d, '16:00', '19:00')),
  );

  const charts: PatientChart[] = [];
  for (let i = 0; i < 8; i += 1) {
    const who = person(i % 2 === 0 ? 'female' : 'male');
    charts.push(
      await expectCall<PatientChart>(page, 201, 'POST', '/patients', {
        id: crypto.randomUUID(),
        givenName: who.given,
        fatherName: who.father,
        familyName: who.family,
        contactPhone: generatePhone(random, 'SY'),
        sex: i % 2 === 0 ? 'female' : 'male',
        age: { value: 25 + i, unit: 'years' },
        acknowledgedCandidateIds: [],
      }),
    );
  }
  let turn = 0;
  const nextChart = () => {
    const chart = charts[turn % charts.length];
    turn += 1;
    if (!chart) throw new Error('no chart');
    return chart.id;
  };
  const book = (body: Record<string, unknown>) =>
    expectCall<AppointmentCard>(page, 201, 'POST', '/appointments', {
      id: crypto.randomUUID(),
      patientId: nextChart(),
      branchId: main.id,
      start: null,
      queue: null,
      roomId: null,
      note: null,
      source: turn % 3 === 0 ? 'in_person' : 'phone',
      overbook: false,
      ...body,
    });

  // A week from tomorrow: every other start of the slot doctor's 09:00–13:00 (four a day), the
  // first three numbers of the queue doctor's evening.
  const bookings: AppointmentCard[] = [];
  for (let day = 1; day <= 7; day += 1) {
    const date = damascusDate(day);
    for (const time of ['09:00', '10:00', '11:00', '12:00']) {
      bookings.push(
        await book({ doctorId: slotDoctor.id, typeId: consult.id, start: damascusAt(date, time) }),
      );
    }
    for (let n = 0; n < 3; n += 1) {
      bookings.push(
        await book({
          doctorId: queueDoctor.id,
          typeId: followUp.id,
          queue: { date, shiftId: '17:00' },
        }),
      );
    }
  }
  // One overbooked booking on top of tomorrow's 10:00.
  bookings.push(
    await book({
      doctorId: slotDoctor.id,
      typeId: consult.id,
      start: damascusAt(damascusDate(1), '10:00'),
      overbook: true,
    }),
  );
  // The slot doctor's leave over day 3 sends its four bookings to «مواعيد تحتاج نقلاً»; the
  // second branch closes on day 4.
  const leaveDate = damascusDate(3);
  const closureDate = damascusDate(4);
  await expectCall(page, 201, 'POST', '/scheduling/exceptions', {
    ...empty,
    branchId: main.id,
    kind: 'leave',
    memberId: slotDoctor.id,
    from: leaveDate,
    to: leaveDate,
    reasonKey: 'travel',
  });
  await expectCall(page, 201, 'POST', '/scheduling/exceptions', {
    ...empty,
    branchId: second.id,
    kind: 'closure',
    from: closureDate,
    to: closureDate,
    reasonKey: 'holiday',
  });
  return {
    branchId: main.id,
    secondBranchId: second.id,
    slotDoctor,
    queueDoctor,
    bothDoctor,
    receptionist,
    accountant,
    rooms,
    consult,
    followUp,
    charts,
    bookings,
    leaveDate,
    closureDate,
  };
}
