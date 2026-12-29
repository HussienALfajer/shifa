// Rows and samples of the route matrix for what the clinic releases to the patient (spec A-11b; slice
// A-11b-03). The samples name nothing of the clinic (404 past the guard); the settings' save names a
// version that is not theirs: 409 `stale`, nothing saved.
import { randomUUID } from 'node:crypto';
import { noteReaders, noteWriters, ownerOnly } from './route-matrix.clinical.ts';
import type { Matrix, Sample } from './route-matrix.expected.ts';

export const RELEASE_ROWS: Matrix = {
  'GET /clinical/visits/:id/release': noteReaders,
  // `clinical.release`: the doctor by role
  'POST /clinical/visits/:id/release/draft': noteWriters,
  'PUT /clinical/visits/:id/release/summary': noteWriters,
  // and the owner, only to take back what a doctor cannot any more (OD-293)
  'POST /clinical/visits/:id/release/summary/withdraw': { ...noteWriters, owner: 404 },
  'PUT /clinical/documents/:id/release': { ...noteWriters, owner: 404 },
  'PUT /clinical/attachments/:id/release': noteWriters,
  // B-01-06: the mouth; the matrix's doctor is stopped at the visit nobody has.
  'POST /clinical/visits/:id/release/teeth/preview': noteWriters,
  'PUT /clinical/visits/:id/release/teeth': noteWriters,
  'POST /clinical/visits/:id/release/teeth/withdraw': { ...noteWriters, owner: 404 },
  'GET /settings/patient-app': { ...ownerOnly, owner: 200 },
  'PUT /settings/patient-app': { ...ownerOnly, owner: 409 },
};

const visit = (rest: string) => `/clinical/visits/${randomUUID()}/release${rest}`;
const shown = () => ({ commandId: randomUUID(), shown: true, expectVersion: 0 });

export const RELEASE_SAMPLES: Readonly<Record<string, Sample>> = {
  'GET /clinical/visits/:id/release': () => ({ url: visit('') }),
  'POST /clinical/visits/:id/release/draft': () => ({ url: visit('/draft') }),
  'PUT /clinical/visits/:id/release/summary': () => ({
    url: visit('/summary'),
    body: { commandId: randomUUID(), found: 'مصفوفة', todo: '', followUp: '', expectVersion: 0 },
  }),
  'POST /clinical/visits/:id/release/summary/withdraw': () => ({
    url: visit('/summary/withdraw'),
    body: { commandId: randomUUID(), expectVersion: 1 },
  }),
  'PUT /clinical/documents/:id/release': () => ({
    url: `/clinical/documents/${randomUUID()}/release`,
    body: shown(),
  }),
  'PUT /clinical/attachments/:id/release': () => ({
    url: `/clinical/attachments/${randomUUID()}/release`,
    body: shown(),
  }),
  'POST /clinical/visits/:id/release/teeth/preview': () => ({ url: visit('/teeth/preview') }),
  'PUT /clinical/visits/:id/release/teeth': () => ({
    url: visit('/teeth'),
    body: { commandId: randomUUID(), expectVersion: 0, versions: [] },
  }),
  'POST /clinical/visits/:id/release/teeth/withdraw': () => ({
    url: visit('/teeth/withdraw'),
    body: { commandId: randomUUID(), expectVersion: 1 },
  }),
  'PUT /settings/patient-app': () => ({
    body: {
      commandId: randomUUID(),
      kinds: { prescription: true, sickLeave: true, medicalReport: true, referral: true },
      nearDefault: 3,
      selfCheckIn: false,
      expectVersion: 9,
    },
  }),
};
