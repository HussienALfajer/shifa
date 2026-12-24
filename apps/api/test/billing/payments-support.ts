// The world of the A-06-06 payment tests: A-06-04b's invoice world (a branch at 06:xx now, the base
// USD, the services «معاينة» SYP 1,500.00, «زرعة» USD 50.00 and «تنظيف» TRY 200.00) with split
// rates entered by the owner (SYP receive 130 / give 128, TRY receive 40 / give 39.5 per USD), the
// desk's cash session open in the branch with a float of 5,000 SYP, 1,000 TRY and 100 USD, and a
// second branch «فرع اعزاز». Helpers issue invoices for a chart, call the payment and receipt
// routes, and read the clinic's receipt rows, movements and allocations as the superuser.
import { randomUUID } from 'node:crypto';
import {
  type Invoice,
  PaymentPreview,
  PaymentResult,
  RatesNow,
  Receipt,
  ReceiptPrint,
  Session,
} from '@shifa/contracts';
import {
  auditEvent,
  cashMovement,
  cashSession,
  cashSessionCurrency,
  paymentAllocation,
  receipt,
  receiptLine,
} from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { DAY, type Member } from '../queue/support.ts';
import { get, patch, post } from '../scheduling/support.ts';
import { addBranch } from '../team/support.ts';
import {
  commandOf,
  type InvoiceWorld,
  invoiceWorld,
  issueOf,
  openOf,
  parsed,
  putOf,
  visitOf,
} from './invoices-support.ts';

export interface PaymentWorld extends InvoiceWorld {
  /** «فرع اعزاز». */
  second: string;
  /** The desk's open session in the main branch. */
  session: Session;
}

/** A float of 5,000 SYP, 1,000 TRY and 100 USD in minor units. */
export const FLOAT = [
  { currency: 'SYP', minor: '500000' },
  { currency: 'TRY', minor: '100000' },
  { currency: 'USD', minor: '10000' },
];

export async function paymentWorld(
  seed: number,
  options: Parameters<typeof invoiceWorld>[1] = {},
): Promise<PaymentWorld> {
  const w = await invoiceWorld(seed, options);
  for (const [currency, receive, give] of [
    ['SYP', '130', '128'],
    ['TRY', '40', '39.5'],
  ] as const) {
    const res = await post(
      w.day.world.app,
      '/billing/rates',
      { currency, scope: 'clinic', receive, give },
      w.owner,
    );
    if (res.statusCode !== 201) throw new Error(`rate: ${String(res.statusCode)} ${res.body}`);
  }
  const second = await addBranch(w.day.clinic.clinicId, 'فرع اعزاز');
  const session = await openSession(w, w.desk);
  return { ...w, second, session };
}

/** Opens `m`'s cash session in `branchId` with the world's float. */
export async function openSession(
  w: InvoiceWorld,
  m: Member,
  branchId = w.branchId,
): Promise<Session> {
  const res = await post(
    w.day.world.app,
    '/billing/sessions',
    { branchId, float: FLOAT },
    m.cookie,
  );
  if (res.statusCode !== 201) throw new Error(`open: ${String(res.statusCode)} ${res.body}`);
  return Session.parse(res.json());
}

export interface LineOf {
  serviceId: string;
  quantity?: number;
  discount?: { kind: 'amount' | 'percent'; value: string };
}

/** Opens a draft for `patientId` (no appointment), sets its lines and discount, and issues it. */
export async function issuedFor(
  w: InvoiceWorld,
  patientId: string,
  lines: readonly LineOf[],
  options: {
    discount?: { kind: 'amount' | 'percent'; value: string };
    branchId?: string;
    doctor?: Member;
  } = {},
): Promise<Invoice> {
  const doctor = options.doctor ?? w.doctor;
  const draft = parsed(
    await openOf(w, {
      patientId,
      branchId: options.branchId ?? w.branchId,
      doctorMemberId: doctor.membershipId,
    }),
    201,
  );
  const filled = parsed(
    await putOf(w, draft, {
      lines: lines.map((l) => ({
        serviceId: l.serviceId,
        quantity: l.quantity ?? 1,
        ...(l.discount ? { discount: l.discount } : {}),
      })),
      ...(options.discount ? { discount: options.discount } : {}),
    }),
  );
  return parsed(await issueOf(w, filled));
}

/** A new chart (booked at `time` with `doctor`) and an issued invoice of `lines` for it. */
export async function issued(
  w: InvoiceWorld,
  time: string,
  lines: readonly LineOf[],
  options: Parameters<typeof issuedFor>[3] = {},
): Promise<{ patientId: string; invoice: Invoice }> {
  const { patientId } = await visitOf(w, time, options.doctor ?? w.doctor);
  return { patientId, invoice: await issuedFor(w, patientId, lines, options) };
}

export const money = (currency: string, minor: string) => ({ currency, minor });

export async function ratesNowOf(w: InvoiceWorld, branchId = w.branchId): Promise<RatesNow> {
  const res = await get(w.day.world.app, `/billing/rates/now?branchId=${branchId}`, w.desk.cookie);
  if (res.statusCode !== 200) throw new Error(`rates: ${String(res.statusCode)} ${res.body}`);
  return RatesNow.parse(res.json());
}

/** The ids of the rates in force now (what an open dialog sends back as `ratesSeen`). */
export async function seenNow(w: InvoiceWorld, branchId = w.branchId): Promise<string[]> {
  const now = await ratesNowOf(w, branchId);
  return now.rates.flatMap((r) => (r.current ? [r.current.id] : []));
}

