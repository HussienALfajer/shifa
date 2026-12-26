// Rows and samples of the route matrix for the billing routes (spec A-06; slice A-06-02 first),
// kept beside route-matrix.expected.ts, which spreads them in. The samples change nothing, so each
// caller sees access only: a save of no field and a base change to the base in force keep the
// settings at version 0; a rate entry appends the same rate each time (no guard trips); each price
// list sample works on a fresh service of its own (A-06-04a).
import { randomUUID } from 'node:crypto';
import { service } from '@shifa/db';
import { fixtureId, superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { TENANT_A } from '../access/probe.ts';
import type { Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

/** `billing.setup.manage`: the owner (a support session reads). */
const ownerOnly: MatrixRow = {
  anonymous: 401,
  owner: 200,
  doctor: 403,
  receptionist: 403,
  assistant: 403,
  accountant: 403,
  platform_admin: 403,
};

/** `billing.view`: every clinic role but the assistant. */
const billingViewers: MatrixRow = {
  ...ownerOnly,
  doctor: 200,
  receptionist: 200,
  accountant: 200,
};

/** `billing.rates.manage`: the owner and the accountant. */
const rateManagers: MatrixRow = { ...ownerOnly, accountant: 200 };

/** `billing.cash.session`: the owner, the receptionist and the accountant. */
const cashiers: MatrixRow = { ...rateManagers, receptionist: 200 };

/**
 * OD-180 (A-06-08): the four billing writes a reception device can repeat offline answer 403
 * `device_required` to a reception role (`queue.offline`: owner, receptionist) whose session has
 * no registered device, as the probe's sessions have none; before the sample's 404.
 */
const deviceFirst = (row: MatrixRow): MatrixRow => ({
  ...row,
  ...(row.owner === 404 ? { owner: 403 } : {}),
  ...(row.receptionist === 404 ? { receptionist: 403 } : {}),
});

/** `row` with 404 wherever it answers 200: the sample names nothing of the clinic. */
const notFoundFor = (row: MatrixRow): MatrixRow =>
  Object.fromEntries(
    Object.entries(row).map(([role, status]) => [role, status === 200 ? 404 : status]),
  ) as MatrixRow;

export const BILLING_ROWS: Matrix = {
  // A-06-02: billing settings (owner) and the branch's billing context (billing.view)
  'GET /billing/settings': ownerOnly,
  'PUT /billing/settings': ownerOnly,
  'POST /billing/settings/base': ownerOnly,
  'GET /billing/context': billingViewers,
  // A-06-03: the rates in force (billing.view), the history and entry (billing.rates.manage:
  // the owner and the accountant; reception's switch is off by default)
  'GET /billing/rates/now': billingViewers,
  'GET /billing/rates': rateManagers,
  'POST /billing/rates': rateManagers,
  // A-06-04a: the price list (the owner; a support session reads) and a branch's services for
  // whoever charges there (billing.charge: every clinic role but the assistant)
  'POST /billing/services/search': ownerOnly,
  'GET /billing/services': billingViewers,
  'GET /billing/services/:id': ownerOnly,
  'POST /billing/services': ownerOnly,
  'PUT /billing/services/:id': ownerOnly,
  // A-06-04b: a doctor's frequent services (billing.charge) and invoices. The samples name no
  // invoice, chart or line of the clinic: whoever passes the guard reaches 404 and changes nothing.
  'GET /billing/services/frequent': billingViewers,
  'POST /billing/invoices': deviceFirst(notFoundFor(billingViewers)),
  'GET /billing/invoices': billingViewers,
  'GET /billing/invoices/:id': notFoundFor(billingViewers),
  'PUT /billing/invoices/:id': notFoundFor(billingViewers),
  'POST /billing/invoices/:id/currency': notFoundFor(billingViewers),
  'POST /billing/invoices/:id/issue': notFoundFor(billingViewers),
  // billing.void: the owner and the accountant
  'POST /billing/invoices/:id/void': notFoundFor(rateManagers),
  'PUT /billing/invoices/:id/lines/:lineId/lab-cost': notFoundFor(billingViewers),
  'GET /billing/invoices/:id/print': notFoundFor(billingViewers),
  // A-06-05: cash sessions. The own session (billing.cash.session: the owner, reception and the
  // accountant; a doctor's switch is off by default), accounts' side (billing.cash.approve: the
  // owner and the accountant) and the Z report (billing.view, then the session in the service).
  // The samples open nothing and name no session: whoever passes the guard reaches 404.
  'GET /billing/sessions/mine': cashiers,
  'POST /billing/sessions': notFoundFor(cashiers),
  'POST /billing/sessions/:id/expenses': notFoundFor(cashiers),
  'POST /billing/sessions/:id/safe-deposits': notFoundFor(cashiers),
  'POST /billing/sessions/:id/float-adjustments': notFoundFor(cashiers),
  'POST /billing/sessions/:id/count': notFoundFor(cashiers),
  'POST /billing/sessions/:id/approve': notFoundFor(rateManagers),
  'POST /billing/sessions/:id/recount': notFoundFor(rateManagers),
  'GET /billing/sessions': rateManagers,
  // A-13-02: what waits for a decision, of any day
  'GET /billing/sessions/waiting': rateManagers,
  'POST /billing/sessions/:id/remind': notFoundFor(rateManagers),
  'GET /billing/sessions/:id/z-report': notFoundFor(billingViewers),
  // A-07-09: an expense's photo, for the same readers
  'PUT /billing/movements/:id/photo': notFoundFor(billingViewers),
  'POST /billing/movements/:id/photo/link': notFoundFor(billingViewers),
  // A-06-06: payments (billing.charge; then billing.cash.session and the own session in the
  // service) and receipts (billing.view). The samples name no invoice or receipt: 404.
  'POST /billing/payments/preview': notFoundFor(billingViewers),
  'POST /billing/payments': deviceFirst(notFoundFor(billingViewers)),
  'GET /billing/receipts/:id': notFoundFor(billingViewers),
  'GET /billing/receipts/:id/print': notFoundFor(billingViewers),
  // A-06-07: refunds (billing.refund: the owner and the accountant), a plan (billing.charge), the
  // patient's balance and movements (billing.view) and commission rules (billing.setup.manage).
  // The samples name no invoice, chart or member of the clinic: whoever passes the guard reaches 404.
  'POST /billing/refunds/preview': notFoundFor(rateManagers),
  'POST /billing/refunds': deviceFirst(notFoundFor(rateManagers)),
  'PUT /billing/invoices/:id/plan': notFoundFor(billingViewers),
  // A-09-03: «لا تذكّر» (billing.charge)
  'PUT /billing/invoices/:id/plan/reminders': notFoundFor(billingViewers),
  'GET /billing/patients/:patientId/balance': notFoundFor(billingViewers),
  'GET /billing/patients/:patientId/movements': notFoundFor(billingViewers),
  'GET /billing/commission-rules': ownerOnly,
  'POST /billing/commission-rules': notFoundFor(ownerOnly),
};

/** A fresh active service of the callers' clinic, written as the superuser. */
async function serviceOf(): Promise<{ id: string; version: number }> {
  const actor = fixtureId('matrix service owner');
  const name = `خدمة ${randomUUID().slice(0, 8)}`;
  const [row] = await superuserDb(workerDatabaseName())
    .insert(service)
    .values({
      tenantId: TENANT_A,
      name,
      nameKey: name,
      currency: 'SYP',
      priceMinor: 150000n,
      createdBy: actor,
      updatedBy: actor,
    })
    .returning({ id: service.id, version: service.version });
  if (!row) throw new Error('service not written');
  return row;
}

let branch: Promise<string> | undefined;
const command = () => ({ commandId: randomUUID(), deviceTime: new Date().toISOString() });
const branchOf = (ctx: Parameters<Sample>[0]) => {
  branch ??= ctx.bookingDoctor().then((d) => d.branchId);
  return branch;
};

export const BILLING_SAMPLES: Readonly<Record<string, Sample>> = {
  'PUT /billing/settings': () => ({ url: '/billing/settings', body: { expectVersion: 0 } }),
  'POST /billing/settings/base': () => ({
    url: '/billing/settings/base',
    body: { currency: 'USD', expectVersion: 0, reason: 'مصفوفة الصلاحيات' },
  }),
  'GET /billing/context': async (ctx) => ({
    url: `/billing/context?branchId=${await branchOf(ctx)}`,
  }),
  'GET /billing/rates/now': async (ctx) => ({
    url: `/billing/rates/now?branchId=${await branchOf(ctx)}`,
  }),
  'GET /billing/rates': () => ({ url: '/billing/rates?currency=SYP&scope=clinic' }),
  // Each caller enters the same rate again: no guard trips (0% change).
  'POST /billing/rates': () => ({
    url: '/billing/rates',
    body: { scope: 'clinic', currency: 'SYP', receive: '145.25' },
  }),
  'POST /billing/services/search': () => ({ body: { text: 'كشف' } }),
  'GET /billing/services': async (ctx) => ({
    url: `/billing/services?branchId=${await branchOf(ctx)}`,
  }),
  'GET /billing/services/:id': async () => ({ url: `/billing/services/${(await serviceOf()).id}` }),
  // Each caller adds a service of its own name.
  'POST /billing/services': () => ({
    body: { name: `خدمة ${randomUUID().slice(0, 8)}`, currency: 'SYP', price: '150000' },
  }),
  // A save of no field changes nothing.
  'PUT /billing/services/:id': async () => {
    const s = await serviceOf();
    return { url: `/billing/services/${s.id}`, body: { expectVersion: s.version } };
  },
  'GET /billing/services/frequent': async (ctx) => ({
    url: `/billing/services/frequent?doctorMemberId=${randomUUID()}&branchId=${await branchOf(ctx)}`,
  }),
  'POST /billing/invoices': async (ctx) => ({
    body: {
      commandId: randomUUID(),
      deviceTime: '2099-01-05T07:00:00.000Z',
      patientId: randomUUID(),
      branchId: await branchOf(ctx),
      doctorMemberId: randomUUID(),
    },
  }),
  'GET /billing/invoices': async (ctx) => ({
    url: `/billing/invoices?branchId=${await branchOf(ctx)}&state=unpaid_today`,
  }),
  'GET /billing/invoices/:id': () => ({ url: `/billing/invoices/${randomUUID()}` }),
  'PUT /billing/invoices/:id': () => ({
    url: `/billing/invoices/${randomUUID()}`,
    body: { expectVersion: 0, lines: [] },
  }),
  'POST /billing/invoices/:id/currency': () => ({
    url: `/billing/invoices/${randomUUID()}/currency`,
    body: { expectVersion: 0, currency: 'USD' },
  }),
  'POST /billing/invoices/:id/issue': () => ({
    url: `/billing/invoices/${randomUUID()}/issue`,
    body: { commandId: randomUUID(), deviceTime: '2099-01-05T07:00:00.000Z', expectVersion: 0 },
  }),
  'POST /billing/invoices/:id/void': () => ({
    url: `/billing/invoices/${randomUUID()}/void`,
    body: { expectVersion: 0, reasonCode: 'duplicate' },
  }),
  'PUT /billing/invoices/:id/lines/:lineId/lab-cost': () => ({
    url: `/billing/invoices/${randomUUID()}/lines/${randomUUID()}/lab-cost`,
    body: { expectVersion: 0, amount: null },
  }),
  'GET /billing/invoices/:id/print': () => ({ url: `/billing/invoices/${randomUUID()}/print` }),
  'GET /billing/sessions/mine': async (ctx) => ({
    url: `/billing/sessions/mine?branchId=${await branchOf(ctx)}`,
  }),
  // A branch the clinic does not have: nothing opens.
  'POST /billing/sessions': () => ({ body: { branchId: randomUUID(), float: [] } }),
  'POST /billing/sessions/:id/expenses': () => ({
    url: `/billing/sessions/${randomUUID()}/expenses`,
    body: { ...command(), currency: 'SYP', amount: '100', categoryId: randomUUID() },
  }),
  'POST /billing/sessions/:id/safe-deposits': () => ({
    url: `/billing/sessions/${randomUUID()}/safe-deposits`,
    body: { ...command(), currency: 'SYP', amount: '100' },
  }),
  'POST /billing/sessions/:id/float-adjustments': () => ({
    url: `/billing/sessions/${randomUUID()}/float-adjustments`,
    body: { ...command(), currency: 'SYP', amount: '-100', note: 'مصفوفة الصلاحيات' },
  }),
  'POST /billing/sessions/:id/count': () => ({
    url: `/billing/sessions/${randomUUID()}/count`,
    body: { commandId: randomUUID(), counts: [{ currency: 'SYP', amount: '0' }] },
  }),
  'POST /billing/sessions/:id/approve': () => ({
    url: `/billing/sessions/${randomUUID()}/approve`,
    body: { note: 'مصفوفة الصلاحيات' },
  }),
  'POST /billing/sessions/:id/recount': () => ({
    url: `/billing/sessions/${randomUUID()}/recount`,
    body: { note: 'مصفوفة الصلاحيات' },
  }),
  'GET /billing/sessions': async (ctx) => ({
    url: `/billing/sessions?branchId=${await branchOf(ctx)}&date=2026-01-05`,
  }),
  'POST /billing/sessions/:id/remind': () => ({
    url: `/billing/sessions/${randomUUID()}/remind`,
    body: {},
  }),
  'GET /billing/sessions/:id/z-report': () => ({
    url: `/billing/sessions/${randomUUID()}/z-report?width=80`,
  }),
  'PUT /billing/movements/:id/photo': () => ({
    url: `/billing/movements/${randomUUID()}/photo`,
    body: { fileId: randomUUID() },
  }),
  'POST /billing/movements/:id/photo/link': () => ({
    url: `/billing/movements/${randomUUID()}/photo/link`,
  }),
  'POST /billing/payments/preview': () => ({
    body: {
      invoiceIds: [randomUUID()],
      tenders: [{ currency: 'SYP', amount: '100' }],
      changeCurrencies: [],
    },
  }),
  'POST /billing/payments': () => ({
    body: {
      commandId: randomUUID(),
      deviceTime: new Date().toISOString(),
      kind: 'payment',
      invoiceIds: [randomUUID()],
      tenders: [{ currency: 'SYP', amount: '100' }],
      changeCurrencies: [],
      ratesSeen: [],
    },
  }),
  'GET /billing/receipts/:id': () => ({ url: `/billing/receipts/${randomUUID()}` }),
  'GET /billing/receipts/:id/print': () => ({
    url: `/billing/receipts/${randomUUID()}/print?width=80`,
  }),
  'POST /billing/refunds/preview': () => ({ body: { invoiceId: randomUUID(), to: 'credit' } }),
  'POST /billing/refunds': () => ({
    body: {
      commandId: randomUUID(),
      deviceTime: new Date().toISOString(),
      invoiceId: randomUUID(),
      reasonCode: 'other',
      to: 'credit',
    },
  }),
  'PUT /billing/invoices/:id/plan': () => ({
    url: `/billing/invoices/${randomUUID()}/plan`,
    body: {
      expectVersion: 1,
      downPayment: '0',
      installments: [{ dueDate: '2030-01-05', amount: '100' }],
    },
  }),
  'PUT /billing/invoices/:id/plan/reminders': () => ({
    url: `/billing/invoices/${randomUUID()}/plan/reminders`,
    body: { commandId: randomUUID(), expectVersion: 1, on: false },
  }),
  'GET /billing/patients/:patientId/balance': () => ({
    url: `/billing/patients/${randomUUID()}/balance`,
  }),
  'GET /billing/patients/:patientId/movements': () => ({
    url: `/billing/patients/${randomUUID()}/movements`,
  }),
  'POST /billing/commission-rules': () => ({
    body: { memberId: randomUUID(), pct: '10', effectiveFrom: '2030-01-01', lab: 'off' },
  }),
};
