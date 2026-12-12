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
  'POST /billing/invoices': notFoundFor(billingViewers),
  'GET /billing/invoices': billingViewers,
  'GET /billing/invoices/:id': notFoundFor(billingViewers),
  'PUT /billing/invoices/:id': notFoundFor(billingViewers),
  'POST /billing/invoices/:id/currency': notFoundFor(billingViewers),
  'POST /billing/invoices/:id/issue': notFoundFor(billingViewers),
  // billing.void: the owner and the accountant
  'POST /billing/invoices/:id/void': notFoundFor(rateManagers),
  'PUT /billing/invoices/:id/lines/:lineId/lab-cost': notFoundFor(billingViewers),
  'GET /billing/invoices/:id/print': notFoundFor(billingViewers),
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
};
