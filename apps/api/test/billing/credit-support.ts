// Helpers of the A-06-07 tests (deposits, credit, refunds, plans, the patient's balance and
// commission rules) over A-06-06's payment world: calls of the new routes, their parsed answers
// and errors, and the clinic's credit ledger, refund rows and audit rows read as the superuser.
import {
  CommissionDoctor,
  CommissionRules,
  type Invoice,
  PatientBalance,
  PatientMovements,
  RefundPreview,
  RefundResult,
} from '@shifa/contracts';
import {
  auditEvent,
  cashMovement,
  installment,
  installmentPlan,
  patientCreditEntry,
  paymentAllocation,
} from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, inArray, like, sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { get, post, put } from '../scheduling/support.ts';
import { commandOf, type InvoiceWorld } from './invoices-support.ts';
import { seenNow } from './payments-support.ts';

const db = () => superuserDb(workerDatabaseName());

export interface CreditPayBody {
  kind?: 'payment' | 'deposit';
  invoiceIds?: string[];
  patientId?: string;
  tenders?: Record<string, unknown>[];
  changeCurrencies?: string[];
  residue?: 'rounding' | 'credit';
  useCredit?: string;
  commandId?: string;
}

/** `POST /billing/payments` as a deposit (default) or a payment spending credit. */
export const depositOf = async (w: InvoiceWorld, body: CreditPayBody, cookie = w.desk.cookie) =>
  post(
    w.day.world.app,
    '/billing/payments',
    {
      ...commandOf(w),
      kind: 'deposit',
      invoiceIds: [],
      tenders: [],
      changeCurrencies: [],
      ratesSeen: await seenNow(w),
      ...body,
    },
    cookie,
  );

/** `POST /billing/payments/preview` with the same defaults. */
export const depositPreviewOf = (
  w: InvoiceWorld,
  body: Omit<CreditPayBody, 'commandId'>,
  cookie = w.desk.cookie,
) =>
  post(
    w.day.world.app,
    '/billing/payments/preview',
    { kind: 'deposit', invoiceIds: [], tenders: [], changeCurrencies: [], ...body },
    cookie,
  );

export interface RefundBody {
  invoiceId?: string;
  receiptId?: string;
  patientId?: string;
  reasonCode?: string;
  note?: string;
  to?: 'cash' | 'credit';
  lines?: { currency: string; amount: string }[];
  commandId?: string;
}

export const refundOf = (w: InvoiceWorld, body: RefundBody, cookie = w.accountant.cookie) =>
  post(
    w.day.world.app,
    '/billing/refunds',
    { ...commandOf(w), reasonCode: 'patient_request', to: 'cash', ...body },
    cookie,
  );

export const refundPreviewOf = (
  w: InvoiceWorld,
  body: Omit<RefundBody, 'reasonCode' | 'note' | 'commandId'>,
  cookie = w.accountant.cookie,
) => post(w.day.world.app, '/billing/refunds/preview', { to: 'cash', ...body }, cookie);

export function refunded(res: LightMyRequestResponse): RefundResult {
  if (res.statusCode !== 201) throw new Error(`refund: ${String(res.statusCode)} ${res.body}`);
  return RefundResult.parse(res.json());
}

export function refundPreviewed(res: LightMyRequestResponse): RefundPreview {
  if (res.statusCode !== 200) throw new Error(`preview: ${String(res.statusCode)} ${res.body}`);
  return RefundPreview.parse(res.json());
}

export const planOf = (
  w: InvoiceWorld,
  inv: { id: string; version: number },
  body: { downPayment: string; installments: { dueDate: string; amount: string }[] },
  cookie = w.desk.cookie,
) =>
  put(
    w.day.world.app,
    `/billing/invoices/${inv.id}/plan`,
    { expectVersion: inv.version, ...body },
    cookie,
  );

export const balanceOf = (w: InvoiceWorld, patientId: string, cookie = w.desk.cookie) =>
  get(w.day.world.app, `/billing/patients/${patientId}/balance`, cookie);

export function balanceBody(res: LightMyRequestResponse): PatientBalance {
  if (res.statusCode !== 200) throw new Error(`balance: ${String(res.statusCode)} ${res.body}`);
  return PatientBalance.parse(res.json());
}

