// Rows and samples of the route matrix for dental plans and the treatments they are made of (spec
// B-02a; slice B-02-02), kept beside route-matrix.expected.ts, which spreads them in. The matrix's
// clinic does not hold `pack.dental`, so whoever passes the permission is refused for it:
// test/dental-plans/access.test.ts has the clinic that does.
import { randomUUID } from 'node:crypto';
import { chart, noteReaders, noteWriters } from './route-matrix.clinical.ts';
import type { Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

/** Signed in, and refused: for the key, or for the pack. */
const refused: MatrixRow = { ...noteWriters, doctor: 403 };

/** `dental.plans.accept`: the owner, the doctor and reception. */
const answerTakers: MatrixRow = { ...noteWriters, owner: 404, receptionist: 404 };
/** `billing.view`: what waits to be reviewed, a list. */
const billingViewers: MatrixRow = {
  ...{ ...answerTakers, owner: 200, doctor: 200, receptionist: 200, accountant: 200 },
};
/** `dental.plans.view`, the plans without the chart: the owner, reception and the accountant. */
const planReaders: MatrixRow = { ...answerTakers, doctor: 403, accountant: 404 };

/** The page a patient signs, with a session that no patient holds. */
const atPage: MatrixRow = { ...noteReaders, doctor: 409, assistant: 409 };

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
  // B-02-04: sent to the patient's app, in a clinic that has the pack; taken back in any.
  'GET /clinical/plans/:id/release/preview': refused,
  'PUT /clinical/plans/:id/release': refused,
  'POST /clinical/plans/:id/release/withdraw': { ...noteWriters, owner: 404 },
  // Reception's plans and the answers that came from the app: read and followed up after the pack.
  'GET /billing/patients/:id/plans': planReaders,
  'GET /billing/plan-answers': {
    ...{ ...answerTakers, owner: 200, doctor: 200, receptionist: 200 },
  },
  'POST /billing/plan-answers/:id/handled': answerTakers,
  // B-02-07: «اتفاق تقسيط», a stop and a review's end in a clinic that has the pack; a plan's account
  // and what waits to be reviewed in any.
  'POST /billing/plans/:id/agreement': refused,
  'GET /billing/plans/:id/account': { ...planReaders, doctor: 404 },
  'POST /billing/plans/:id/stop/preview': refused,
  'POST /billing/plans/:id/stop': refused,
  'GET /billing/reviews': billingViewers,
  // B-02-08: what a row's work may be charged as.
  'GET /billing/reviews/:id/prices': refused,
  'POST /billing/reviews/:id/end': refused,
  // B-02-09: consents stay readable after the pack ends, with the chart. Nobody of the matrix holds a
  // device that is with a patient: the page answers 409 to who reads the notes, and the way back to
  // every member (test/dental-plans/consent-page.test.ts has the locked session).
  'GET /clinical/patients/:id/consents': noteReaders,
  'POST /clinical/patients/:id/consents': refused,
  'GET /clinical/consents/:id': noteReaders,
  'POST /clinical/consents/:id/hand-over': refused,
  'POST /clinical/consents/:id/print': refused,
  'POST /clinical/consents/:id/paper': refused,
  'POST /clinical/consents/:id/refuse': refused,
  'POST /clinical/consents/:id/withdraw': refused,
  'POST /clinical/consents/:id/cancel': refused,
  'GET /clinical/consent-texts': { ...noteReaders, owner: 200, doctor: 200, assistant: 200 },
  'PUT /clinical/consent-texts/:kind': refused,
  'POST /clinical/consent-texts/:kind/archive': refused,
  'GET /consent-page': atPage,
  'POST /consent-page/sign': atPage,
  'POST /consent-page/leave': atPage,
  'POST /consent-page/return': {
    ...{ ...atPage, owner: 409, receptionist: 409, accountant: 409, platform_admin: 409 },
  },
};

const plan = (part = '') => `/clinical/plans/${randomUUID()}${part}`;
const write = () => ({ commandId: randomUUID(), expectVersion: 1 });
const consent = (part = '') => `/clinical/consents/${randomUUID()}${part}`;
const signer = { name: 'سامر التجريبي', relation: null, whyNotPatient: null };
const parts = { what: 'أ', benefits: 'ب', risks: 'ج', alternatives: 'د', without: 'ه' };

