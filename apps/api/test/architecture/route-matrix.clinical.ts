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

/**
 * `clinical.notes.view` by role default: the doctor and the assistant (a support session too);
 * `clinical.intake.write` the same two (no support session).
 */
const noteReaders: MatrixRow = { ...noteWriters, assistant: 404 };

/** `clinical.setup.manage`: the owner; a support session reads. */
const ownerOnly: MatrixRow = { ...noteWriters, doctor: 403 };

/** @PlatformAdmin(): super admins only. */
const superAdmin: MatrixRow = { ...ownerOnly, platform_admin: 200 };
const superAdminMissing: MatrixRow = { ...superAdmin, platform_admin: 404 };

const VERSIONS = '/platform/clinical-lists/diagnoses/versions';
const REASON = { reason: 'سبب تجريبي لاختبار المصفوفة' };

export const CLINICAL_ROWS: Matrix = {
  // A-07-02: visits and the draft note
  'POST /clinical/visits': noteWriters,
  'GET /clinical/visits/by-appointment/:appointmentId': noteReaders,
  'GET /clinical/visits/:id': noteReaders,
  'PUT /clinical/visits/:id/note': noteWriters,
  // A-07-03: vitals and the clinical settings. The samples of the settings' writes name a version
  // that is not the clinic's: 409 `stale`, nothing saved.
  'GET /clinical/vitals/context': noteReaders,
  'POST /clinical/vitals': noteReaders,
  'PUT /clinical/vitals/:id': noteReaders,
  'GET /clinical/settings': { ...ownerOnly, owner: 200 },
  'PUT /clinical/settings': { ...ownerOnly, owner: 409 },
  'POST /clinical/settings/accept-platform-version': { ...ownerOnly, owner: 409 },
  'GET /clinical/settings/changes': { ...ownerOnly, owner: 200 },
  // A-07-04: diagnoses, the problem list and favourites, for who writes notes. The list is not
  // enabled in the matrix's database: its search answers 409 `list_hidden`, a code 404. The
  // matrix's doctor has no membership row, so a free-text favourite and a removal answer 403 past
  // the permission (test/clinical/favourites.test.ts has the 2xx paths).
  'GET /clinical/diagnoses/start': noteWriters,
  'POST /clinical/diagnoses/search': { ...noteWriters, doctor: 409 },
  'POST /clinical/visits/:id/diagnoses': noteWriters,
  'PATCH /clinical/visits/:id/diagnoses/:diagnosisId': noteWriters,
  'DELETE /clinical/visits/:id/diagnoses/:diagnosisId': noteWriters,
  'POST /clinical/problems/:id/resolve': noteWriters,
  'PUT /me/diagnosis-favourites/:code': noteWriters,
  'POST /me/diagnosis-favourites': { ...noteWriters, doctor: 403 },
  'DELETE /me/diagnosis-favourites/:code': { ...noteWriters, doctor: 403 },
  // The super admin's lists. The writes name no version, or a list never enabled: nothing changes.
  'GET /platform/clinical-lists': superAdmin,
  'GET /platform/clinical-lists/:key/versions': superAdmin,
  'GET /platform/clinical-lists/:key/versions/:version/items': superAdmin,
  'GET /platform/clinical-lists/:key/versions/:version/diff': superAdmin,
  'POST /platform/clinical-lists/:key/versions/:version/review': superAdminMissing,
  'POST /platform/clinical-lists/:key/versions/:version/enable': superAdminMissing,
  'POST /platform/clinical-lists/:key/hide': { ...superAdmin, platform_admin: 409 },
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
  'GET /clinical/vitals/context': () => ({
    url: `/clinical/vitals/context?patientId=${randomUUID()}`,
  }),
  'POST /clinical/vitals': () => ({
    body: {
      commandId: randomUUID(),
      deviceTime: '2026-12-23T07:00:00.000Z',
      patientId: randomUUID(),
      visitId: randomUUID(),
      takenAt: '2026-12-23T07:00:00.000Z',
      values: { pulse: '71' },
    },
  }),
  'PUT /clinical/vitals/:id': () => ({
    url: `/clinical/vitals/${randomUUID()}`,
    body: {
      commandId: randomUUID(),
      expectVersion: 1,
      takenAt: '2026-12-23T07:00:00.000Z',
      values: { pulse: '71' },
    },
  }),
  'PUT /clinical/settings': () => ({ body: { expectVersion: 9999, unsignedAfterHours: 24 } }),
  'POST /clinical/settings/accept-platform-version': () => ({ body: { version: 'none' } }),
  'GET /clinical/diagnoses/start': () => ({
    url: `/clinical/diagnoses/start?patientId=${randomUUID()}`,
  }),
  'POST /clinical/diagnoses/search': () => ({ body: { query: 'سكري' } }),
  'POST /clinical/visits/:id/diagnoses': () => ({
    url: `/clinical/visits/${randomUUID()}/diagnoses`,
    body: {
      commandId: randomUUID(),
      deviceTime: '2026-12-23T07:00:00.000Z',
      kind: 'free_text',
      text: 'مصفوفة',
      certainty: 'provisional',
    },
  }),
  'PATCH /clinical/visits/:id/diagnoses/:diagnosisId': () => ({
    url: `/clinical/visits/${randomUUID()}/diagnoses/${randomUUID()}`,
    body: { expectVersion: 1, certainty: 'confirmed' },
  }),
  'DELETE /clinical/visits/:id/diagnoses/:diagnosisId': () => ({
    url: `/clinical/visits/${randomUUID()}/diagnoses/${randomUUID()}?expectVersion=1`,
  }),
  'POST /clinical/problems/:id/resolve': () => ({
    url: `/clinical/problems/${randomUUID()}/resolve`,
    body: { expectVersion: 1, on: '2026-12-23' },
  }),
  'PUT /me/diagnosis-favourites/:code': () => ({ url: '/me/diagnosis-favourites/E11.9' }),
  'POST /me/diagnosis-favourites': () => ({ body: { text: 'مصفوفة' } }),
  'DELETE /me/diagnosis-favourites/:code': () => ({ url: '/me/diagnosis-favourites/E11.9' }),
  'GET /platform/clinical-lists/:key/versions': () => ({ url: VERSIONS }),
  'GET /platform/clinical-lists/:key/versions/:version/items': () => ({
    url: `${VERSIONS}/2026.1/items`,
  }),
  'GET /platform/clinical-lists/:key/versions/:version/diff': () => ({
    url: `${VERSIONS}/2026.1/diff`,
  }),
  'POST /platform/clinical-lists/:key/versions/:version/review': () => ({
    url: `${VERSIONS}/0/review`,
    body: { reviewerName: 'د. مراجع تجريبي', reviewedOn: '2026-12-01' },
  }),
  'POST /platform/clinical-lists/:key/versions/:version/enable': () => ({
    url: `${VERSIONS}/0/enable`,
    body: REASON,
  }),
  'POST /platform/clinical-lists/:key/hide': () => ({
    url: '/platform/clinical-lists/diagnoses/hide',
    body: REASON,
  }),
};
