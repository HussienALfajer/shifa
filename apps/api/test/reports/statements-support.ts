// Helpers of the A-12-03 statement and payout tests over the billing worlds: the routes checked
// against their contracts, and what no clock of a test can do, written as the superuser with
// triggers off (test-only): doctors who joined long ago and their rules of past months.
import { randomUUID } from 'node:crypto';
import {
  type Invoice,
  MyStatements,
  PayoutPreview,
  Statement,
  type StatementHead,
  StatementList,
} from '@shifa/contracts';
import { commissionRule, invoiceLine, membership } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { shiftMonth } from '../../src/modules/reports/periods.ts';
import { labCostOf, parsed, readOf } from '../billing/invoices-support.ts';
import {
  issued,
  type LineOf,
  type PaymentWorld,
  paid,
  payOf,
} from '../billing/payments-support.ts';
import { at, DAMASCUS_DAY, type Member } from '../queue/support.ts';
import { get, post, put } from '../scheduling/support.ts';
import { issuedOn, receivedOn, rewritten } from './reports-support.ts';

/** The month a statement is open in (Damascus counts it), and the two before it: both over. */
export const NOW = DAMASCUS_DAY.slice(0, 7);
export const LAST = shiftMonth(NOW, -1);
export const PREV = shiftMonth(NOW, -2);

const db = () => superuserDb(workerDatabaseName());
export const usd = (minor: string) => ({ currency: 'USD', minor });

/**
 * The doctor joined on the first of `month`, at noon in Damascus, whose days commissions count: at
 * 08:00 in the test branch's zone it was still the day before there in a run started at 18:xx UTC.
 */
export const joinedIn = (m: Member, month: string) =>
  rewritten((tx) =>
    tx
      .update(membership)
      .set({ createdAt: new Date(`${month}-01T12:00:00+03:00`) })
      .where(eq(membership.id, m.membershipId)),
  );

export interface Rule {
  from: string;
  pct: string;
  labMode?: 'off' | 'full' | 'percent';
  labPct?: string;
}

/** A rule in force from a day of the past, entered then. */
export const ruled = (w: PaymentWorld, m: Member, { from, pct, labMode = 'off', labPct }: Rule) =>
  db()
    .insert(commissionRule)
    .values({
      tenantId: w.day.clinic.clinicId,
      memberId: m.membershipId,
      pct,
      labMode,
      labPct: labPct ?? null,
      effectiveFrom: from,
      createdBy: randomUUID(),
      createdAt: new Date(at(from, '00:00')),
    });

export interface Work {
  doctor: Member;
  lines: LineOf[];
  discount?: { kind: 'amount' | 'percent'; value: string };
  /** The lab cost of the first line, in the invoice's currency. */
  lab?: string;
  /** What is paid, and the day it was: the first on the day it was issued. */
  paid: { on: string; currency: string; amount: string }[];
}

/** The lab cost of the invoice's first line, as the desk sets it now. */
export async function labbed(w: PaymentWorld, invoiceId: string, amount: string | null) {
  const inv = parsed(await readOf(w, invoiceId));
  const [line] = await db()
    .select({ id: invoiceLine.id })
    .from(invoiceLine)
    .where(
      and(
        eq(invoiceLine.tenantId, w.day.clinic.clinicId),
        eq(invoiceLine.invoiceId, inv.id),
        eq(invoiceLine.position, 0),
      ),
    );
  const res = await labCostOf(w, inv, line?.id ?? '', amount);
  if (res.statusCode !== 200) throw new Error(`lab: ${String(res.statusCode)} ${res.body}`);
}

export async function payOn(
  w: PaymentWorld,
  invoiceId: string,
  p: Work['paid'][number],
): Promise<string> {
  const { receipt } = paid(
    await payOf(w, {
      invoiceIds: [invoiceId],
      tenders: [{ currency: p.currency, amount: p.amount }],
    }),
  );
  await receivedOn(receipt.id, p.on);
  return receipt.id;
}

/** An invoice of `doctor` at `time` today, with its payments, all moved to their days. */
export async function worked(
  w: PaymentWorld,
  time: string,
  work: Work,
): Promise<{ invoice: Invoice; receipts: string[]; patientId: string }> {
  const { invoice, patientId } = await issued(w, time, work.lines, {
    doctor: work.doctor,
    ...(work.discount ? { discount: work.discount } : {}),
  });
  if (work.lab !== undefined) await labbed(w, invoice.id, work.lab);
  const receipts: string[] = [];
  for (const p of work.paid) receipts.push(await payOn(w, invoice.id, p));
  await issuedOn(invoice.id, work.paid[0]?.on ?? `${PREV}-01`, '10:00');
  return { invoice, receipts, patientId };
}

