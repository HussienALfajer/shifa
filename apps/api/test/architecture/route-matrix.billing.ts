// Rows and samples of the route matrix for the billing routes (spec A-06; slice A-06-02 first),
// kept beside route-matrix.expected.ts, which spreads them in. The samples change nothing, so each
// caller sees access only: a save of no field and a base change to the base in force keep the
// settings at version 0.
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

export const BILLING_ROWS: Matrix = {
  // A-06-02: billing settings (owner) and the branch's billing context (billing.view)
  'GET /billing/settings': ownerOnly,
  'PUT /billing/settings': ownerOnly,
  'POST /billing/settings/base': ownerOnly,
  'GET /billing/context': billingViewers,
};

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
};
