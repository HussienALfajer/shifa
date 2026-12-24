// Rows and samples of the route matrix for messaging and phone verification (spec A-09; slice
// A-09-02). The matrix's app has no WhatsApp gateway and no linked number, so what passes the guard
// ends on the route's own answer: 503 where a gateway is needed, 409 `not_linked` or `stale`, 404
// for a proof, a claim or an invitation nobody made. The answers with a gateway:
// test/messaging/*.test.ts and test/verification/*.test.ts.
import { randomUUID } from 'node:crypto';
import { ORIGINAL_WORDINGS } from '@shifa/contracts';
import type { Expected, Matrix, MatrixRow, Sample } from './route-matrix.expected.ts';

/** Routes whose credential is in the request (route-matrix.expected.ts, CREDENTIAL_ROUTES). */
export const MESSAGING_CREDENTIAL_ROUTES: readonly string[] = [
  'POST /auth/password-reset',
  'GET /auth/password-reset/:id',
  'POST /auth/password-reset/:id/complete',
  'POST /webhooks/whatsapp/:container',
];

/** `clinic.settings.manage`: the clinic's number is its owner's alone (spec A-09, Permissions). */
const owner = (answer: Expected): MatrixRow => ({
  anonymous: 401,
  owner: answer,
  doctor: 403,
  receptionist: 403,
  assistant: 403,
  accountant: 403,
  platform_admin: 403,
});

/** `messages.view`: every clinic role but the accountant. */
const messageReaders = (answer: Expected): MatrixRow => ({
  ...owner(answer),
  doctor: answer,
  receptionist: answer,
  assistant: answer,
});

/** `patients.phone.verify`, `messages.send`: the owner and reception. */
const phoneVerifiers = (answer: Expected): MatrixRow => ({
  ...owner(answer),
  receptionist: answer,
});
const senders = phoneVerifiers;

/** Every clinic role has a bell; what it holds is decided by what each may act on. */
const members = (answer: Expected): MatrixRow => ({
  ...messageReaders(answer),
  accountant: answer,
});

const superAdmin = (answer: Expected): MatrixRow => ({
  ...owner(403),
  platform_admin: answer,
});

const everyone = (answer: Expected): MatrixRow => ({
  anonymous: answer,
  owner: answer,
  doctor: answer,
  receptionist: answer,
  assistant: answer,
  accountant: answer,
  platform_admin: answer,
});

const signedIn = (answer: Expected): MatrixRow => ({ ...everyone(answer), anonymous: 401 });

