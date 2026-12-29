// Today in the demo's first clinic (seed-demo.ts): one doctor's queue under way, with every state a
// day has (done, with the doctor, waiting, emergency, no-show, cancelled, not arrived), times of a
// second doctor later today, three visits, and invoices paid in pounds, dollars and lira, in part,
// by installments and not yet. Through the real API, so each record is one the product would make.
import type { Page } from '@playwright/test';
import type {
  AppointmentCard,
  AppointmentDetail,
  BillingSettings,
  Invoice,
  PatientChart,
  QueueToday,
  RatesNow,
  Visit,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { expectCall } from '../support/page.ts';
import { type A04Member, damascusAt, damascusDate } from './seed-a04.ts';
import { addMember, command } from './seed-a05.ts';

const random = createRandom(2026_12_27);

/** A doctor who gives numbers from midnight to midnight, so the demo works at any hour. */
export async function addQueueDoctor(
  owner: Page,
  branchId: string,
  /** Already a member; otherwise one is added. */
  member?: A04Member,
): Promise<A04Member> {
  const doctor = member ?? (await addMember(owner, 'doctor', null));
  await expectCall(owner, 200, 'PUT', `/scheduling/schedules/${doctor.id}`, {
    branchId,
    stepMinutes: 15,
    overbookLimit: 2,
    effectiveUntil: null,
    expectedUpdatedAt: null,
    shifts: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      weekday,
      start: '00:00',
      end: '24:00',
      mode: 'queue',
      capacity: 40,
    })),
  });
  return doctor;
}

export interface Day {
  owner: Page;
  /** The queue doctor's own page: visits are theirs. */
  doctor: Page;
  branchId: string;
  doctorId: string;
  onlineDoctorId: string;
  typeId: string;
  /** The last booked patient's phone: the patient app signs in with it. */
  patientPhone: string;
}

export interface Booked {
  chart: PatientChart;
  booking: AppointmentCard;
}

/** The next `count` quarters of an hour today, half an hour from now at the earliest. */
export function timesLeftToday(count: number, now = Date.now()): string[] {
  const quarter = 15 * 60_000;
  const first = Math.ceil((now + 2 * quarter) / quarter) * quarter;
  const end = new Date(damascusAt(damascusDate(1), '00:00')).getTime();
  return Array.from({ length: count }, (_, i) => first + i * 2 * quarter)
    .filter((at) => at + quarter <= end)
    .map((at) => new Date(at).toISOString());
}

export async function book(
  day: Day,
  index: number,
  place: Record<string, unknown>,
  phone?: string,
) {
  const sex = index % 2 === 0 ? 'female' : 'male';
  const who = generatePersonName(random, { sex, adult: true, region: 'aleppo' });
  const chart = await expectCall<PatientChart>(day.owner, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    givenName: who.given,
    fatherName: who.father,
    familyName: who.family,
    contactPhone: phone ?? generatePhone(random, 'SY'),
    sex,
    age: { value: 22 + index * 4, unit: 'years' },
    acknowledgedCandidateIds: [],
  });
  const booking = await expectCall<AppointmentCard>(day.owner, 201, 'POST', '/appointments', {
    id: crypto.randomUUID(),
    patientId: chart.id,
    branchId: day.branchId,
    typeId: day.typeId,
    roomId: null,
    note: null,
    source: index % 3 === 0 ? 'in_person' : 'phone',
    overbook: false,
    start: null,
    queue: null,
    ...place,
  });
  return { chart, booking };
}

/** The doctor finishes with one patient and calls the next. */
export async function next(day: Pick<Day, 'owner' | 'branchId' | 'doctorId'>): Promise<void> {
  const today = await expectCall<QueueToday>(
    day.owner,
    200,
    'GET',
    `/queue/today?branchId=${day.branchId}`,
  );
  const card = today.cards.find((one) => one.doctor.memberId === day.doctorId);
  if (!card) throw new Error('the doctor has no queue today');
  await expectCall(day.owner, 200, 'POST', `/queue/${card.queueId}/next`, {
    ...command(),
    expectVersion: card.version,
  });
}

interface Note {
  complaint: string;
  plan: string;
  diagnosis: string;
  vitals: Record<string, string>;
}

