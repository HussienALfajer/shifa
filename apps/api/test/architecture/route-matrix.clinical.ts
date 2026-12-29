// Rows and samples of the route matrix for the clinical routes (spec A-07; slice A-07-02 first),
// kept beside route-matrix.expected.ts, which spreads them in. The samples name no visit, chart or
// branch of the clinic: whoever passes the guard reaches 404 and changes nothing.
import { randomUUID } from 'node:crypto';
import { TENANT_A } from '../access/probe.ts';
import { printProfileBody, printSettingsBody } from '../print/bodies.ts';
import type { Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

/** `clinical.notes.write`: a doctor (an owner only with a doctor role). */
export const noteWriters: MatrixRow = {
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
export const noteReaders: MatrixRow = { ...noteWriters, assistant: 404 };

/** `clinical.attachments.upload`: the doctor, the assistant and reception. */
const attachers: MatrixRow = { ...noteReaders, receptionist: 404 };

/** `files.use`, then either key of the attachments, refused before the look-up. */
const anyMember: MatrixRow = attachers;

/** `clinical.setup.manage`: the owner; a support session reads. */
export const ownerOnly: MatrixRow = { ...noteWriters, doctor: 403 };

/** @PlatformAdmin(): super admins only. */
const superAdmin: MatrixRow = { ...ownerOnly, platform_admin: 200 };
const superAdminMissing: MatrixRow = { ...superAdmin, platform_admin: 404 };

const VERSIONS = '/platform/clinical-lists/diagnoses/versions';
/** A route under a chart that is not the clinic's. */
export const chart = (part: string) => `/clinical/patients/${randomUUID()}/${part}`;
/** An attachment that is not the clinic's. */
const attachment = (rest = '') => `/clinical/attachments/${randomUUID()}${rest}`;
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
  // A-07-05: the chart's history, alerts, cards and timeline (reading and intake are the same two
  // roles by default; test/clinical/history-access.test.ts has the member switches)
  'GET /clinical/lists/allergens': { ...noteReaders, doctor: 200, assistant: 200 },
  'GET /clinical/patients/:id/alerts': noteReaders,
  'GET /clinical/patients/:id/summary': noteReaders,
  'GET /clinical/patients/:id/timeline': noteReaders,
  'GET /clinical/visits/:id/brief': noteReaders,
  'GET /clinical/patients/:id/history': noteReaders,
  'POST /clinical/patients/:id/history': noteReaders,
  'PUT /clinical/patients/:id/history/no-known-allergy': noteReaders,
  'POST /clinical/patients/:id/history/reviewed': noteReaders,
  'PATCH /clinical/history/:id': noteReaders,
  'GET /clinical/history/:id/revisions': noteReaders,
  'POST /clinical/history/:id/end': noteReaders,
  'POST /clinical/history/:id/confirm': noteWriters,
  // B-01-02: the dental chart. The matrix's clinic does not hold `pack.dental`, so whoever passes
  // the permission is refused for it (test/clinical/teeth-access.test.ts has the clinic that does,
  // the assistant's switch and whose visit it is).
  'GET /clinical/patients/:id/teeth': noteReaders,
  'POST /clinical/visits/:id/teeth': { ...noteReaders, doctor: 403, assistant: 403 },
  // B-01-06: on paper by a dentist alone, which the matrix's doctor and assistant are not.
  'POST /clinical/patients/:id/teeth/preview': { ...noteReaders, doctor: 403, assistant: 403 },
  'POST /clinical/patients/:id/teeth/issue': { ...noteReaders, doctor: 403, assistant: 403 },
  'GET /me/dental-favourites': { ...noteWriters, doctor: 200 },
  // The matrix's doctor has no membership row: 403 past the permission.
  'PUT /me/dental-favourites': { ...noteWriters, doctor: 403 },
  'PUT /me/diagnosis-favourites/:code': noteWriters,
  'POST /me/diagnosis-favourites': { ...noteWriters, doctor: 403 },
  'DELETE /me/diagnosis-favourites/:code': { ...noteWriters, doctor: 403 },
  // A-07-06: copying, services and «عباراتي». Past the permission the samples name no visit and no
  // phrase, or a section no template has; hiding is of no phrase, showing changes nothing.
  'GET /clinical/visits/:id/previous-section/:linkId': noteWriters,
  // A-09-03: the follow-up a doctor means
  'PUT /clinical/visits/:id/follow-up': noteWriters,
  'GET /clinical/visits/:id/services/choices': noteWriters,
  'POST /clinical/visits/:id/services': noteWriters,
  'DELETE /clinical/visits/:id/services/:invoiceLineId': noteWriters,
  'GET /me/phrases': { ...noteWriters, doctor: 200 },
  'POST /me/phrases': { ...noteWriters, doctor: 400 },
  'PATCH /me/phrases/:id': noteWriters,
  'PUT /me/phrases/order': { ...noteWriters, doctor: 400 },
  'DELETE /me/phrases/:id': noteWriters,
  'POST /me/phrases/:id/restore': { ...noteWriters, doctor: 410 },
  'POST /me/phrases/:id/used': noteWriters,
  'PUT /me/phrases/platform/:phraseId/hidden': noteWriters,
  'DELETE /me/phrases/platform/:phraseId/hidden': { ...noteWriters, doctor: 200 },
  // A-07-07: signing, addenda, «بانتظار التوقيع». The samples name no visit; the lists are empty.
  'POST /clinical/visits/:id/sign': noteWriters,
  'POST /clinical/visits/:id/addenda': noteWriters,
  'GET /clinical/visits/unsigned': { ...noteWriters, doctor: 200 },
  'POST /clinical/visits/delete-empty': noteWriters,
  'GET /clinical/visits/unsigned/by-doctor': { ...ownerOnly, owner: 200 },
  // A-07-09: attachments. The gallery and the changes of one pass `files.use`, and the service
  // decides: no key for the record nor for attaching is 403, an attachment not seen is 404.
  'GET /clinical/patients/:id/attach-context': attachers,
  'POST /clinical/patients/:id/attachments': attachers,
  'GET /clinical/patients/:id/attachments': attachers,
  'GET /clinical/attachments/:id/thumbnail': noteReaders,
  'POST /clinical/attachments/:id/link': noteReaders,
  'PATCH /clinical/attachments/:id': anyMember,
  'POST /clinical/attachments/:id/hide': anyMember,
  'POST /clinical/attachments/:id/restore': anyMember,
  // A-08-02: drugs. Writing with them is the doctor's; the search and the clinic's own drugs carry
  // a key every member holds and the handler asks for either key: 403 to the rest. The matrix's
  // doctor has no membership row: starring and unstarring answer 403 past the permission.
  'GET /clinical/drugs/start': { ...noteWriters, doctor: 200 },
  'POST /clinical/drugs/search': { ...noteWriters, owner: 200, doctor: 200 },
  'GET /clinical/rx-templates': { ...noteWriters, doctor: 200 },
  'GET /clinical/report-wording': { ...noteWriters, doctor: 200 },
  'GET /me/favourite-drugs': { ...noteWriters, doctor: 200 },
  'PUT /me/favourite-drugs/:source/:drugId': { ...noteWriters, doctor: 403 },
  'DELETE /me/favourite-drugs/:source/:drugId': { ...noteWriters, doctor: 403 },
  'POST /clinical/clinic-drugs/search': { ...noteWriters, owner: 200, doctor: 200 },
  'POST /clinical/clinic-drugs': { ...noteWriters, owner: 400, doctor: 400 },
  'PATCH /clinical/clinic-drugs/:id': { ...noteWriters, owner: 404 },
  // A-08-02: the letterhead is the owner's (the sample saves over a version that is not there: 409).
  // «طباعتي» is the doctor's own: the matrix's doctor has no membership row, so 404 past the
  // permission; a picture carries the key every member holds and answers 404 to all but its doctor.
  'GET /clinic/print-settings': { ...ownerOnly, owner: 200 },
  'PUT /clinic/print-settings': { ...ownerOnly, owner: 409 },
  'GET /clinic/print-settings/logo': { ...ownerOnly, owner: 404 },
  'GET /me/print-profile': noteWriters,
  'PUT /me/print-profile': noteWriters,
  'GET /me/print-profile/images/:kind': {
    ...noteWriters,
    owner: 404,
    receptionist: 404,
    assistant: 404,
    accountant: 404,
  },
  'DELETE /me/print-profile/images/:kind': noteWriters,
  // The super admin's lists. The writes name no version, or a list never enabled: nothing changes.
  'GET /platform/clinical-lists': superAdmin,
  'GET /platform/clinical-lists/:key/versions': superAdmin,
  'GET /platform/clinical-lists/:key/versions/:version/items': superAdmin,
  'POST /platform/clinical-lists/:key/versions/:version/items/search': superAdmin,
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
  'PUT /clinical/settings': () => ({
    body: { clinicId: TENANT_A, expectVersion: 9999, unsignedAfterHours: 24 },
  }),
  'POST /clinical/settings/accept-platform-version': () => ({
    body: { clinicId: TENANT_A, version: 'none' },
  }),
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
  'GET /clinical/patients/:id/alerts': () => ({ url: chart('alerts') }),
  'GET /clinical/patients/:id/summary': () => ({ url: chart('summary') }),
  'GET /clinical/patients/:id/timeline': () => ({ url: chart('timeline') }),
  'GET /clinical/visits/:id/brief': () => ({ url: `/clinical/visits/${randomUUID()}/brief` }),
  'GET /clinical/patients/:id/history': () => ({ url: chart('history') }),
  'POST /clinical/patients/:id/history': () => ({
    url: chart('history'),
    body: { type: 'social', text: 'مصفوفة' },
  }),
  'PUT /clinical/patients/:id/history/no-known-allergy': () => ({
    url: chart('history/no-known-allergy'),
  }),
  'POST /clinical/patients/:id/history/reviewed': () => ({ url: chart('history/reviewed') }),
  'PATCH /clinical/history/:id': () => ({
    url: `/clinical/history/${randomUUID()}`,
    body: { expectVersion: 1, flagged: true },
  }),
  'GET /clinical/history/:id/revisions': () => ({
    url: `/clinical/history/${randomUUID()}/revisions`,
  }),
  'POST /clinical/history/:id/end': () => ({
    url: `/clinical/history/${randomUUID()}/end`,
    body: { expectVersion: 1, on: '2026-12-23', reason: 'مصفوفة' },
  }),
  'POST /clinical/history/:id/confirm': () => ({
    url: `/clinical/history/${randomUUID()}/confirm`,
    body: { expectVersion: 1 },
  }),
  'GET /clinical/patients/:id/teeth': () => ({ url: chart('teeth') }),
  'POST /clinical/patients/:id/teeth/preview': () => ({
    url: chart('teeth/preview'),
    body: { day: '2026-12-01', branchId: randomUUID() },
  }),
  'POST /clinical/patients/:id/teeth/issue': () => ({
    url: chart('teeth/issue'),
    body: {
      commandId: randomUUID(),
      day: '2026-12-01',
      branchId: randomUUID(),
      signing: 'hand',
      versions: [],
    },
  }),
  'POST /clinical/visits/:id/teeth': () => ({
    url: `/clinical/visits/${randomUUID()}/teeth`,
    body: {
      commands: [
        {
          commandId: randomUUID(),
          deviceTime: '2026-12-28T07:00:00.000Z',
          kind: 'undo',
          recordId: randomUUID(),
          baseVersions: [],
        },
      ],
    },
  }),
  'PUT /me/dental-favourites': () => ({ body: { adult: ['caries'], child: [] } }),
  'PUT /me/diagnosis-favourites/:code': () => ({ url: '/me/diagnosis-favourites/E11.9' }),
  'POST /me/diagnosis-favourites': () => ({ body: { text: 'مصفوفة' } }),
  'DELETE /me/diagnosis-favourites/:code': () => ({ url: '/me/diagnosis-favourites/E11.9' }),
  'PUT /clinical/visits/:id/follow-up': () => ({
    url: `/clinical/visits/${randomUUID()}/follow-up`,
    body: { commandId: randomUUID(), interval: '1m' },
  }),
  'GET /clinical/visits/:id/previous-section/:linkId': () => ({
    url: `/clinical/visits/${randomUUID()}/previous-section/plan`,
  }),
  'GET /clinical/visits/:id/services/choices': () => ({
    url: `/clinical/visits/${randomUUID()}/services/choices`,
  }),
  'POST /clinical/visits/:id/services': () => ({
    url: `/clinical/visits/${randomUUID()}/services`,
    body: { commandId: randomUUID(), serviceId: randomUUID(), quantity: 1 },
  }),
  'DELETE /clinical/visits/:id/services/:invoiceLineId': () => ({
    url: `/clinical/visits/${randomUUID()}/services/${randomUUID()}`,
  }),
  'POST /clinical/visits/:id/sign': () => ({
    url: `/clinical/visits/${randomUUID()}/sign`,
    body: { expectVersion: 1, expectServices: 'none' },
  }),
  'POST /clinical/visits/:id/addenda': () => ({
    url: `/clinical/visits/${randomUUID()}/addenda`,
    body: { commandId: randomUUID(), reason: 'correction', text: 'مصفوفة' },
  }),
  'POST /clinical/visits/delete-empty': () => ({ body: { visitIds: [randomUUID()] } }),
  'GET /clinical/patients/:id/attach-context': () => ({ url: chart('attach-context') }),
  'POST /clinical/patients/:id/attachments': () => ({
    url: chart('attachments'),
    body: {
      commandId: randomUUID(),
      fileId: randomUUID(),
      type: 'photo',
      paperDate: '2026-12-01',
    },
  }),
  'GET /clinical/patients/:id/attachments': () => ({ url: chart('attachments') }),
  'GET /clinical/attachments/:id/thumbnail': () => ({ url: attachment('/thumbnail') }),
  'POST /clinical/attachments/:id/link': () => ({ url: attachment('/link') }),
  'PATCH /clinical/attachments/:id': () => ({
    url: attachment(),
    body: { expectVersion: 1, type: 'photo' },
  }),
  'POST /clinical/attachments/:id/hide': () => ({
    url: attachment('/hide'),
    body: { reason: 'duplicate' },
  }),
  'POST /clinical/attachments/:id/restore': () => ({ url: attachment('/restore') }),
  'GET /me/phrases': () => ({ url: '/me/phrases?template=shifa:core/visit-note' }),
  'POST /me/phrases': () => ({ body: { linkId: 'none', text: 'مصفوفة' } }),
  'PATCH /me/phrases/:id': () => ({
    url: `/me/phrases/${randomUUID()}`,
    body: { expectVersion: 1, text: 'مصفوفة' },
  }),
  'PUT /me/phrases/order': () => ({ body: { linkId: 'none', ids: [] } }),
  'DELETE /me/phrases/:id': () => ({ url: `/me/phrases/${randomUUID()}` }),
  'POST /me/phrases/:id/restore': () => ({ url: `/me/phrases/${randomUUID()}/restore` }),
  'POST /me/phrases/:id/used': () => ({
    url: `/me/phrases/${randomUUID()}/used`,
    body: { commandId: randomUUID() },
  }),
  'PUT /me/phrases/platform/:phraseId/hidden': () => ({
    url: '/me/phrases/platform/plan:none/hidden',
  }),
  'DELETE /me/phrases/platform/:phraseId/hidden': () => ({
    url: '/me/phrases/platform/plan:none/hidden',
  }),
  'POST /clinical/drugs/search': () => ({ body: { query: 'مصفوفة' } }),
  'GET /clinical/report-wording': () => ({ url: '/clinical/report-wording?kind=referral' }),
  'PUT /me/favourite-drugs/:source/:drugId': () => ({
    url: '/me/favourite-drugs/platform/none',
    body: { dose: null },
  }),
  'DELETE /me/favourite-drugs/:source/:drugId': () => ({
    url: '/me/favourite-drugs/platform/none',
  }),
  'POST /clinical/clinic-drugs/search': () => ({
    body: { query: null, state: 'active', cursor: null },
  }),
  // A group the platform does not have: 400 `unknown_group`, nothing added.
  'POST /clinical/clinic-drugs': () => ({
    body: {
      commandId: randomUUID(),
      name: 'مصفوفة',
      strength: null,
      form: 'tablet',
      tradeName: null,
      group: 'none-of-them',
    },
  }),
  'PATCH /clinical/clinic-drugs/:id': () => ({
    url: `/clinical/clinic-drugs/${randomUUID()}`,
    body: { expectVersion: 1, state: 'archived' },
  }),
  'PUT /clinic/print-settings': () => ({ body: printSettingsBody(999) }),
  'PUT /me/print-profile': () => ({ body: printProfileBody(0) }),
  'GET /me/print-profile/images/:kind': () => ({ url: '/me/print-profile/images/signature' }),
  'DELETE /me/print-profile/images/:kind': () => ({
    url: '/me/print-profile/images/stamp?expectVersion=1',
  }),
  'GET /platform/clinical-lists/:key/versions': () => ({ url: VERSIONS }),
  'GET /platform/clinical-lists/:key/versions/:version/items': () => ({
    url: `${VERSIONS}/2026.1/items`,
  }),
  'POST /platform/clinical-lists/:key/versions/:version/items/search': () => ({
    url: `${VERSIONS}/2026.1/items/search`,
    body: { query: null, group: null, special: false, cursor: null },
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
