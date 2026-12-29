// Rows and samples of the route matrix for dental plans and the treatments they are made of (spec
// B-02a; slice B-02-02), kept beside route-matrix.expected.ts, which spreads them in. The matrix's
// clinic does not hold `pack.dental`, so whoever passes the permission is refused for it:
// test/dental-plans/access.test.ts has the clinic that does.
import { randomUUID } from 'node:crypto';
import { chart, noteReaders, noteWriters } from './route-matrix.clinical.ts';
import type { Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

/** Signed in, and refused: for the key, or for the pack. */
const refused: MatrixRow = { ...noteWriters, doctor: 403 };

export const PLAN_ROWS: Matrix = {
  // The owner's treatments and prices; prices belong to every clinic, whatever its packs.
  'GET /billing/services/dental-ready': refused,
  'POST /billing/services/dental': refused,
  'PUT /billing/services/prices': { ...refused, owner: 404 },
  'GET /clinical/dental-services': refused,
  // A plan stays readable after the pack ends.
  'GET /clinical/patients/:id/plans': noteReaders,
  'POST /clinical/patients/:id/plans': refused,
  'PUT /clinical/plans/:id': refused,
  'POST /clinical/plans/:id/draft/discard': refused,
  'POST /clinical/plans/:id/take-over': refused,
  'GET /clinical/plans/:id/paper': refused,
  'POST /clinical/plans/:id/offer': refused,
  'POST /clinical/plans/:id/stop': refused,
  'POST /billing/plans/:id/answers': refused,
};

const plan = (part = '') => `/clinical/plans/${randomUUID()}${part}`;
const write = () => ({ commandId: randomUUID(), expectVersion: 1 });

export const PLAN_SAMPLES: Readonly<Record<string, Sample>> = {
  'POST /billing/services/dental': () => ({
    body: {
      commandId: randomUUID(),
      picks: [{ readyKey: 'scaling', price: null, currency: 'USD' }],
    },
  }),
  'PUT /billing/services/prices': () => ({
    body: {
      commandId: randomUUID(),
      rows: [{ id: randomUUID(), expectVersion: 0, price: '5000', currency: 'USD' }],
    },
  }),
  'GET /clinical/patients/:id/plans': () => ({ url: chart('plans') }),
  'POST /clinical/patients/:id/plans': () => ({
    url: chart('plans'),
    body: { commandId: randomUUID(), name: 'خطة المصفوفة', branchId: randomUUID(), records: [] },
  }),
  'PUT /clinical/plans/:id': () => ({
    url: plan(),
    body: {
      ...{ ...write(), name: 'خطة المصفوفة', phases: [{ name: null }] },
      ...{ items: [], totalDiscounts: [], discountReasonCode: null },
    },
  }),
  'POST /clinical/plans/:id/draft/discard': () => ({ url: plan('/draft/discard'), body: write() }),
  'POST /clinical/plans/:id/take-over': () => ({ url: plan('/take-over'), body: write() }),
  'GET /clinical/plans/:id/paper': () => ({ url: plan('/paper') }),
  'POST /clinical/plans/:id/offer': () => ({
    url: plan('/offer'),
    body: { ...write(), validUntil: '2027-01-28', seen: [] },
  }),
  'POST /clinical/plans/:id/stop': () => ({
    url: plan('/stop'),
    body: { ...write(), reason: 'مصفوفة' },
  }),
  'POST /billing/plans/:id/answers': () => ({
    url: `/billing/plans/${randomUUID()}/answers`,
    body: {
      ...{ commandId: randomUUID(), offerNumber: '2026-000001', answersVersion: 0 },
      items: [{ id: randomUUID(), answer: 'yes' }],
      ...{ how: 'spoken', signature: null, guardian: null },
    },
  }),
};