export interface PayBody {
  invoiceIds: string[];
  tenders: Record<string, unknown>[];
  changeCurrencies?: string[];
  residue?: 'rounding' | 'credit';
  ratesSeen?: string[];
  allocation?: { invoiceId: string; lineId: string; amount: string }[];
  kind?: string;
  commandId?: string;
}

export async function payOf(
  w: InvoiceWorld,
  body: PayBody,
  cookie = w.desk.cookie,
): Promise<LightMyRequestResponse> {
  return post(
    w.day.world.app,
    '/billing/payments',
    {
      ...commandOf(w),
      kind: 'payment',
      changeCurrencies: [],
      ...body,
      ratesSeen: body.ratesSeen ?? (await seenNow(w)),
    },
    cookie,
  );
}

export function previewOf(
  w: InvoiceWorld,
  body: Omit<PayBody, 'ratesSeen' | 'allocation' | 'kind' | 'commandId'>,
  cookie = w.desk.cookie,
): Promise<LightMyRequestResponse> {
  return post(
    w.day.world.app,
    '/billing/payments/preview',
    { changeCurrencies: [], ...body },
    cookie,
  );
}

export function paid(res: LightMyRequestResponse, status = 201): PaymentResult {
  if (res.statusCode !== status) throw new Error(`pay: ${String(res.statusCode)} ${res.body}`);
  return PaymentResult.parse(res.json());
}

export function previewed(res: LightMyRequestResponse): PaymentPreview {
  if (res.statusCode !== 200) throw new Error(`preview: ${String(res.statusCode)} ${res.body}`);
  return PaymentPreview.parse(res.json());
}

export const receiptOf = (w: InvoiceWorld, id: string, cookie = w.desk.cookie) =>
  get(w.day.world.app, `/billing/receipts/${id}`, cookie);

export function receiptBody(res: LightMyRequestResponse): Receipt {
  if (res.statusCode !== 200) throw new Error(`receipt: ${String(res.statusCode)} ${res.body}`);
  return Receipt.parse(res.json());
}

export const printOf = (w: InvoiceWorld, id: string, width: string, cookie = w.desk.cookie) =>
  get(w.day.world.app, `/billing/receipts/${id}/print?width=${width}`, cookie);

export function printBody(res: LightMyRequestResponse): ReceiptPrint {
  if (res.statusCode !== 200) throw new Error(`print: ${String(res.statusCode)} ${res.body}`);
  return ReceiptPrint.parse(res.json());
}

interface PaymentError {
  code: string;
  details?: { path: string; reason?: string }[];
  invoiceId?: string;
  state?: string;
  rates?: RatesNow;
  currency?: string;
  maxPct?: string;
}

export const payError = (res: LightMyRequestResponse) => res.json<{ error: PaymentError }>().error;
export const payReason = (res: LightMyRequestResponse) => payError(res).details?.[0]?.reason;

/** Switches a sensitive key on or off for a member (the owner's team route). */
export async function setKey(
  w: InvoiceWorld,
  m: Member,
  key: string,
  granted: boolean,
): Promise<void> {
  const res = await patch(
    w.day.world.app,
    `/team/members/${m.membershipId}`,
    { permissions: [{ key, granted }] },
    w.owner,
  );
  if (res.statusCode !== 200) throw new Error(`key: ${String(res.statusCode)} ${res.body}`);
}

const db = () => superuserDb(workerDatabaseName());

/** The receipt rows of the clinic, oldest first. */
export function receiptsOf(tenantId: string) {
  return db()
    .select()
    .from(receipt)
    .where(eq(receipt.tenantId, tenantId))
    .orderBy(asc(receipt.createdAt), asc(receipt.id));
}

export function linesOfReceipt(receiptId: string) {
  return db()
    .select()
    .from(receiptLine)
    .where(eq(receiptLine.receiptId, receiptId))
    .orderBy(asc(receiptLine.position));
}

/** A receipt's drawer movements, oldest first. */
export function movementsOf(receiptId: string) {
  return db()
    .select()
    .from(cashMovement)
    .where(eq(cashMovement.receiptId, receiptId))
    .orderBy(asc(cashMovement.currency), asc(cashMovement.nonCash));
}

export function allocationsOf(receiptId: string) {
  return db()
    .select()
    .from(paymentAllocation)
    .where(eq(paymentAllocation.receiptId, receiptId))
    .orderBy(asc(paymentAllocation.id));
}

/** The clinic's `billing.rate_override_applied` audit rows. */
export function overrideAudit(tenantId: string) {
  return db()
    .select()
    .from(auditEvent)
    .where(
      and(eq(auditEvent.tenantId, tenantId), eq(auditEvent.event, 'billing.rate_override_applied')),
    )
    .orderBy(asc(auditEvent.at));
}

/** A session of `m` in `branchId` opened yesterday and never closed (as the superuser). */
export async function leftOpen(w: InvoiceWorld, m: Member, branchId = w.branchId): Promise<string> {
  const id = randomUUID();
  await db()
    .insert(cashSession)
    .values({
      tenantId: w.day.clinic.clinicId,
      id,
      branchId,
      memberId: m.membershipId,
      branchDay: addDays(DAY, -1),
      openedAt: new Date(w.day.clock.now().getTime() - 24 * 3_600_000),
      openedBy: m.userId,
    });
  await db()
    .insert(cashSessionCurrency)
    .values(
      (['SYP', 'TRY', 'USD'] as const).map((currency) => ({
        tenantId: w.day.clinic.clinicId,
        sessionId: id,
        currency,
        floatMinor: 100000n,
      })),
    );
  return id;
}

export { commandOf, get, post };
