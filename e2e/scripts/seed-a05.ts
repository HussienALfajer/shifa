// The «الدور اليوم» journeys' clinic (slice A-05-11), built through the real API from the owner's
// page like A-04's world: the ninth seeded clinic (multi-doctor) gets a queue doctor working the
// whole day (00:00–24:00, so the journeys run at any hour), a receptionist of its branch (her link
// kept in memory for the second browser), a type, six charts and today's first four numbers of the
// doctor's shift, booked and not yet arrived. Walk-ins are added by the journeys while the shift
// is live. Synthetic names and phones only (@shifa/testing).
import type { Page } from '@playwright/test';
import type {
  AppointmentCard,
  AppointmentType,
  BranchList,
  MemberAdded,
  PatientChart,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { expectCall } from '../support/page.ts';
import { type A04Member, damascusDate } from './seed-a04.ts';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
// Its own seed: two journeys on one seed get the same phones (one account, a used link).
// Each spec runs in its own worker, where this module starts again: a second world (A-05-15's)
// passes its own seed, or its members would get the first world's phones (an account in use).
let random = createRandom(2026_12_15);
const person = (sex: 'male' | 'female') =>
  generatePersonName(random, { sex, adult: true, region: 'aleppo' });

export interface A05World {
  branchId: string;
  doctor: A04Member;
  receptionist: A04Member;
  type: AppointmentType;
  charts: PatientChart[];
  /** Today's numbers 1–4 of the doctor's shift, in order. */
  bookings: AppointmentCard[];
}

export async function addMember(
  page: Page,
  role: string,
  branchId: string | null,
): Promise<A04Member> {
  const who = person('female');
  const full = `${who.given} ${who.father} ${who.family}`;
  const name = role === 'doctor' ? `د. ${full}` : full;
  const phone = generatePhone(random, 'SY');
  const added = await expectCall<MemberAdded>(page, 201, 'POST', '/team/members', {
    name,
    phone,
    roles: [{ role, branchId }],
  });
  return { id: added.member.id, name, phone, link: added.link.url };
}

/** A queue command's envelope: a fresh id and the device's time. */
export const command = () => ({
  commandId: crypto.randomUUID(),
  deviceTime: new Date().toISOString(),
});

/** A-05-14: a new synthetic chart's names and phone, for the walk-in's quick registration. */
export function newPerson() {
  const who = person('male');
  return { given: who.given, family: who.family, phone: generatePhone(random, 'SY') };
}

/** A-05-14: a new chart booked for today's queue shift, not yet arrived. */
export async function bookToday(page: Page, world: A05World): Promise<AppointmentCard> {
  const who = newPerson();
  const chart = await expectCall<PatientChart>(page, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    givenName: who.given,
    fatherName: null,
    familyName: who.family,
    contactPhone: who.phone,
    sex: 'male',
    age: { value: 44, unit: 'years' },
    acknowledgedCandidateIds: [],
  });
  return expectCall<AppointmentCard>(page, 201, 'POST', '/appointments', {
    id: crypto.randomUUID(),
    patientId: chart.id,
    branchId: world.branchId,
    doctorId: world.doctor.id,
    typeId: world.type.id,
    start: null,
    queue: { date: damascusDate(), shiftId: '00:00' },
    roomId: null,
    note: null,
    source: 'phone',
    overbook: false,
  });
}

/** Builds the world from the page of the ninth (or, with A-05-15's seed, tenth) clinic's owner. */
export async function seedA05World(
  page: Page,
  activate: (member: A04Member) => Promise<void>,
  seed?: number,
): Promise<A05World> {
  if (seed !== undefined) random = createRandom(seed);
  const branches = await expectCall<BranchList>(page, 200, 'GET', '/branches');
  const main = branches.active[0];
  if (!main) throw new Error('the clinic has no branch');
  const doctor = await addMember(page, 'doctor', null);
  const receptionist = await addMember(page, 'receptionist', main.id);
  await activate(doctor);

  const type = await expectCall<AppointmentType>(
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
  await expectCall(page, 200, 'PUT', `/scheduling/schedules/${doctor.id}`, {
    branchId: main.id,
    stepMinutes: 15,
    overbookLimit: 2,
    effectiveUntil: null,
    expectedUpdatedAt: null,
    shifts: EVERY_DAY.map((weekday) => ({
      weekday,
      start: '00:00',
      end: '24:00',
      mode: 'queue',
      capacity: 40,
    })),
  });

  const charts: PatientChart[] = [];
  for (let i = 0; i < 6; i += 1) {
    const sex = i % 2 === 0 ? 'female' : 'male';
    const who = person(sex);
    charts.push(
      await expectCall<PatientChart>(page, 201, 'POST', '/patients', {
        id: crypto.randomUUID(),
        givenName: who.given,
        fatherName: who.father,
        familyName: who.family,
        contactPhone: generatePhone(random, 'SY'),
        sex,
        age: { value: 30 + i, unit: 'years' },
        acknowledgedCandidateIds: [],
      }),
    );
  }
  const bookings: AppointmentCard[] = [];
  for (const chart of charts.slice(0, 4)) {
    bookings.push(
      await expectCall<AppointmentCard>(page, 201, 'POST', '/appointments', {
        id: crypto.randomUUID(),
        patientId: chart.id,
        branchId: main.id,
        doctorId: doctor.id,
        typeId: type.id,
        start: null,
        queue: { date: damascusDate(), shiftId: '00:00' },
        roomId: null,
        note: null,
        source: 'phone',
        overbook: false,
      }),
    );
  }
  return { branchId: main.id, doctor, receptionist, type, charts, bookings };
}
