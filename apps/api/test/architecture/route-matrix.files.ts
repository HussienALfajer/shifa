// Rows and samples of the route matrix for the file routes (spec A-07; slice A-07-08), kept beside
// route-matrix.rows.ts, which spreads them in. The matrix's app has no file storage and the samples
// name no upload: whoever passes the permission (every clinic role) reaches 404, 503, or the 403 of
// the purpose (test/files/uploads-access.test.ts has the purposes by role).
import { randomUUID } from 'node:crypto';
import type { Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

/** `files.use`: every clinic role, never a super admin. */
const memberMissing: MatrixRow = {
  anonymous: 401,
  owner: 404,
  doctor: 404,
  receptionist: 404,
  assistant: 404,
  accountant: 404,
  platform_admin: 403,
};

const upload = (rest = '') => `/files/uploads/${randomUUID()}${rest}`;

export const FILE_ROWS: Matrix = {
  // An attachment is never the owner's nor the accountant's to send (spec A-07 Permissions).
  'POST /files/uploads': {
    ...memberMissing,
    owner: 403,
    doctor: 503,
    receptionist: 503,
    assistant: 503,
    accountant: 403,
  },
  'GET /files/uploads/:uploadId': memberMissing,
  'PUT /files/uploads/:uploadId/chunks/:offset': memberMissing,
  'POST /files/uploads/:uploadId/commit': memberMissing,
  'DELETE /files/uploads/:uploadId': memberMissing,
  'GET /files/content/:token': {
    ...memberMissing,
    owner: 503,
    doctor: 503,
    receptionist: 503,
    assistant: 503,
    accountant: 503,
  },
};

export const FILE_SAMPLES: Readonly<Record<string, Sample>> = {
  'POST /files/uploads': () => ({
    body: {
      purpose: 'attachment',
      patientId: randomUUID(),
      declaredMime: 'image/png',
      size: 10,
      sha256: 'a'.repeat(64),
    },
  }),
  'GET /files/uploads/:uploadId': () => ({ url: upload() }),
  'PUT /files/uploads/:uploadId/chunks/:offset': () => ({
    url: upload('/chunks/0'),
    body: Buffer.from('chunk'),
    contentType: 'application/octet-stream',
  }),
  'POST /files/uploads/:uploadId/commit': () => ({ url: upload('/commit') }),
  'DELETE /files/uploads/:uploadId': () => ({ url: upload() }),
  'GET /files/content/:token': () => ({ url: '/files/content/not-a-link' }),
};