const app = (w: PaymentWorld) => w.day.world.app;
const pathOf = (m: Member | string, month: string) =>
  `/commissions/statements/${typeof m === 'string' ? m : m.membershipId}/${month}`;

function okOf(res: LightMyRequestResponse, status: number): unknown {
  if (res.statusCode !== status)
    throw new Error(`statement: ${String(res.statusCode)} ${res.body}`);
  return res.json();
}

export const askList = (w: PaymentWorld, cookie: string, month?: string) =>
  get(app(w), `/commissions/statements${month ? `?month=${month}` : ''}`, cookie);
export const listOf = async (w: PaymentWorld, month?: string, cookie = w.owner) =>
  StatementList.parse(okOf(await askList(w, cookie, month), 200));
export const headOf = async (w: PaymentWorld, m: Member, month: string): Promise<StatementHead> => {
  const found = (await listOf(w, month)).items.find((i) => i.memberId === m.membershipId);
  if (!found) throw new Error('doctor not in the list');
  return found;
};

export const askStatement = (
  w: PaymentWorld,
  m: Member | string,
  month: string,
  cookie = w.owner,
  query = '',
) => get(app(w), `${pathOf(m, month)}${query}`, cookie);
export const statement = (res: LightMyRequestResponse, status = 200): Statement =>
  Statement.parse(okOf(res, status));
export const statementOf = async (
  w: PaymentWorld,
  m: Member,
  month: string,
  cookie = w.owner,
): Promise<Statement> => statement(await askStatement(w, m, month, cookie));

export const approve = (
  w: PaymentWorld,
  m: Member,
  month: string,
  total: string,
  extra: Record<string, unknown> = {},
  cookie = w.owner,
) =>
  post(
    app(w),
    `${pathOf(m, month)}/approve`,
    { commandId: randomUUID(), expectTotal: usd(total), ...extra },
    cookie,
  );

export const previewPayout = (
  w: PaymentWorld,
  m: Member,
  month: string,
  body: Record<string, unknown>,
  cookie = w.accountant.cookie,
) => post(app(w), `${pathOf(m, month)}/payouts/preview`, body, cookie);
export const previewed = (res: LightMyRequestResponse) => PayoutPreview.parse(okOf(res, 200));

export const payDoctor = (
  w: PaymentWorld,
  m: Member,
  month: string,
  body: Record<string, unknown>,
  cookie = w.accountant.cookie,
) => post(app(w), `${pathOf(m, month)}/payouts`, { commandId: randomUUID(), ...body }, cookie);

export const reversePayout = (
  w: PaymentWorld,
  id: string,
  body: Record<string, unknown> = {},
  cookie = w.accountant.cookie,
) =>
  post(
    app(w),
    `/commissions/payouts/${id}/reverse`,
    { commandId: randomUUID(), reason: 'دفعت مرتين', ...body },
    cookie,
  );

export const showLive = (w: PaymentWorld, m: Member | string, on: boolean, cookie = w.owner) =>
  put(app(w), `/commissions/live/${typeof m === 'string' ? m : m.membershipId}`, { on }, cookie);
export const askMine = (w: PaymentWorld, m: Member, month?: string) =>
  get(app(w), `/commissions/mine${month ? `/${month}` : ''}`, m.cookie);
export const mineOf = async (w: PaymentWorld, m: Member) =>
  MyStatements.parse(okOf(await askMine(w, m), 200));

/** The code of a refusal and what it carries. */
export const refused = (
  res: LightMyRequestResponse,
): { status: number; code: string; [extra: string]: unknown } => ({
  status: res.statusCode,
  ...res.json<{ error: { code: string } }>().error,
});
/** Each line as its day, what was collected, the lab cost, the rate and the share. */
export const linesOf = (s: Statement) =>
  s.lines.map((l) => [l.on, l.collected.minor, l.labCost.minor, l.pct, l.share.minor]);
export const adjustmentsOf = (s: Statement) =>
  s.adjustments.map((a) => [a.month, a.causeKey, a.on, a.amount.minor]);
