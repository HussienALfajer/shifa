// Rows and samples of the route matrix for reports and plan bundles (spec A-08; slice A-08-05). The
// samples name nothing of the clinic: whoever passes the guard reaches 404 and changes nothing.
import { randomUUID } from 'node:crypto';
import { chart, noteWriters } from './route-matrix.clinical.ts';
import type { Matrix, Sample } from './route-matrix.expected.ts';

const of = (what: 'reports' | 'bundles' | 'visits', rest = '') =>
  `/clinical/${what}/${randomUUID()}${rest}`;
const NO_PARTS = { diagnoses: [], lines: [], advice: null, followUp: null };

export const REPORT_ROWS: Matrix = {
  'POST /clinical/patients/:id/reports': noteWriters,
  'GET /clinical/reports/:id': noteWriters,
  'PUT /clinical/reports/:id': noteWriters,
  'DELETE /clinical/reports/:id': noteWriters,
  'POST /clinical/reports/:id/issue': noteWriters,
  'GET /me/report-addressees': { ...noteWriters, doctor: 200 },
  // A doctor's own, and those shared with them: the matrix's doctor has no member record
  'GET /clinical/bundles': { ...noteWriters, doctor: 200 },
  'POST /clinical/bundles': { ...noteWriters, doctor: 400 },
  'PUT /clinical/bundles/:id': { ...noteWriters, doctor: 403 },
  'DELETE /clinical/bundles/:id': { ...noteWriters, doctor: 403 },
  'POST /clinical/bundles/:id/copy': { ...noteWriters, doctor: 403 },
  'POST /clinical/visits/:id/bundle-preview': noteWriters,
  'POST /clinical/visits/:id/bundles': noteWriters,
  'DELETE /clinical/visits/:id/bundles/:applicationId': noteWriters,
};

export const REPORT_SAMPLES: Readonly<Record<string, Sample>> = {
  'POST /clinical/patients/:id/reports': () => ({
    url: chart('reports'),
    body: { commandId: randomUUID(), kind: 'sick_leave' },
  }),
  'GET /clinical/reports/:id': () => ({ url: of('reports') }),
  'PUT /clinical/reports/:id': () => ({
    url: of('reports'),
    body: { expectVersion: 1, answers: [] },
  }),
  'DELETE /clinical/reports/:id': () => ({ url: of('reports', '?expectVersion=1') }),
  'POST /clinical/reports/:id/issue': () => ({
    url: of('reports', '/issue'),
    body: { commandId: randomUUID(), expectVersion: 1, signing: 'hand' },
  }),
  'GET /me/report-addressees': () => ({ url: '/me/report-addressees?kind=referral' }),
  'GET /clinical/bundles': () => ({ url: '/clinical/bundles?scope=mine' }),
  // No part: 400, nothing added.
  'POST /clinical/bundles': () => ({
    body: { commandId: randomUUID(), name: 'مصفوفة', shared: false, parts: NO_PARTS },
  }),
  'PUT /clinical/bundles/:id': () => ({
    url: of('bundles'),
    body: {
      expectVersion: 1,
      name: 'مصفوفة',
      shared: false,
      parts: { ...NO_PARTS, advice: 'مصفوفة' },
    },
  }),
  'DELETE /clinical/bundles/:id': () => ({ url: of('bundles', '?expectVersion=1') }),
  'POST /clinical/bundles/:id/copy': () => ({
    url: of('bundles', '/copy'),
    body: { commandId: randomUUID() },
  }),
  'POST /clinical/visits/:id/bundle-preview': () => ({
    url: of('visits', '/bundle-preview'),
    body: { bundleId: randomUUID() },
  }),
  'POST /clinical/visits/:id/bundles': () => ({
    url: of('visits', '/bundles'),
    body: {
      commandId: randomUUID(),
      bundleId: randomUUID(),
      bundleVersion: 1,
      expectVersion: 1,
      parts: ['advice'],
    },
  }),
  'DELETE /clinical/visits/:id/bundles/:applicationId': () => ({
    url: of('visits', `/bundles/${randomUUID()}`),
  }),
};