export const MESSAGING_ROWS: Matrix = {
  'GET /messaging/whatsapp': owner(200),
  'GET /messaging/whatsapp/risk': owner(200),
  'POST /messaging/whatsapp/link': owner(503),
  'GET /messaging/whatsapp/qr': owner(409),
  'DELETE /messaging/whatsapp/link': owner(409),
  'DELETE /messaging/whatsapp': owner(409),
  'POST /messaging/whatsapp/resume': owner(409),
  'POST /messaging/whatsapp/test': owner(409),
  'GET /messaging/whatsapp/test/:id': owner(404),
  'GET /messaging/opt-in': messageReaders(409),
  // messages.setup.manage (A-09-03): the owner's; a support session only reads
  'GET /messaging/events': owner(200),
  'PUT /messaging/events/:event': owner(409),
  'GET /messaging/events/:event/wordings': owner(200),
  'PUT /messaging/events/:event/wordings': owner(409),
  'POST /messaging/events/:event/wordings/restore': owner(409),
  // messages.send (A-09-04): what waits for a member, and patients' replies. The samples name no
  // task, reply or appointment: whoever passes the guard reaches 404
  'GET /messaging/tasks': senders(200),
  'GET /messaging/tasks/count': senders(200),
  'PUT /messaging/tasks/:id/taken': senders(404),
  'DELETE /messaging/tasks/:id/taken': senders(404),
  'POST /messaging/tasks/:id/done': senders(404),
  'POST /messaging/tasks/:id/dismiss': senders(404),
  'POST /messaging/tasks/:id/reopen': senders(404),
  'GET /messaging/follow-ups': senders(200),
  'POST /messaging/follow-ups/remind': senders(200),
  'GET /messaging/replies': senders(200),
  'POST /messaging/replies/:id/keep': senders(404),
  'POST /messaging/replies/:id/seen': senders(404),
  'POST /appointments/:id/messages': senders(404),
  // messages.view: how messages stand, and the text of one
  'GET /patients/:id/messages': messageReaders(404),
  'GET /appointments/:id/messages': messageReaders(404),
  'GET /messaging/messages/:id/text': messageReaders(404),
  'GET /me/notices/count': members(200),
  'GET /me/notices': members(200),
  'POST /me/notices/read': members(200),
  // The super admin's: states and counts, never a clinic's number
  'GET /platform/clinics/:id/messaging': superAdmin(200),
  'PUT /platform/clinics/:id/messaging/stop': superAdmin(409),
  'GET /platform/messaging': superAdmin(200),
  'POST /platform/messaging/link': superAdmin(503),
  'DELETE /platform/messaging/link': superAdmin(200),
  'GET /platform/messaging/qr': superAdmin(409),
  'PUT /platform/messaging/stop-all': superAdmin(200),
  // The gateway's own: by host, signature and time, never by a session. No gateway: no webhook
  'POST /webhooks/whatsapp/:container': everyone(404),
  // Proving a phone: public for a forgotten password (by the browser's own cookie after that), the
  // signed-in person's own otherwise
  'POST /auth/password-reset': everyone(503),
  'GET /auth/password-reset/:id': everyone(404),
  'POST /auth/password-reset/:id/complete': everyone(404),
  'POST /me/phone/verification': signedIn(503),
  'GET /me/phone/verification/:id': signedIn(404),
  // Answered only by a person whose phone is verified: 409 `phone_unverified`
  'POST /me/invitations/:id/accept': signedIn(409),
  'POST /me/invitations/:id/decline': signedIn(409),
  // The patient's phone at reception: a code nobody has
  'POST /patients/phone-claims/find': phoneVerifiers(404),
  'POST /patients/phone-claims/:id/confirm': phoneVerifiers(404),
};

const version = () => ({ body: { expectVersion: 7 } });
const ofBranch =
  (path: string): Sample =>
  async (ctx) => ({ url: `${path}?branchId=${await ctx.branchId()}` });
const ofNobody =
  (before: string, after: string, body?: () => object): Sample =>
  () => ({ url: `${before}/${randomUUID()}/${after}`, ...(body ? { body: body() } : {}) });
const command = () => ({ commandId: randomUUID() });

