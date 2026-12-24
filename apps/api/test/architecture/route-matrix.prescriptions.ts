// Rows and samples of the route matrix for prescriptions, their documents and a doctor's own
// templates (spec A-08; slice A-08-03). The samples name nothing of the clinic: whoever passes the
// guard reaches 404 and changes nothing.
import { randomUUID } from 'node:crypto';
import { chart, noteReaders, noteWriters } from './route-matrix.clinical.ts';
import type { Matrix, Sample } from './route-matrix.expected.ts';

/** A prescription that is not the clinic's. */
const rx = (rest = '') => `/clinical/prescriptions/${randomUUID()}${rest}`;
const FREE_LINE = {
  drug: null,
  freeText: { name: 'مصفوفة', instruction: 'مصفوفة' },
  dose: null,
  quantity: null,
  note: null,
};

export const PRESCRIPTION_ROWS: Matrix = {
  'POST /clinical/visits/:id/prescriptions': noteWriters,
  'GET /clinical/prescriptions/:id': noteReaders,
  'PUT /clinical/prescriptions/:id': noteWriters,
  'DELETE /clinical/prescriptions/:id': noteWriters,
  'PUT /clinical/prescriptions/:id/lines/:lineId/acknowledgement': noteWriters,
  'POST /clinical/prescriptions/:id/preview': noteWriters,
  'POST /clinical/prescriptions/:id/issue': noteWriters,
  'GET /clinical/patients/:id/last-prescription': noteWriters,
  'GET /clinical/documents/:id': noteReaders,
  'POST /clinical/documents/:id/cancel': noteWriters,
  // A-08-04: `clinical.documents.print` by role default, the doctor and the assistant
  'POST /clinical/documents/:id/prints': noteReaders,
  'GET /clinical/documents/:id/file': noteReaders,
  'POST /clinical/documents/:id/recovered': noteReaders,
  // Of the active branch, and the matrix has none (prints.test.ts opens both with one)
  'POST /clinical/documents/today': { ...noteReaders, doctor: 403, assistant: 403 },
  'GET /clinical/blank-sheet': { ...noteReaders, doctor: 403, assistant: 403 },
  'GET /me/prescription-templates': { ...noteWriters, doctor: 200 },
  'POST /me/prescription-templates': { ...noteWriters, doctor: 400 },
  'PUT /me/prescription-templates/:id': { ...noteWriters, doctor: 403 },
  'DELETE /me/prescription-templates/:id': { ...noteWriters, doctor: 403 },
};

export const PRESCRIPTION_SAMPLES: Readonly<Record<string, Sample>> = {
  'POST /clinical/visits/:id/prescriptions': () => ({
    url: `/clinical/visits/${randomUUID()}/prescriptions`,
    body: { commandId: randomUUID() },
  }),
  'GET /clinical/prescriptions/:id': () => ({ url: rx() }),
  'PUT /clinical/prescriptions/:id': () => ({
    url: rx(),
    body: {
      commandId: randomUUID(),
      deviceTime: '2026-12-23T08:00:00.000Z',
      expectVersion: 1,
      lines: [],
      advice: null,
    },
  }),
  'DELETE /clinical/prescriptions/:id': () => ({ url: rx('?expectVersion=1') }),
  'PUT /clinical/prescriptions/:id/lines/:lineId/acknowledgement': () => ({
    url: rx(`/lines/${randomUUID()}/acknowledgement`),
    body: { expectVersion: 1, reason: 'مصفوفة', seen: { state: 'match', allergies: [] } },
  }),
  'POST /clinical/prescriptions/:id/preview': () => ({
    url: rx('/preview'),
    body: { signing: 'hand', diagnosis: false },
  }),
  'POST /clinical/prescriptions/:id/issue': () => ({
    url: rx('/issue'),
    body: {
      commandId: randomUUID(),
      expectVersion: 1,
      signing: 'hand',
      diagnosis: false,
      medicationLineIds: [],
    },
  }),
  'GET /clinical/patients/:id/last-prescription': () => ({ url: chart('last-prescription') }),
  'GET /clinical/documents/:id': () => ({ url: `/clinical/documents/${randomUUID()}` }),
  'POST /clinical/documents/:id/cancel': () => ({
    url: `/clinical/documents/${randomUUID()}/cancel`,
    body: {
      commandId: randomUUID(),
      reasonKey: 'wrong_content',
      note: null,
      endMedications: false,
      replace: false,
    },
  }),
  'POST /clinical/documents/:id/prints': () => ({
    url: `/clinical/documents/${randomUUID()}/prints`,
    body: { commandId: randomUUID() },
  }),
  'GET /clinical/documents/:id/file': () => ({
    url: `/clinical/documents/${randomUUID()}/file`,
  }),
  'POST /clinical/documents/:id/recovered': () => ({
    url: `/clinical/documents/${randomUUID()}/recovered`,
    body: { commandId: randomUUID() },
  }),
  'POST /clinical/documents/today': () => ({
    body: { query: null, doctorId: null, state: null },
  }),
  'GET /clinical/blank-sheet': () => ({ url: `/clinical/blank-sheet?doctorId=${randomUUID()}` }),
  // No line: 400, nothing added.
  'POST /me/prescription-templates': () => ({
    body: { commandId: randomUUID(), name: 'مصفوفة', lines: [] },
  }),
  'PUT /me/prescription-templates/:id': () => ({
    url: `/me/prescription-templates/${randomUUID()}`,
    body: { expectVersion: 1, name: 'مصفوفة', lines: [FREE_LINE] },
  }),
  'DELETE /me/prescription-templates/:id': () => ({
    url: `/me/prescription-templates/${randomUUID()}?expectVersion=1`,
  }),
};
