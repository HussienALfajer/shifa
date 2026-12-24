// The world of the A-06-04b invoice tests: A-05's reception day (a clinic whose branch is at 06:xx
// now, a desk with a registered device, doctors working every day, slots bookable today), the
// clinic's base USD with rates entered by the owner (SYP 130 and TRY 40 per USD), an accountant
// (discount above the limit, void), a second clinic, and services: «معاينة» SYP 1,500.00 that the
// day's appointment type starts with, «زرعة» USD 50.00 and «تنظيف» TRY 200.00. Helpers call the
// invoice routes and read the clinic's rows as the superuser.
import { randomUUID } from 'node:crypto';
import { Invoice, InvoiceVoidResult } from '@shifa/contracts';
import { auditEvent, invoice, realtimeOutbox } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, like } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { type DayWorld, dayWorld, type Member, slotAt } from '../queue/support.ts';
import { get, post, put } from '../scheduling/support.ts';
import type { Clinic } from '../team/support.ts';
import { createService } from './services-support.ts';

export interface InvoiceWorld {
  day: DayWorld;
  owner: string;
  desk: Member;
  doctor: Member;
  otherDoctor: Member;
  accountant: Member;
  assistant: Member;
  foreign: Clinic;
  branchId: string;
  services: { visit: string; implant: string; cleaning: string };
}

export async function invoiceWorld(
  seed: number,
  options: Parameters<typeof dayWorld>[1] = {},
): Promise<InvoiceWorld> {
  const day = await dayWorld(seed, options);
  const { owner } = day;
  const doctor = await day.doctor();
  const otherDoctor = await day.doctor();
  const accountant = await day.member('accountant');
  const assistant = await day.member('assistant');
  const foreign = await day.world.clinic();
  const branchId = day.clinic.branchId;
  for (const [currency, receive] of [
    ['SYP', '130'],
    ['TRY', '40'],
  ] as const) {
    const res = await post(
      day.world.app,
      '/billing/rates',
      { currency, scope: 'clinic', receive },
      owner,
    );
    if (res.statusCode !== 201) throw new Error(`rate: ${String(res.statusCode)} ${res.body}`);
  }
  const visit = await createService(day.world.app, owner, {
    name: 'معاينة',
    currency: 'SYP',
    price: '150000',
    appointmentTypeIds: [day.typeId],
  });
  const implant = await createService(day.world.app, owner, {
    name: 'زرعة',
    currency: 'USD',
    price: '5000',
  });
  const cleaning = await createService(day.world.app, owner, {
    name: 'تنظيف',
    currency: 'TRY',
    price: '20000',
  });
  return {
    day,
    owner,
    desk: day.desk,
    doctor,
    otherDoctor,
    accountant,
    assistant,
    foreign,
    branchId,
    services: { visit: visit.id, implant: implant.id, cleaning: cleaning.id },
  };
}

/** A slot of `doctor` today at `time` for a new chart: the appointment and its chart. */
export async function visitOf(
  w: InvoiceWorld,
  time: string,
  doctor = w.doctor,
): Promise<{ appointmentId: string; patientId: string }> {
  const card = await slotAt(w.day, doctor.membershipId, time);
  return { appointmentId: card.id, patientId: card.patient.id };
}

export const commandOf = (w: InvoiceWorld) => ({
  commandId: randomUUID(),
  deviceTime: w.day.clock.now().toISOString(),
});

export function openOf(
  w: InvoiceWorld,
  body: Record<string, unknown>,
  cookie = w.desk.cookie,
): Promise<LightMyRequestResponse> {
  return post(
    w.day.world.app,
    '/billing/invoices',
    { ...commandOf(w), branchId: w.branchId, doctorMemberId: w.doctor.membershipId, ...body },
    cookie,
  );
}

export function parsed(res: LightMyRequestResponse, status = 200): Invoice {
  if (res.statusCode !== status) {
    throw new Error(`invoice: ${String(res.statusCode)} ${res.body}`);
  }
  return Invoice.parse(res.json());
}

