// A dental clinic (slice B-01-05), built through the real API: the platform gives it the dental chart
// and verifies its dentist, the owner lets an assistant record on it, and four patients are in
// today's queue: one whose mouth holds something of everything (the approved drawings' own), with an
// anticoagulant and a signed visit behind it; one with nothing recorded; a child of eight and one of
// four. Each has an open visit of the dentist. Synthetic people only (@shifa/testing).
import type { Page } from '@playwright/test';
import type {
  AppointmentCard,
  AppointmentType,
  BranchList,
  MemberAdded,
  Mouth,
  PatientChart,
  Visit,
  WriteTeethResult,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { expectCall } from '../support/page.ts';
import { type A04Member, damascusDate } from './seed-a04.ts';
import { command } from './seed-a05.ts';
import { showDoctor } from './seed-a11.ts';
import { addQueueDoctor, next } from './seed-demo-day.ts';

export interface DentalPatient {
  chart: PatientChart;
  visitId: string;
}
export interface DentalWorld {
  branchId: string;
  typeId: string;
  dentist: A04Member;
  dentistPage: Page;
  assistant: A04Member;
  assistantPage: Page;
  /** Forty-two, with a mouth of records. */
  records: DentalPatient;
  /** Nothing recorded yet. */
  fresh: DentalPatient;
  child: DentalPatient;
  toddler: DentalPatient;
}
export interface DentalOptions {
  owner: Page;
  /** A super admin's page. */
  admin: Page;
  clinicId: string;
  /** Opens a member's one-time link in a browser of their own, signed in. */
  join: (member: A04Member) => Promise<Page>;
  /** Another world in the same database needs its own phones. */
  seed?: number;
}

type Said = Record<string, unknown>;
interface Part {
  tooth?: number;
  area?: string;
  role?: string;
}

/** Writes on the teeth of one visit, one command after the other, each on what it left. */
export async function teethOf(page: Page, patientId: string, visitId: string) {
  const mouth = `/clinical/patients/${patientId}/teeth?visitId=${visitId}`;
  const now = await expectCall<Mouth>(page, 200, 'GET', mouth);
  const versions = new Map(now.versions.map((v) => [v.tooth as number, v.version] as const));
  const send = async (kind: string, teeth: readonly number[], body: Said) => {
    const sent = {
      ...command(),
      kind,
      baseVersions: teeth.map((tooth) => ({ tooth, version: versions.get(tooth) ?? 0 })),
      ...body,
    };
    const path = `/clinical/visits/${visitId}/teeth`;
    const done = await expectCall<WriteTeethResult>(page, 200, 'POST', path, { commands: [sent] });
    if (done.refused.length > 0) throw new Error(JSON.stringify(done.refused));
    for (const { tooth, version } of done.mouth.versions) versions.set(tooth, version);
  };
  return {
    /** `item` on a tooth, on the teeth of a bridge, or on a part of the mouth. */
    add: (item: string, on: number | readonly Part[], said: Said = {}) => {
      const parts = typeof on === 'number' ? [{ tooth: on }] : on;
      return send(
        'add',
        parts.map((p) => p.tooth ?? 0),
        {
          item,
          parts: parts.map((p) => ({ recordId: crypto.randomUUID(), ...p })),
          ...(item === 'bridge' ? { groupId: crypto.randomUUID() } : {}),
          ...said,
        },
      );
    },
    note: (tooth: number, text: string) =>
      send('note', [tooth], { recordId: crypto.randomUUID(), tooth, text }),
    diagnosis: (tooth: number, diagnosisKind: string, text: string) =>
      send('diagnosis', [tooth], { recordId: crypto.randomUUID(), tooth, diagnosisKind, text }),
  };
}

const planned = { status: 'planned' };

/** What another visit recorded, and was signed. */
async function past(...where: Parameters<typeof teethOf>): Promise<void> {
  const { add, note } = await teethOf(...where);
  await add('missing', 18);
  await add('filling', 16, { surfaces: ['O', 'M'], status: 'done_here' });
  await add('crown', 11, { status: 'here_before', detail: 'emax' });
  await add('missing', 25);
  await add('bridge', [
    { tooth: 24, role: 'abutment' },
    { tooth: 25, role: 'pontic' },
    { tooth: 26, role: 'abutment' },
  ]);
  await add('extracted', 28, { status: 'elsewhere' });
  await add('implant', 36);
  await add('caries', 23, { surfaces: ['V'] });
  await add('caries', 14, { surfaces: ['O'] });
  await add('watch', 17);
  await add('mobility', 37, { detail: 'grade_1' });
  await add('impacted', 48);
  await add('missing', 44);
  await add('caries', 46, { surfaces: ['O'], detail: 'deep' });
  await add('periapical_lesion', 46);
  await note(46, 'حساس للبارد والحلو منذ شهر.');
}
/** Today's: the plan. */
async function plan(...where: Parameters<typeof teethOf>): Promise<void> {
  const { add, diagnosis } = await teethOf(...where);
  await add('root_canal', 46, planned);
  await add('crown', 46, planned);
  await add('filling', 14, { ...planned, surfaces: ['O'] });
  await add('extracted', 48, { ...planned, reason: 'impaction' });
  await add('implant', 44, planned);
  await add('scaling', [{ area: 'mouth' }], planned);
  await diagnosis(46, 'pulp', 'التهاب لب غير ردود');
}

export async function seedTeeth({
  owner,
  admin,
  clinicId,
  join,
  seed = 2026_12_29,
}: DentalOptions): Promise<DentalWorld> {
  const random = createRandom(seed);
  const person = (sex: 'male' | 'female', adult = true) =>
    generatePersonName(random, { sex, adult, region: 'aleppo' });
  await expectCall(admin, 200, 'PUT', `/platform/clinics/${clinicId}/overrides/pack.dental`, {
    value: true,
    reason: 'عيادة أسنان تجريبية',
  });
  const { active } = await expectCall<BranchList>(owner, 200, 'GET', '/branches');
  const branchId = active[0]?.id;
  if (branchId === undefined) throw new Error('the clinic has no branch');
  const type = await expectCall<AppointmentType>(
    owner,
    201,
    'POST',
    '/scheduling/appointment-types',
    {
      name: 'معاينة أسنان',
      durationMinutes: 30,
      bufferMinutes: 0,
      colour: 'plum',
      doctorIds: null,
      roomIds: [],
    },
  );
  const add = async (
    role: string,
    title: string,
    extra: Record<string, unknown>,
  ): Promise<A04Member> => {
    const who = person('female');
    const name = `${title}${who.given} ${who.father} ${who.family}`;
    const phone = generatePhone(random, 'SY');
    const { member, link } = await expectCall<MemberAdded>(owner, 201, 'POST', '/team/members', {
      name,
      phone,
      ...extra,
      roles: [{ role, branchId: role === 'doctor' ? null : branchId }],
    });
    return { id: member.id, name, phone, link: link.url };
  };
  const dentist = await addQueueDoctor(owner, branchId, await add('doctor', 'د. ', {}));
  const dentistPage = await join(dentist);
  await showDoctor(dentistPage, admin, dentist, 'dental');
  const assistant = await add('assistant', '', {
    permissions: [{ key: 'dental.chart.assist', granted: true }],
  });
  const assistantPage = await join(assistant);

  const visitOf = async (patientId: string, place: Record<string, unknown>) =>
    (
      await expectCall<Visit>(dentistPage, 200, 'POST', '/clinical/visits', {
        commandId: crypto.randomUUID(),
        patientId,
        branchId,
        ...place,
      })
    ).id;
  const patient = async (
    sex: 'male' | 'female',
    years: number,
    before?: (chart: PatientChart) => Promise<void>,
  ): Promise<DentalPatient> => {
    const who = person(sex, years > 17);
    const chart = await expectCall<PatientChart>(owner, 201, 'POST', '/patients', {
      id: crypto.randomUUID(),
      givenName: who.given,
      fatherName: who.father,
      familyName: who.family,
      contactPhone: generatePhone(random, 'SY'),
      sex,
      age: { value: years, unit: 'years' },
      acknowledgedCandidateIds: [],
    });
    await before?.(chart);
    const booking = await expectCall<AppointmentCard>(owner, 201, 'POST', '/appointments', {
      id: crypto.randomUUID(),
      patientId: chart.id,
      branchId,
      doctorId: dentist.id,
      typeId: type.id,
      start: null,
      queue: { date: damascusDate(), shiftId: '00:00' },
      roomId: null,
      note: null,
      source: 'phone',
      overbook: false,
    });
    await expectCall(owner, 200, 'POST', `/appointments/${booking.id}/arrive`, command());
    // A visit opens for whoever is with the dentist; the one before is done, and its draft waits.
    await next({ owner, branchId, doctorId: dentist.id });
    return { chart, visitId: await visitOf(chart.id, { appointmentId: booking.id }) };
  };

  const fresh = await patient('female', 34);
  const child = await patient('female', 8);
  const toddler = await patient('male', 4);
  const records = await patient('male', 42, async (chart) => {
    await expectCall(dentistPage, 200, 'POST', `/clinical/patients/${chart.id}/history`, {
      type: 'medication',
      name: 'وارفارين',
      anticoagulant: true,
      flagged: true,
    });
    const visitId = await visitOf(chart.id, { visitTypeId: type.id });
    await past(dentistPage, chart.id, visitId);
    const path = `/clinical/visits/${visitId}`;
    const read = await expectCall<Visit>(dentistPage, 200, 'GET', path);
    await expectCall(dentistPage, 200, 'POST', `${path}/sign`, {
      expectVersion: read.version,
      expectServices: read.servicesVersion,
    });
  });
  await plan(dentistPage, records.chart.id, records.visitId);
  return {
    branchId,
    typeId: type.id,
    dentist,
    dentistPage,
    assistant,
    assistantPage,
    records,
    fresh,
    child,
    toddler,
  };
}
