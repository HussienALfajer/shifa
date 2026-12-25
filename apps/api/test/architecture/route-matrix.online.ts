// Rows and samples of the route matrix for booking online (spec A-11a; slice A-11a-04), kept beside
// route-matrix.public.ts. No member's session is a patient's: every role is anonymous on a patient's
// route, and a patient is anonymous on every member's (test/online-booking/access.test.ts).
import { randomUUID } from 'node:crypto';
import { readDoctor } from './route-matrix.appointments.ts';
import type { Expected, Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

const everyone = (status: Expected): MatrixRow => ({
  anonymous: status,
  owner: status,
  doctor: status,
  receptionist: status,
  assistant: status,
  accountant: status,
  platform_admin: status,
});
/** @PatientOnly(): a patient's session alone. */
const patient: MatrixRow = everyone(401);
/** `booking.requests.decide`: the owner and the receptionist. */
const decides = (status: Expected): MatrixRow => ({
  ...everyone(403),
  anonymous: 401,
  owner: status,
  receptionist: status,
});

export const ONLINE_ROWS: Matrix = {
  // A device's own: 404 for a clinic or a hold that is not there; no number is linked to prove by
  'POST /public/holds': everyone(404),
  'GET /public/holds/:id': everyone(404),
  'POST /public/holds/:id/extend': everyone(404),
  'DELETE /public/holds/:id': everyone(404),
  'POST /patient/sign-in': everyone(503),
  'GET /patient/sign-in/:id': everyone(404),
  'POST /patient/sign-in/:id/birth-year': everyone(404),
  // The signed-in patient
  'GET /patient/session': patient,
  'DELETE /patient/session': patient,
  'PUT /patient/consent': patient,
  'GET /patient/persons': patient,
  'POST /patient/bookings/review': patient,
  'POST /patient/bookings': patient,
  'GET /patient/appointments': patient,
  'GET /patient/appointments/:id': patient,
  'POST /patient/appointments/:id/move': patient,
  'POST /patient/appointments/:id/cancel': patient,
  'GET /patient/appointments/:id/turn': patient,
  // «طلبات الحجز», and the charts bookings made
  'GET /booking/requests': decides(200),
  'GET /booking/requests/count': decides(200),
  'POST /booking/requests/:appointmentId/accept': decides(404),
  'POST /booking/requests/:appointmentId/decline': decides(404),
  'GET /booking/online-patients/:patientId/similar': decides(404),
  'POST /booking/online-patients/:patientId/join': decides(404),
  'POST /booking/online-patients/:patientId/keep': decides(404),
  'PUT /patients/:id/online-booking': decides(200),
};

export const isPatientRoute = (route: string): boolean => ONLINE_ROWS[route] === patient;

/** Public routes whose credential is the device's cookie (CREDENTIAL_ROUTES). */
export const DEVICE_ROUTES = Object.keys(ONLINE_ROWS).filter(
  (route) => route.includes('/public/holds') || route.includes('/patient/sign-in'),
);

const stamp = () => new Date().toISOString();
const requestsOf =
  (rest = ''): Sample =>
  async (ctx) => ({
    url: `/booking/requests${rest}?branchId=${(await readDoctor(ctx)).branchId}`,
  });
const command = () => ({ commandId: randomUUID() });
/** The matrix calls from one network: a fresh one each time keeps the limits out of the rows. */
const remoteAddress = () =>
  `10.${[0, 0, 0].map(() => String(1 + Math.floor(Math.random() * 250))).join('.')}`;

export const ONLINE_SAMPLES: Readonly<Record<string, Sample>> = {
  'POST /public/holds': () => ({
    remoteAddress: remoteAddress(),
    body: {
      address: 'no-such-clinic',
      doctorSlug: 'd-1',
      typeId: randomUUID(),
      startsAt: '2099-01-05T07:00:00.000Z',
    },
  }),
  'GET /public/holds/:id': () => ({ url: `/public/holds/${randomUUID()}` }),
  'POST /public/holds/:id/extend': () => ({ url: `/public/holds/${randomUUID()}/extend` }),
  'DELETE /public/holds/:id': () => ({ url: `/public/holds/${randomUUID()}` }),
  'POST /patient/sign-in': () => ({
    remoteAddress: remoteAddress(),
    body: { phone: '+963930000123', privacyVersion: 1 },
  }),
  'GET /patient/sign-in/:id': () => ({ url: `/patient/sign-in/${randomUUID()}` }),
  'POST /patient/sign-in/:id/birth-year': () => ({
    url: `/patient/sign-in/${randomUUID()}/birth-year`,
    body: { year: 1990 },
  }),
  // Refused before anything is read, for every caller of the matrix
  'PUT /patient/consent': () => ({ body: { privacyVersion: 1 } }),
  'POST /patient/bookings/review': () => ({ body: {} }),
  'POST /patient/bookings': () => ({ body: {} }),
  'GET /patient/appointments/:id': () => ({ url: `/patient/appointments/${randomUUID()}` }),
  'POST /patient/appointments/:id/move': () => ({
    url: `/patient/appointments/${randomUUID()}/move`,
    body: {},
  }),
  'POST /patient/appointments/:id/cancel': () => ({
    url: `/patient/appointments/${randomUUID()}/cancel`,
    body: {},
  }),
  'GET /patient/appointments/:id/turn': () => ({
    url: `/patient/appointments/${randomUUID()}/turn`,
  }),
  'GET /booking/requests': requestsOf(),
  'GET /booking/requests/count': requestsOf('/count'),
  'POST /booking/requests/:appointmentId/accept': () => ({
    url: `/booking/requests/${randomUUID()}/accept`,
    body: { ...command(), expectedUpdatedAt: stamp() },
  }),
  'POST /booking/requests/:appointmentId/decline': () => ({
    url: `/booking/requests/${randomUUID()}/decline`,
    body: { ...command(), reason: 'day_full', expectedUpdatedAt: stamp() },
  }),
  'GET /booking/online-patients/:patientId/similar': () => ({
    url: `/booking/online-patients/${randomUUID()}/similar`,
  }),
  'POST /booking/online-patients/:patientId/join': () => ({
    url: `/booking/online-patients/${randomUUID()}/join`,
    body: { ...command(), intoPatientId: randomUUID(), expectVersion: 1 },
  }),
  'POST /booking/online-patients/:patientId/keep': () => ({
    url: `/booking/online-patients/${randomUUID()}/keep`,
    body: { ...command(), expectVersion: 1 },
  }),
  'PUT /patients/:id/online-booking': async (ctx) => {
    const chart = await ctx.chart();
    return {
      url: `/patients/${chart.id}/online-booking`,
      body: { ...command(), blocked: true, expectedUpdatedAt: chart.updatedAt },
    };
  },
};
