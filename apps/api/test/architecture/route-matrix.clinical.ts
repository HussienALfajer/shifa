// Rows and samples of the route matrix for the clinical routes (spec A-07; slice A-07-02 first),
// kept beside route-matrix.expected.ts, which spreads them in. The samples name no visit, chart or
// branch of the clinic: whoever passes the guard reaches 404 and changes nothing.
import { randomUUID } from 'node:crypto';
import type { Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

/** `clinical.notes.write`: a doctor (an owner only with a doctor role). */
const noteWriters: MatrixRow = {
  anonymous: 401,
  owner: 403,
  doctor: 404,
  receptionist: 403,
  assistant: 403,
  accountant: 403,
  platform_admin: 403,
};

/** `clinical.notes.view` by role default: the doctor and the assistant (a support session too). */
const noteReaders: MatrixRow = { ...noteWriters, assistant: 404 };

export const CLINICAL_ROWS: Matrix = {
  // A-07-02: visits and the draft note
  'POST /clinical/visits': noteWriters,
  'GET /clinical/visits/by-appointment/:appointmentId': noteReaders,
  'GET /clinical/visits/:id': noteReaders,
  'PUT /clinical/visits/:id/note': noteWriters,
};

export const CLINICAL_SAMPLES: Readonly<Record<string, Sample>> = {
  'POST /clinical/visits': () => ({
    body: {
      commandId: randomUUID(),
      patientId: randomUUID(),
      visitTypeId: randomUUID(),
      branchId: randomUUID(),
    },
  }),
  'GET /clinical/visits/by-appointment/:appointmentId': () => ({
    url: `/clinical/visits/by-appointment/${randomUUID()}`,
  }),
  'GET /clinical/visits/:id': () => ({ url: `/clinical/visits/${randomUUID()}` }),
  'PUT /clinical/visits/:id/note': () => ({
    url: `/clinical/visits/${randomUUID()}/note`,
    body: {
      commandId: randomUUID(),
      deviceTime: '2026-12-23T07:00:00.000Z',
      sections: [{ linkId: 'plan', text: 'مصفوفة', baseVersion: 0 }],
    },
  }),
};