export const movementsOfPatient = (
  w: InvoiceWorld,
  patientId: string,
  cursor?: string,
  cookie = w.desk.cookie,
) =>
  get(
    w.day.world.app,
    `/billing/patients/${patientId}/movements${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
    cookie,
  );

export function movementsBody(res: LightMyRequestResponse): PatientMovements {
  if (res.statusCode !== 200) throw new Error(`movements: ${String(res.statusCode)} ${res.body}`);
  return PatientMovements.parse(res.json());
}

export const rulesOf = (w: InvoiceWorld, cookie = w.owner) =>
  get(w.day.world.app, '/billing/commission-rules', cookie);

export function rulesBody(res: LightMyRequestResponse): CommissionRules {
  if (res.statusCode !== 200) throw new Error(`rules: ${String(res.statusCode)} ${res.body}`);
  return CommissionRules.parse(res.json());
}

export const ruleOf = (w: InvoiceWorld, body: Record<string, unknown>, cookie = w.owner) =>
  post(w.day.world.app, '/billing/commission-rules', body, cookie);

export function ruleBody(res: LightMyRequestResponse): CommissionDoctor {
  if (res.statusCode !== 201) throw new Error(`rule: ${String(res.statusCode)} ${res.body}`);
  return CommissionDoctor.parse(res.json());
}

interface CreditError {
  code: string;
  details?: { path: string; reason?: string }[];
  cap?: { base: { currency: string; minor: string }; perCurrency: unknown[] };
  difference?: { currency: string; minor: string };
  paid?: { currency: string; minor: string };
  invoice?: Invoice;
}

export const creditError = (res: LightMyRequestResponse) =>
  res.json<{ error: CreditError }>().error;
export const creditReason = (res: LightMyRequestResponse) => creditError(res).details?.[0]?.reason;

/** A chart's credit ledger, oldest first. */
export function creditOf(patientIds: readonly string[]) {
  return db()
    .select()
    .from(patientCreditEntry)
    .where(inArray(patientCreditEntry.patientId, [...patientIds]))
    .orderBy(asc(patientCreditEntry.createdAt), asc(patientCreditEntry.id));
}

/** Σ of a chart's credit ledger (base minor units). */
export async function creditSum(patientId: string): Promise<bigint> {
  const rows = await creditOf([patientId]);
  return rows.reduce((s, r) => s + r.amountMinor, 0n);
}

/** A receipt's drawer movements of one kind. */
export function movementsOfKind(receiptId: string, kind: 'sale' | 'refund' | 'change') {
  return db()
    .select()
    .from(cashMovement)
    .where(and(eq(cashMovement.receiptId, receiptId), eq(cashMovement.kind, kind)))
    .orderBy(asc(cashMovement.currency));
}

/** An invoice's allocation rows (payments positive, refunds negative), oldest first. */
export function allocationsOfInvoice(invoiceId: string) {
  return db()
    .select()
    .from(paymentAllocation)
    .where(eq(paymentAllocation.invoiceId, invoiceId))
    .orderBy(asc(paymentAllocation.id));
}

/** The clinic's audit rows of `event`, oldest first. */
export function auditOf(tenantId: string, event: string) {
  return db()
    .select()
    .from(auditEvent)
    .where(and(eq(auditEvent.tenantId, tenantId), like(auditEvent.event, event)))
    .orderBy(asc(auditEvent.at));
}

/** `YYYY-MM-DD` `days` after `day`. */
export function dayPlus(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Moves every due date of an invoice's plan `days` back, as the superuser with triggers off (a
 * test-only rewrite: a plan is never saved with a past date, and the clock cannot move weeks).
 */
export async function shiftPlanBack(invoiceId: string, days: number): Promise<void> {
  await db().transaction(async (tx) => {
    await tx.execute(sql`select set_config('session_replication_role', 'replica', true)`);
    const [plan] = await tx
      .select({ id: installmentPlan.id })
      .from(installmentPlan)
      .where(eq(installmentPlan.invoiceId, invoiceId));
    if (!plan) throw new Error('no plan');
    await tx
      .update(installment)
      .set({ dueDate: sql`${installment.dueDate} - ${days}::int` })
      .where(eq(installment.planId, plan.id));
  });
}