async function visit(day: Day, { chart, booking }: Booked, note: Note, services: string[]) {
  const { doctor } = day;
  const { id } = await expectCall<Visit>(doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: chart.id,
    appointmentId: booking.id,
    branchId: day.branchId,
  });
  await expectCall(doctor, 200, 'PUT', `/clinical/visits/${id}/note`, {
    ...command(),
    sections: [
      { linkId: 'chief_complaint', text: note.complaint, baseVersion: 0 },
      { linkId: 'plan', text: note.plan, baseVersion: 0 },
    ],
  });
  await expectCall(doctor, 200, 'POST', '/clinical/vitals', {
    ...command(),
    patientId: chart.id,
    visitId: id,
    takenAt: new Date().toISOString(),
    values: note.vitals,
  });
  await expectCall(doctor, 200, 'POST', `/clinical/visits/${id}/diagnoses`, {
    ...command(),
    kind: 'free_text',
    text: note.diagnosis,
    certainty: 'provisional',
  });
  for (const serviceId of services) {
    await expectCall(doctor, 200, 'POST', `/clinical/visits/${id}/services`, {
      commandId: crypto.randomUUID(),
      serviceId,
      quantity: 1,
    });
  }
  return id;
}

async function sign(day: Day, visitId: string): Promise<void> {
  const path = `/clinical/visits/${visitId}`;
  const read = await expectCall<Visit>(day.doctor, 200, 'GET', path);
  await expectCall(day.doctor, 200, 'POST', `${path}/sign`, {
    expectVersion: read.version,
    expectServices: read.servicesVersion,
  });
}

export interface Prices {
  consultation: string;
  imaging: string;
  braces: string;
}

/** Today's rates, the prices and the owner's open drawer. */
async function openMoney({ owner, branchId }: Day): Promise<Prices> {
  const settings = await expectCall<BillingSettings>(owner, 200, 'GET', '/billing/settings');
  await expectCall(owner, 200, 'PUT', '/billing/settings', {
    expectVersion: settings.version,
    cashUnits: [
      { currency: 'SYP', unit: '10' },
      { currency: 'TRY', unit: '1' },
      { currency: 'USD', unit: '1' },
    ],
  });
  for (const [currency, receive, give] of [
    ['SYP', '145.25', '144.50'],
    ['TRY', '41.80', '41.80'],
  ]) {
    const rate = { currency, scope: 'clinic', receive, give };
    await expectCall(owner, 201, 'POST', '/billing/rates', rate);
  }
  await expectCall(owner, 201, 'POST', '/billing/sessions', {
    branchId,
    float: [{ currency: 'SYP', minor: '5000000' }],
  });
  const service = async (name: string, currency: string, price: string) =>
    (
      await expectCall<{ id: string }>(owner, 201, 'POST', '/billing/services', {
        name,
        currency,
        price,
      })
    ).id;
  return {
    consultation: await service('معاينة', 'SYP', '150000'),
    imaging: await service('تصوير شعاعي', 'USD', '500'),
    braces: await service('تقويم أسنان', 'SYP', '1200000'),
  };
}

export async function invoice(day: Day, chart: PatientChart, serviceId: string): Promise<Invoice> {
  const { owner } = day;
  const draft = await expectCall<Invoice>(owner, 201, 'POST', '/billing/invoices', {
    ...command(),
    patientId: chart.id,
    branchId: day.branchId,
    doctorMemberId: day.doctorId,
  });
  const path = `/billing/invoices/${draft.id}`;
  const filled = await expectCall<Invoice>(owner, 200, 'PUT', path, {
    expectVersion: draft.version,
    lines: [{ serviceId, quantity: 1 }],
  });
  return expectCall<Invoice>(owner, 200, 'POST', `${path}/issue`, {
    ...command(),
    expectVersion: filled.version,
  });
}

async function pay(day: Day, { id }: Invoice, currency: string, amount: string): Promise<void> {
  const now = `/billing/rates/now?branchId=${day.branchId}`;
  const { rates } = await expectCall<RatesNow>(day.owner, 200, 'GET', now);
  await expectCall(day.owner, 201, 'POST', '/billing/payments', {
    ...command(),
    kind: 'payment',
    invoiceIds: [id],
    tenders: [{ currency, amount }],
    changeCurrencies: [],
    ratesSeen: rates.flatMap((rate) => (rate.current ? [rate.current.id] : [])),
  });
}