export const PLAN_SAMPLES: Readonly<Record<string, Sample>> = {
  'GET /clinical/patients/:id/consents': () => ({ url: chart('consents') }),
  'POST /clinical/patients/:id/consents': () => ({
    url: chart('consents'),
    body: {
      ...{ commandId: randomUUID(), planItemIds: [], recordIds: [randomUUID()] },
      ...{ kind: 'extraction', line: null },
    },
  }),
  'GET /clinical/consents/:id': () => ({ url: consent() }),
  'POST /clinical/consents/:id/hand-over': () => ({ url: consent('/hand-over'), body: write() }),
  'POST /clinical/consents/:id/print': () => ({ url: consent('/print') }),
  'POST /clinical/consents/:id/paper': () => ({
    url: consent('/paper'),
    body: { ...write(), attachmentId: randomUUID(), signedOn: '2026-12-01', signer: null },
  }),
  'POST /clinical/consents/:id/refuse': () => ({
    url: consent('/refuse'),
    body: { ...write(), on: '2026-12-01', reason: null, signature: null, signer: null },
  }),
  'POST /clinical/consents/:id/withdraw': () => ({
    url: consent('/withdraw'),
    body: { ...write(), on: '2026-12-01', reason: null },
  }),
  'POST /clinical/consents/:id/cancel': () => ({
    url: consent('/cancel'),
    body: { ...write(), reason: 'مصفوفة' },
  }),
  'PUT /clinical/consent-texts/:kind': () => ({
    url: '/clinical/consent-texts/extraction',
    body: {
      ...{ commandId: randomUUID(), expectVersion: 0 },
      ...{ title: 'مصفوفة', parts, statement: 'أوافق' },
    },
  }),
  'POST /clinical/consent-texts/:kind/archive': () => ({
    url: '/clinical/consent-texts/extraction/archive',
    body: write(),
  }),
  'POST /consent-page/sign': () => ({
    body: {
      ...{ commandId: randomUUID(), ...signer },
      signature: { strokes: [{ points: [40, 90, 160, 40, 280, 120, 420, 60] }] },
    },
  }),
  'POST /consent-page/return': () => ({ body: { password: 'matrix-wrong-password' } }),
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
  'GET /clinical/plans/:id/release/preview': () => ({ url: plan('/release/preview') }),
  'PUT /clinical/plans/:id/release': () => ({
    url: plan('/release'),
    body: { commandId: randomUUID(), expectVersion: 0, offerNumber: '2026-000001' },
  }),
  'POST /clinical/plans/:id/release/withdraw': () => ({
    url: plan('/release/withdraw'),
    body: write(),
  }),
  'GET /billing/patients/:id/plans': () => ({ url: `/billing/patients/${randomUUID()}/plans` }),
  'POST /billing/plan-answers/:id/handled': () => ({
    url: `/billing/plan-answers/${randomUUID()}/handled`,
    body: { commandId: randomUUID() },
  }),
  'POST /billing/plans/:id/agreement': () => ({
    url: `/billing/plans/${randomUUID()}/agreement`,
    body: {
      ...{ ...write(), itemIds: [randomUUID()] },
      perCurrency: [
        {
          ...{ currency: 'USD', downPayment: '0' },
          installments: [{ dueDate: '2099-01-28', amount: '5000' }],
        },
      ],
    },
  }),
  'GET /billing/plans/:id/account': () => ({ url: `/billing/plans/${randomUUID()}/account` }),
  'POST /billing/plans/:id/stop/preview': () => ({
    url: `/billing/plans/${randomUUID()}/stop/preview`,
    body: { itemIds: [] },
  }),
  'POST /billing/plans/:id/stop': () => ({
    url: `/billing/plans/${randomUUID()}/stop`,
    body: {
      ...{ commandId: randomUUID(), versions: { plan: 1, invoices: [] }, itemIds: [] },
      ...{ reason: 'مصفوفة', excessAs: null },
    },
  }),
  'GET /billing/reviews/:id/prices': () => ({ url: `/billing/reviews/${randomUUID()}/prices` }),
  'POST /billing/reviews/:id/end': () => ({
    url: `/billing/reviews/${randomUUID()}/end`,
    body: { commandId: randomUUID(), how: 'leave', reason: 'مصفوفة' },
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
