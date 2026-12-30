// Rows and samples of the route matrix for the patient app (spec A-11b; slice A-11b-04), part of
// route-matrix.online.ts. A patient's route refuses every member before it reads anything, so its
// sample is a body of any shape; «حساب المريض» in the chart takes a member's own permission.
import { randomUUID } from 'node:crypto';
import type { Expected, Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

export const everyone = (status: Expected): MatrixRow => ({
  anonymous: status,
  owner: status,
  doctor: status,
  receptionist: status,
  assistant: status,
  accountant: status,
  platform_admin: status,
});
/** @PatientOnly(): a patient's session alone. */
export const patient: MatrixRow = everyone(401);
/** `patients.app_links.manage`, `patients.phone.verify`: the owner and the receptionist. */
const reception = (status: Expected): MatrixRow => ({
  ...everyone(403),
  anonymous: 401,
  owner: status,
  receptionist: status,
});

/** The patient's own routes with neither a body nor a path parameter: they need no sample. */
const PLAIN = [
  'GET /patient/home',
  'GET /patient/realtime-token',
  'GET /patient/account/deletion',
  'GET /patient/charts/found',
  'GET /patient/consents',
  'DELETE /patient/consents/codes/current',
  'GET /patient/papers',
  'GET /patient/inbox',
  'GET /patient/devices',
  'GET /patient/favourites',
  'POST /patient/devices/current/test',
];
/** With one of them, or both: called with a new id and an empty body. */
const SAMPLED = [
  'POST /patient/account/deletion/proof',
  'POST /patient/account/recovery',
  'POST /patient/account/restore',
  'GET /patient/account/recovery/:id',
  'POST /patient/session/proof',
  'GET /patient/session/proof/:id',
  'POST /patient/phone-change',
  'GET /patient/phone-change/:id',
  'POST /patient/phone-change/:id/take',
  'GET /patient/account/deletion/proof/:id',
  'POST /patient/account/deletion/proof/:id/claim',
  'POST /patient/account/deletion',
  'PUT /patient/appointments/:id/alerts',
  'POST /patient/appointments/:id/confirm',
  'DELETE /patient/appointments/:id/move',
  'POST /patient/check-in',
  'POST /patient/persons',
  'PUT /patient/persons/self',
  'PATCH /patient/persons/:id',
  'DELETE /patient/persons/:id',
  'POST /patient/charts/found/:id/link',
  'DELETE /patient/links/:id',
  'POST /patient/persons/:id/consent',
  'POST /patient/consents/codes',
  'POST /patient/consents/:id/end',
  'GET /patient/papers/:id',
  'GET /patient/papers/:id/file',
  'POST /patient/papers/:id/answers',
  'GET /patient/persons/:id/health',
  'PUT /patient/persons/:id/health',
  'PUT /patient/persons/:id/health/sharing',
  'GET /patient/persons/:id/openings',
  'POST /patient/inbox/read',
  'PUT /patient/devices/current',
  'POST /patient/devices/receipts',
  'DELETE /patient/devices/:id',
  'PUT /patient/favourites/:address/:doctorSlug',
  'DELETE /patient/favourites/:address/:doctorSlug',
];

export const APP_ROWS: Matrix = {
  ...Object.fromEntries([...PLAIN, ...SAMPLED].map((route) => [route, patient])),
  // The public side: the search and what the app is told of itself
  'POST /public/doctors/search': everyone(200),
  'GET /public/places': everyone(200),
  'GET /public/app-config': everyone(200),
  // A device's own proof: none of these is there, and no number is linked to prove by
  'POST /patient/sign-in/:id/claim': everyone(404),
  'POST /patient/sign-in/:id/identity-claim': everyone(404),
  'POST /public/account-deletion': everyone(503),
  'GET /public/account-deletion/:id': everyone(404),
  'POST /public/account-deletion/:id/claim': everyone(404),
  'POST /public/account-deletion/:id/birth-year': everyone(404),
  'POST /public/account-deletion/:id/identity-claim': everyone(404),
  'POST /public/account-deletion/:id/confirm': everyone(404),
  // «حساب المريض»: who sees a chart may ask whether somebody is linked (`patients.view`)
  'GET /patients/:id/app-links': { ...everyone(200), anonymous: 401, platform_admin: 403 },
  // The tries it names are not there (`attempt_gone`)
  'POST /patients/:id/app-links': reception(409),
  'POST /patients/:id/app-links/:linkId/consent': reception(404),
  'POST /patients/:id/app-links/:linkId/stop-file': reception(404),
  'POST /patients/:id/app-links/:linkId/end': reception(404),
  'POST /patients/identity-claims/:id/confirm': reception(404),
};

const ID = '00000000-0000-4000-8000-0000000000fe';
/** The route's own path, with something in each parameter. */
const pathOf = (route: string): string =>
  (route.split(' ')[1] ?? '')
    .replace(':address', 'no-such-clinic')
    .replace(':doctorSlug', 'd-1')
    .replace(/:id|:linkId/g, ID);
const command = () => ({ commandId: randomUUID() });
const onLink =
  (act: string, body: Record<string, unknown>): Sample =>
  async (ctx) => ({
    url: `/patients/${(await ctx.chart()).id}/app-links/${ID}/${act}`,
    body: { ...command(), ...body },
  });
/** A fresh network each time keeps the limits out of the rows. */
const remoteAddress = () =>
  `10.${[0, 0, 0].map(() => String(1 + Math.floor(Math.random() * 250))).join('.')}`;

export const APP_SAMPLES: Readonly<Record<string, Sample>> = {
  ...Object.fromEntries(
    SAMPLED.map((route): [string, Sample] => [
      route,
      () => ({ url: pathOf(route), ...(route.startsWith('GET ') ? {} : { body: {} }) }),
    ]),
  ),
  'GET /public/app-config': () => ({ url: '/public/app-config?platform=android&version=1.0.0' }),
  'POST /public/doctors/search': () => ({ remoteAddress: remoteAddress(), body: {} }),
  'POST /patient/sign-in/:id/claim': () => ({ url: `/patient/sign-in/${ID}/claim` }),
  'POST /patient/sign-in/:id/identity-claim': () => ({
    url: `/patient/sign-in/${ID}/identity-claim`,
  }),
  'POST /public/account-deletion': () => ({
    remoteAddress: remoteAddress(),
    body: { phone: '+963930000123' },
  }),
  'GET /public/account-deletion/:id': () => ({ url: `/public/account-deletion/${ID}` }),
  'POST /public/account-deletion/:id/claim': () => ({
    url: `/public/account-deletion/${ID}/claim`,
  }),
  'POST /public/account-deletion/:id/birth-year': () => ({
    url: `/public/account-deletion/${ID}/birth-year`,
    body: { year: 1990 },
  }),
  'POST /public/account-deletion/:id/identity-claim': () => ({
    url: `/public/account-deletion/${ID}/identity-claim`,
  }),
  'POST /public/account-deletion/:id/confirm': () => ({
    url: `/public/account-deletion/${ID}/confirm`,
    body: { ...command(), appointments: 'keep' },
  }),
  'GET /patients/:id/app-links': async (ctx) => ({
    url: `/patients/${(await ctx.chart()).id}/app-links`,
  }),
  'POST /patients/:id/app-links': async (ctx) => ({
    url: `/patients/${(await ctx.chart()).id}/app-links`,
    body: { ...command(), attemptId: ID, relation: 'self', idSeen: true },
  }),
  'POST /patients/:id/app-links/:linkId/consent': onLink('consent', {
    present: true,
    agreed: true,
    expectVersion: 1,
  }),
  'POST /patients/:id/app-links/:linkId/stop-file': onLink('stop-file', { expectVersion: 1 }),
  'POST /patients/:id/app-links/:linkId/end': onLink('end', {
    reason: 'by_mistake',
    expectVersion: 1,
  }),
  'POST /patients/identity-claims/:id/confirm': () => ({
    url: `/patients/identity-claims/${ID}/confirm`,
    body: {
      ...command(),
      given: 'ليلى',
      father: null,
      family: 'التجريبي',
      birthYear: 1990,
      idSeen: true,
    },
  }),
};