export const MESSAGING_SAMPLES: Readonly<Record<string, Sample>> = {
  'GET /messaging/tasks': ofBranch('/messaging/tasks'),
  'GET /messaging/tasks/count': ofBranch('/messaging/tasks/count'),
  'PUT /messaging/tasks/:id/taken': ofNobody('/messaging/tasks', 'taken', () => ({
    expectVersion: 1,
  })),
  'DELETE /messaging/tasks/:id/taken': ofNobody('/messaging/tasks', 'taken'),
  'POST /messaging/tasks/:id/done': ofNobody('/messaging/tasks', 'done', () => ({
    ...command(),
    way: 'call',
  })),
  'POST /messaging/tasks/:id/dismiss': ofNobody('/messaging/tasks', 'dismiss', command),
  'POST /messaging/tasks/:id/reopen': ofNobody('/messaging/tasks', 'reopen', command),
  'GET /messaging/follow-ups': ofBranch('/messaging/follow-ups'),
  // A visit nobody has: skipped, nothing sent.
  'POST /messaging/follow-ups/remind': () => ({
    body: { ...command(), visitIds: [randomUUID()] },
  }),
  'GET /messaging/replies': ofBranch('/messaging/replies'),
  'POST /messaging/replies/:id/keep': ofNobody('/messaging/replies', 'keep', command),
  'POST /messaging/replies/:id/seen': ofNobody('/messaging/replies', 'seen', command),
  'POST /appointments/:id/messages': ofNobody('/appointments', 'messages', () => ({
    ...command(),
    event: 'reminder',
  })),
  'GET /patients/:id/messages': ofNobody('/patients', 'messages'),
  'GET /appointments/:id/messages': ofNobody('/appointments', 'messages'),
  'GET /messaging/messages/:id/text': ofNobody('/messaging/messages', 'text'),
  'POST /me/notices/read': () => ({ body: { ids: [randomUUID()] } }),
  'POST /messaging/whatsapp/link': () => ({
    body: { commandId: randomUUID(), riskVersion: 1, replace: false },
  }),
  'DELETE /messaging/whatsapp/link': version,
  'DELETE /messaging/whatsapp': version,
  'POST /messaging/whatsapp/resume': () => ({
    body: { commandId: randomUUID(), expectVersion: 7 },
  }),
  'POST /messaging/whatsapp/test': () => ({ body: { commandId: randomUUID() } }),
  'GET /messaging/whatsapp/test/:id': () => ({ url: `/messaging/whatsapp/test/${randomUUID()}` }),
  // A version nobody has: 409, nothing changed.
  'PUT /messaging/events/:event': () => ({
    url: '/messaging/events/booked',
    body: { on: false, expectVersion: 7, commandId: randomUUID() },
  }),
  'GET /messaging/events/:event/wordings': () => ({ url: '/messaging/events/booked/wordings' }),
  'PUT /messaging/events/:event/wordings': () => ({
    url: '/messaging/events/delay_cleared/wordings',
    body: {
      commandId: randomUUID(),
      expectVersion: 7,
      items: [...ORIGINAL_WORDINGS.delay_cleared],
    },
  }),
  'POST /messaging/events/:event/wordings/restore': () => ({
    url: '/messaging/events/booked/wordings/restore',
    body: { commandId: randomUUID(), expectVersion: 7 },
  }),
  'GET /platform/clinics/:id/messaging': (ctx) => ({
    url: `/platform/clinics/${ctx.clinicId}/messaging`,
  }),
  // A version nobody has: 409, nothing stopped.
  'PUT /platform/clinics/:id/messaging/stop': (ctx) => ({
    url: `/platform/clinics/${ctx.clinicId}/messaging/stop`,
    body: { commandId: randomUUID(), expectVersion: 7, stopped: true, reason: 'سبب تجريبي' },
  }),
  'POST /platform/messaging/link': () => ({ body: { commandId: randomUUID() } }),
  'PUT /platform/messaging/stop-all': () => ({
    body: { commandId: randomUUID(), stopped: false, reason: 'سبب تجريبي' },
  }),
  'POST /webhooks/whatsapp/:container': () => ({ url: '/webhooks/whatsapp/clinics', body: {} }),
  'POST /auth/password-reset': (ctx) => ({ body: { phone: ctx.nextPhone() } }),
  'GET /auth/password-reset/:id': () => ({ url: `/auth/password-reset/${randomUUID()}` }),
  'POST /auth/password-reset/:id/complete': (ctx) => ({
    url: `/auth/password-reset/${randomUUID()}/complete`,
    body: { password: ctx.signIn.password },
  }),
  'GET /me/phone/verification/:id': () => ({ url: `/me/phone/verification/${randomUUID()}` }),
  'POST /me/invitations/:id/accept': async (ctx) => ({
    url: `/me/invitations/${await ctx.invitationId()}/accept`,
  }),
  'POST /me/invitations/:id/decline': async (ctx) => ({
    url: `/me/invitations/${await ctx.invitationId()}/decline`,
  }),
  'POST /patients/phone-claims/find': () => ({ body: { code: 'AAAAAA' } }),
  'POST /patients/phone-claims/:id/confirm': () => ({
    url: `/patients/phone-claims/${randomUUID()}/confirm`,
    body: { commandId: randomUUID(), personPresent: true },
  }),
};