/** A draft for today's visit of `doctor` at `time` (the type's service first). */
export async function openedFor(w: InvoiceWorld, time: string, doctor = w.doctor) {
  const visit = await visitOf(w, time, doctor);
  const res = await openOf(w, { ...visit, doctorMemberId: doctor.membershipId });
  return { ...visit, invoice: parsed(res, 201) };
}

export const readOf = (w: InvoiceWorld, id: string, cookie = w.desk.cookie) =>
  get(w.day.world.app, `/billing/invoices/${id}`, cookie);

export const putOf = (
  w: InvoiceWorld,
  inv: { id: string; version: number },
  body: Record<string, unknown>,
  cookie = w.desk.cookie,
) =>
  put(
    w.day.world.app,
    `/billing/invoices/${inv.id}`,
    { expectVersion: inv.version, ...body },
    cookie,
  );

export const currencyOf = (
  w: InvoiceWorld,
  inv: { id: string; version: number },
  currency: string,
  cookie = w.desk.cookie,
) =>
  post(
    w.day.world.app,
    `/billing/invoices/${inv.id}/currency`,
    { expectVersion: inv.version, currency },
    cookie,
  );

export const issueOf = (
  w: InvoiceWorld,
  inv: { id: string; version: number },
  cookie = w.desk.cookie,
  command = commandOf(w),
) =>
  post(
    w.day.world.app,
    `/billing/invoices/${inv.id}/issue`,
    { ...command, expectVersion: inv.version },
    cookie,
  );

export const voidOf = (
  w: InvoiceWorld,
  inv: { id: string; version: number },
  body: Record<string, unknown>,
  cookie = w.accountant.cookie,
) =>
  post(
    w.day.world.app,
    `/billing/invoices/${inv.id}/void`,
    { expectVersion: inv.version, reasonCode: 'wrong_service', ...body },
    cookie,
  );

export function voided(res: LightMyRequestResponse): InvoiceVoidResult {
  if (res.statusCode !== 200) throw new Error(`void: ${String(res.statusCode)} ${res.body}`);
  return InvoiceVoidResult.parse(res.json());
}

export const labCostOf = (
  w: InvoiceWorld,
  inv: { id: string; version: number },
  lineId: string,
  amount: string | null,
  cookie = w.desk.cookie,
) =>
  put(
    w.day.world.app,
    `/billing/invoices/${inv.id}/lines/${lineId}/lab-cost`,
    { expectVersion: inv.version, amount },
    cookie,
  );

interface InvoiceError {
  code: string;
  details?: { path: string; reason?: string }[];
  limitPct?: string;
  lockReason?: string;
  paid?: { currency: string; minor: string };
  invoice?: Invoice;
}

export const invoiceError = (res: LightMyRequestResponse) =>
  res.json<{ error: InvoiceError }>().error;
export const invoiceReason = (res: LightMyRequestResponse) =>
  invoiceError(res).details?.[0]?.reason;

const db = () => superuserDb(workerDatabaseName());

/** The clinic's `billing.*` invoice audit rows, oldest first. */
export function invoiceAudit(tenantId: string) {
  return db()
    .select()
    .from(auditEvent)
    .where(and(eq(auditEvent.tenantId, tenantId), like(auditEvent.event, 'billing.%')))
    .orderBy(asc(auditEvent.at));
}

/** The `billing.invoice` signals written for the clinic. */
export async function invoiceSignals(tenantId: string) {
  const rows = await db()
    .select()
    .from(realtimeOutbox)
    .where(eq(realtimeOutbox.tenantId, tenantId));
  return rows.map((r) => r.payload).filter((p) => p['kind'] === 'billing.invoice');
}

/**
 * Sets what A-06-06 and A-06-07 write: a part payment's amount (the state moves to partly paid
 * with it, as the invoice guard requires) and the currency lock.
 */
export async function markPaid(
  id: string,
  set: { paidMinor?: bigint; currencyLock?: 'payment' | 'deposit' },
): Promise<void> {
  const state = set.paidMinor === undefined ? {} : { state: 'partly_paid' as const };
  await db()
    .update(invoice)
    .set({ ...set, ...state })
    .where(eq(invoice.id, id));
}