export async function seedDay(day: Day): Promise<Prices> {
  const { owner } = day;
  const booked: Booked[] = [];
  const number = { doctorId: day.doctorId, queue: { date: damascusDate(), shiftId: '00:00' } };
  for (let i = 0; i < 10; i += 1) {
    booked.push(await book(day, i, number, i === 9 ? day.patientPhone : undefined));
  }
  for (const [i, start] of timesLeftToday(4).entries()) {
    await book(day, 10 + i, { doctorId: day.onlineDoctorId, start });
  }
  const [done, unsigned, inside, waiting, second, urgent, absent, cancelled, confirmed] = booked;
  if (!done || !unsigned || !inside || !waiting || !second || !urgent)
    throw new Error('no booking');
  if (!absent || !cancelled || !confirmed) throw new Error('no booking');

  const prices = await openMoney(day);
  const act = (one: Booked, what: string, body: unknown) =>
    expectCall(owner, 200, 'POST', `/appointments/${one.booking.id}/${what}`, body);
  /** Confirming and cancelling name the version they saw. */
  const change = async (one: Booked, what: string, body: Record<string, unknown>) => {
    const path = `/appointments/${one.booking.id}`;
    const { updatedAt } = await expectCall<AppointmentDetail>(owner, 200, 'GET', path);
    await act(one, what, { ...body, expectedUpdatedAt: updatedAt });
  };
  for (const one of [done, unsigned, inside, waiting, second, urgent]) {
    await act(one, 'arrive', command());
  }
  await next(day);
  const signed = await visit(
    day,
    done,
    {
      complaint: 'ألم في الحلق وحرارة منذ يومين.',
      plan: 'سوائل دافئة وراحة، ومراجعة بعد أسبوع إذا بقيت الحرارة.',
      diagnosis: 'التهاب بلعوم حاد',
      vitals: { systolic: '118', diastolic: '76', pulse: '82', temperature: '37.8', weight: '64' },
    },
    [],
  );
  await sign(day, signed);
  await next(day);
  await visit(
    day,
    unsigned,
    {
      complaint: 'صداع متكرر في آخر النهار.',
      plan: 'قياس الضغط يوميًا مدة أسبوعين ثم مراجعة.',
      diagnosis: 'ارتفاع ضغط قيد المتابعة',
      vitals: { systolic: '148', diastolic: '92', pulse: '78', weight: '81' },
    },
    [],
  );
  await next(day);
  await visit(
    day,
    inside,
    {
      complaint: 'سعال جاف منذ عشرة أيام.',
      plan: 'صورة صدر، ثم يُقرَّر العلاج.',
      diagnosis: 'سعال قيد الاستقصاء',
      vitals: { systolic: '122', diastolic: '80', pulse: '88', temperature: '37.1', weight: '70' },
    },
    // Not yet invoiced: reception sees it among today's unpaid.
    [prices.imaging],
  );
  await expectCall(day.doctor, 200, 'POST', `/clinical/patients/${inside.chart.id}/history`, {
    type: 'allergy',
    agent: 'بنسلين',
    reaction: 'طفح جلدي',
    severity: 'severe',
    flagged: true,
  });
  await expectCall(owner, 200, 'POST', `/queue/entries/${urgent.booking.id}/emergency`, {
    ...command(),
    reason: 'pain',
  });
  await act(absent, 'no-show', command());
  await change(cancelled, 'cancel', { reason: 'patient_request' });
  await change(confirmed, 'confirm', { channel: 'phone' });

  await pay(day, await invoice(day, done.chart, prices.consultation), 'SYP', '150000');
  await pay(day, await invoice(day, unsigned.chart, prices.imaging), 'USD', '500');
  // 200 lira of 1,500 pounds: the rest is still owed.
  await pay(day, await invoice(day, waiting.chart, prices.consultation), 'TRY', '20000');
  const planned = await invoice(day, second.chart, prices.braces);
  await expectCall(owner, 200, 'PUT', `/billing/invoices/${planned.id}/plan`, {
    expectVersion: planned.version,
    downPayment: '300000',
    installments: [30, 60, 90].map((days) => ({ dueDate: damascusDate(days), amount: '300000' })),
  });
  return prices;
}
