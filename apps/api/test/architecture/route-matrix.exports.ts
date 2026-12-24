// Rows and samples of the route matrix for the clinic's full export (spec A-12 Permissions; slice
// A-12-04): `clinic.export`, the owner's alone. The samples name no export of the clinic: 404; the
// test app stores no files: 503. OPEN_WHEN_SUSPENDED is what the owner of a suspended clinic reaches,
// and nothing else (OD-274).
import { randomUUID } from 'node:crypto';
import type { Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

const owners: MatrixRow = {
  anonymous: 401,
  owner: 200,
  doctor: 403,
  receptionist: 403,
  assistant: 403,
  accountant: 403,
  platform_admin: 403,
};
const missing: MatrixRow = { ...owners, owner: 404 };
const unstored: MatrixRow = { ...owners, owner: 503 };

export const EXPORT_ROWS: Matrix = {
  'GET /clinic/exports': owners,
  'POST /clinic/exports': unstored,
  'GET /clinic/exports/notices': owners,
  'GET /clinic/exports/content/:token': missing,
  'GET /clinic/exports/:id': missing,
  'POST /clinic/exports/:id/notice/dismiss': missing,
  'POST /clinic/exports/:id/restart': missing,
  'POST /clinic/exports/:id/parts/:n/link': unstored,
  'DELETE /clinic/exports/:id': missing,
};

export const OPEN_WHEN_SUSPENDED: readonly string[] = Object.keys(EXPORT_ROWS);

const one = (rest = '') => `/clinic/exports/${randomUUID()}${rest}`;
/** Of the archive: synthetic. */
const ARCHIVE = 'long enough here';

export const EXPORT_SAMPLES: Readonly<Record<string, Sample>> = {
  'POST /clinic/exports': () => ({
    body: {
      commandId: randomUUID(),
      withFiles: false,
      archivePassword: ARCHIVE,
      password: 'matrix',
      code: '000000',
    },
  }),
  'GET /clinic/exports/content/:token': () => ({ url: '/clinic/exports/content/not-a-link' }),
  'GET /clinic/exports/:id': () => ({ url: one() }),
  'POST /clinic/exports/:id/notice/dismiss': () => ({ url: one('/notice/dismiss'), body: {} }),
  'POST /clinic/exports/:id/restart': () => ({
    url: one('/restart'),
    body: { archivePassword: ARCHIVE },
  }),
  'POST /clinic/exports/:id/parts/:n/link': () => ({ url: one('/parts/1/link'), body: {} }),
  'DELETE /clinic/exports/:id': () => ({ url: one() }),
};
