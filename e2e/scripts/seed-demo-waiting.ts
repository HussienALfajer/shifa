// What waits for each role in the demo's first clinic (seed-demo.ts; spec A-13, slice A-13-02), so the
// home page has something of every kind to show: a visit left unsigned past the clinic's hours
// (doctor, owner), a counted drawer with a difference and an installment past its day (owner,
// accounts), tomorrow's booking of a doctor on leave (doctor, reception, owner) and a patient a doctor
// wants back whom nobody booked (reception). Through the real API; only the two dates that must be in
// the past are moved there afterwards (`rewritePast()`).
import type { Page } from '@playwright/test';
import type { AppointmentCard, Invoice, Session, Visit } from '@shifa/contracts';
import { expectCall } from '../support/page.ts';
import { dueInThePast, startedInThePast } from '../support/past.ts';
import { damascusDate } from './seed-a04.ts';
import { command } from './seed-a05.ts';
import { type Booked, book, type Day, invoice, type Prices } from './seed-demo-day.ts';

const DAYS_LATE = 3;

/** A visit of the doctor's without an appointment, with something written in it. */
async function visitOf(day: Day, { chart }: Booked, plan: string): Promise<string> {
  const { id } = await expectCall<Visit>(day.doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: chart.id,
    visitTypeId: day.typeId,
    branchId: day.branchId,
  });
  await expectCall(day.doctor, 200, 'PUT', `/clinical/visits/${id}/note`, {
    ...command(),
    sections: [{ linkId: 'plan', text: plan, baseVersion: 0 }],
  });
  return id;
}

/** Reception counts less than the drawer should hold: the difference waits for a decision. */
async function shortDrawer(reception: Page, branchId: string): Promise<void> {
  const open = await expectCall<Session>(reception, 201, 'POST', '/billing/sessions', {
    branchId,
    float: [{ currency: 'SYP', minor: '5000000' }],
  });
  await expectCall(reception, 200, 'POST', `/billing/sessions/${open.id}/count`, {
    commandId: crypto.randomUUID(),
    counts: open.perCurrency.map(({ currency }) => ({
      currency,
      amount: currency === 'SYP' ? '4000000' : '0',
    })),
  });
}

export async function seedWaiting(day: Day, reception: Page, prices: Prices): Promise<void> {
  const { owner, branchId, doctorId } = day;
  const tomorrow = damascusDate(1);
  const leave = await book(day, 14, { doctorId, queue: { date: tomorrow, shiftId: '00:00' } });
  await expectCall<AppointmentCard>(owner, 201, 'POST', '/scheduling/exceptions', {
    branchId,
    kind: 'leave',
    memberId: doctorId,
    from: tomorrow,
    to: tomorrow,
    startTime: null,
    endTime: null,
    mode: null,
    stepMinutes: null,
    capacity: null,
    reasonKey: 'travel',
    reasonText: null,
  });

  const late = await visitOf(day, leave, 'تحليل دم صائم، ثم مراجعة.');
  await startedInThePast(late, 48);
  // Somebody without a booking to come: the one above has tomorrow's.
  const seen = await book(day, 15, {
    doctorId,
    queue: { date: damascusDate(), shiftId: '00:00' },
  });
  const back = await visitOf(day, seen, 'مراجعة لقراءة التحليل.');
  await expectCall(day.doctor, 200, 'PUT', `/clinical/visits/${back}/follow-up`, {
    commandId: crypto.randomUUID(),
    interval: 'other',
    date: damascusDate(2),
  });

  const owed = await invoice(day, leave.chart, prices.braces);
  const planned = await expectCall<Invoice>(
    owner,
    200,
    'PUT',
    `/billing/invoices/${owed.id}/plan`,
    {
      expectVersion: owed.version,
      downPayment: '300000',
      installments: [30, 60, 90].map((days) => ({ dueDate: damascusDate(days), amount: '300000' })),
    },
  );
  const first = planned.plan?.installments[0];
  if (!first) throw new Error('the plan has no installment');
  await dueInThePast(first.id, damascusDate(-DAYS_LATE));

  await shortDrawer(reception, branchId);
}
