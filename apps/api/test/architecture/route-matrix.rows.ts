// Rows of the route matrix for the clinic's patient and scheduling routes (A-03, A-04), kept beside
// route-matrix.expected.ts, which spreads them into EXPECTED_MATRIX (one file stays under 400
// lines). The same review surface: a route's row is what reviewers read.
import { BILLING_ROWS } from './route-matrix.billing.ts';
import { CLINICAL_ROWS } from './route-matrix.clinical.ts';
import { COMMISSION_ROWS } from './route-matrix.commissions.ts';
import type { Matrix, MatrixRow } from './route-matrix.expected.ts';
import { EXPORT_ROWS } from './route-matrix.exports.ts';
import { FILE_ROWS } from './route-matrix.files.ts';
import { MESSAGING_ROWS } from './route-matrix.messaging.ts';
import { MONEY_REPORT_ROWS } from './route-matrix.money-reports.ts';
import { ONLINE_ROWS } from './route-matrix.online.ts';
import { PLAN_ROWS } from './route-matrix.plans.ts';
import { PRESCRIPTION_ROWS } from './route-matrix.prescriptions.ts';
import { PUBLIC_ROWS } from './route-matrix.public.ts';
import { RELEASE_ROWS } from './route-matrix.releases.ts';
import { REPORT_ROWS } from './route-matrix.reports.ts';
import { VOICE_ROWS } from './route-matrix.voice.ts';

/** An owner key (`patients.archive`, `patients.fields.manage`, `scheduling.setup.manage`, …). */
const ownerOnly: MatrixRow = {
  anonymous: 401,
  owner: 200,
  doctor: 403,
  receptionist: 403,
  assistant: 403,
  accountant: 403,
  platform_admin: 403,
};

/** `patients.view`: every clinic role, never a super admin. */
const clinicMember: MatrixRow = {
  ...ownerOnly,
  doctor: 200,
  receptionist: 200,
  assistant: 200,
  accountant: 200,
};

/** `patients.manage`, `appointments.manage`: every clinic role but the accountant. */
const patientManagers: MatrixRow = { ...clinicMember, accountant: 403 };

/** `schedules.manage` in the handler: the owner and the receptionist. */
const scheduleManagers: MatrixRow = { ...ownerOnly, receptionist: 200 };

/** A doctor's week: as `scheduleManagers`; a doctor caller reaches another doctor's: 404. */
const scheduleWeek: MatrixRow = { ...scheduleManagers, doctor: 404 };

/** A reception write on an appointment: past the permission, 403 `device_required` (OD-180). */
const deskWrite: MatrixRow = {
  ...patientManagers,
  owner: 403,
  receptionist: 403,
  assistant: 403,
  doctor: 404,
};
export const CLINIC_ROWS: Matrix = {
  // A-13-02: the home page (clinic.capabilities.view, every clinic role); what is in it, by role and
  // key, is test/home/
  'GET /home': clinicMember,
  // A-06: billing (route-matrix.billing.ts)
  ...BILLING_ROWS,
  // A-07: visits and the clinical record (route-matrix.clinical.ts)
  ...CLINICAL_ROWS,
  ...PRESCRIPTION_ROWS,
  ...REPORT_ROWS,
  // A-11b-03: what the clinic releases to the patient (route-matrix.releases.ts)
  ...PLAN_ROWS,
  ...RELEASE_ROWS,
  // A-12-02: financial and activity reports (route-matrix.money-reports.ts)
  ...MONEY_REPORT_ROWS,
  // A-12-03: doctors' statements and report files (route-matrix.commissions.ts)
  ...COMMISSION_ROWS,
  // A-12-04: the clinic's full export (route-matrix.exports.ts)
  ...EXPORT_ROWS,
  // A-07-08: files and their upload (route-matrix.files.ts)
  ...FILE_ROWS,
  // A-09-02: WhatsApp, phone verification and claims (route-matrix.messaging.ts)
  ...MESSAGING_ROWS,
  ...VOICE_ROWS,
  // A-11a-02: verification, the public page, the online rules and the public site
  ...PUBLIC_ROWS,
  // A-11a-04: booking online and the patient's account (route-matrix.online.ts)
  ...ONLINE_ROWS,
  // A-03-02: charts. patients.view (every clinic role), patients.manage (not the accountant),
  // patients.archive (owner only)
  'GET /patients/count': clinicMember,
  // A-03-03: search, a read by POST (patients.view; includeArchived also needs patients.archive)
  'POST /patients/search': clinicMember,
  'POST /patients': patientManagers,
  'GET /patients/:id': clinicMember,
  'PATCH /patients/:id': patientManagers,
  'POST /patients/:id/archive': ownerOnly,
  'POST /patients/:id/restore': ownerOnly,
  // A-03-04: the duplicate check and the family preview (reads by POST) and the doctors to pick,
  // all for those who register (patients.manage)
  'POST /patients/duplicates': patientManagers,
  'POST /patients/family': patientManagers,
  'GET /patients/doctors': patientManagers,
  // A-03-05: custom fields. The member's view for every clinic role (patients.view); the
  // definitions and their changes for the owner (patients.fields.manage)
  'GET /patients/fields': clinicMember,
  'GET /patients/fields/definitions': ownerOnly,
  'POST /patients/fields': ownerOnly,
  'PATCH /patients/fields/:key': ownerOnly,
  'PUT /patients/fields/order': ownerOnly,
  'POST /patients/fields/:key/archive': ownerOnly,
  'POST /patients/fields/:key/restore': ownerOnly,
  // A-03-07: recent charts (patients.view); read log, "my patients only" impact (owner)
  'GET /patients/recent': clinicMember,
  'GET /patients/:id/reads': ownerOnly,
  // A-03-08: the merge preview and the merge (patients.merge)
  'GET /patients/:id/merge-preview': ownerOnly,
  'POST /patients/:id/merge': ownerOnly,
  'GET /patients/my-patients/impact': ownerOnly,
  // A-04-02: rooms and appointment types. The lists for booking roles (appointments.manage; the
  // archived ones and other branches need scheduling.setup.manage in the handler); every write
  // for the owner (scheduling.setup.manage)
  'GET /scheduling/rooms': patientManagers,
  'POST /scheduling/rooms': ownerOnly,
  'PUT /scheduling/rooms/order': ownerOnly,
  'PATCH /scheduling/rooms/:id': ownerOnly,
  'POST /scheduling/rooms/:id/archive': ownerOnly,
  'POST /scheduling/rooms/:id/restore': ownerOnly,
  'GET /scheduling/appointment-types': patientManagers,
  'POST /scheduling/appointment-types': ownerOnly,
  'POST /scheduling/appointment-types/starter': ownerOnly,
  'PATCH /scheduling/appointment-types/:id': ownerOnly,
  'POST /scheduling/appointment-types/:id/archive': ownerOnly,
  'POST /scheduling/appointment-types/:id/restore': ownerOnly,
  // A-04-03: working hours. The routes carry appointments.manage; the handler lets
  // schedules.manage (owner, receptionist) reach every doctor and schedules.manage_own (doctor)
  // only their own week (another doctor's: 404); the assistant holds neither (403). The branch's
  // list is for schedules.manage; the booking's doctor list for every booking role.
  'GET /scheduling/schedules': scheduleManagers,
  'GET /scheduling/schedules/:id': scheduleWeek,
  'PUT /scheduling/schedules/:id': scheduleWeek,
  'DELETE /scheduling/schedules/:id/pending': scheduleWeek,
  'GET /scheduling/doctors': patientManagers,
  // A-04-03 part 2: exceptions and the resolved shifts, the same reach (a doctor lists their own
  // leave and extra shifts with the branch's closures)
  'GET /scheduling/exceptions': { ...scheduleManagers, doctor: 200 },
  'POST /scheduling/exceptions': scheduleWeek,
  'PATCH /scheduling/exceptions/:id': scheduleWeek,
  'DELETE /scheduling/exceptions/:id': scheduleWeek,
  'GET /scheduling/shifts': scheduleWeek,
  // A-04-04: free time and booking (appointments.manage); a doctor caller reaches another
  // doctor's calendar: 404 (OD-155)
  'GET /scheduling/free-time': { ...patientManagers, doctor: 404 },
  'POST /appointments': { ...patientManagers, doctor: 404 },
  // A-04-05: an appointment's detail (appointments.view: every clinic role; a doctor caller reads
  // another doctor's: 404) and its changes (appointments.manage in the appointment's branch)
  'GET /appointments/:id': { ...clinicMember, doctor: 404 },
  // A-04-05 part 2: «مواعيد تحتاج نقلاً» (appointments.manage; a doctor their own list), the
  // previews with the reach of the save they precede, the branch zone's (branches.manage)
  'GET /scheduling/needs-moving': patientManagers,
  'GET /scheduling/needs-moving/count': patientManagers,
  'POST /scheduling/schedules/:id/preview': scheduleWeek,
  'POST /scheduling/exceptions/preview': scheduleWeek,
  // A-04-08 review B2: an edit's preview, the edit's reach.
  'POST /scheduling/exceptions/:id/preview': scheduleWeek,
  'POST /scheduling/appointment-types/:id/preview': ownerOnly,
  'GET /scheduling/rooms/:id/archive-preview': ownerOnly,
  'POST /branches/:id/time-zone-preview': ownerOnly,
  // A-04-05 part 3: the calendar and the chart's appointments (appointments.view: every clinic
  // role; a doctor reads their own column, another doctor's week: 404)
  'GET /scheduling/calendar/day': clinicMember,
  'GET /scheduling/calendar/week': { ...clinicMember, doctor: 404 },
  'GET /scheduling/calendar/month': clinicMember,
  'GET /patients/:id/appointments': clinicMember,
  'GET /patients/:id/appointments/history': clinicMember,
  'POST /appointments/:id/confirm': { ...patientManagers, doctor: 404 },
  'POST /appointments/:id/cancel': { ...patientManagers, doctor: 404 },
  'POST /appointments/:id/reschedule': { ...patientManagers, doctor: 404 },
  // A-05-13 (OD-180): a reception write needs a registered device bound to the session; the
  // matrix's callers have none, so the owner, receptionist and assistant get 403
  // `device_required` once access passed (a doctor caller still reaches another doctor's: 404).
  // The paths past the device are proven in test/queue/* (the world binds one) and the refusals
  // in test/queue/device-required.test.ts.
  // A-05-02: today's queues and the search (queue.view: every clinic role, a doctor their own
  // card), the doctor's list (the matrix's doctor has no occurrence today: 404 for every clinic
  // role; its access is proven in test/queue/today.test.ts), arrival and the no-show (queue.manage:
  // not the accountant; a doctor caller reaches another doctor's: 404; the matrix's appointment is
  // not of today: 409 `not_today` once access passed) and the device registry (queue.manage).
  'GET /queue/today': clinicMember,
  'POST /queue/search': clinicMember,
  'GET /queue/:queueId/list': {
    ...clinicMember,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    assistant: 404,
    accountant: 404,
  },
  'POST /appointments/:id/arrive': deskWrite,
  'POST /appointments/:id/no-show': deskWrite,
  // A-11b-04: the matrix's patient recorded no arrival (409 `not_self_recorded` once access passed)
  'POST /appointments/:id/undo-arrival': deskWrite,
  // A-05-03: «طارئ» and a move (queue.manage, as arrival: the matrix's appointment is booked, not
  // waiting: 409 `invalid_transition` once access passed); the queue settings (queue.setup.manage:
  // the owner; a doctor's save names no doctor of the branch: 404; the branch's saves once: 200).
  'POST /queue/entries/:appointmentId/emergency': deskWrite,
  'POST /queue/entries/:appointmentId/move': deskWrite,
  // A-05-07: reprint a ticket (queue.manage, as arrival: the matrix's appointment is booked, not
  // waiting: 409 `not_waiting` once access passed; a doctor caller reaches another doctor's: 404).
  'GET /queue/entries/:appointmentId/ticket': {
    ...patientManagers,
    owner: 409,
    receptionist: 409,
    assistant: 409,
    doctor: 404,
  },
  // A-05-08: offline reception's pull (queue.offline: the owner, receptionist and assistant); a
  // cursor the server never gave answers 410 once access passed.
  'GET /offline/snapshot': { ...ownerOnly, receptionist: 200, assistant: 200 },
  'GET /offline/changes': { ...ownerOnly, owner: 410, receptionist: 410, assistant: 410 },
  // A-05-09: the upload (queue.offline); the matrix sends 201 commands: 413 `batch_too_large`
  // once access passed (the applied paths: test/offline/offline-commands.test.ts).
  'POST /offline/commands': { ...ownerOnly, owner: 413, receptionist: 413, assistant: 413 },
  // Walk-ins (queue.manage): the options of the booking branch; a walk-in for the booking doctor,
  // who has no shift now (409 `no_shift_now`); a doctor caller reaches only their own (404).
  'GET /queue/walk-in-options': patientManagers,
  'POST /queue/walk-ins': deskWrite,
  // A-05-04: the calls (queue.call) and the delay and room (queue.manage): not the accountant. The
  // matrix's queue id names no occurrence (404 once access passed; the 200 paths are proven in
  // test/queue/calls.test.ts and delay-room.test.ts); the entry routes act on the booked
  // appointment (409 `invalid_transition`; a doctor caller reaches another doctor's: 404); «دوري»
  // answers every caller with `queue.call` (no card without a shift).
  'POST /queue/:queueId/next': {
    ...patientManagers,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    assistant: 404,
  },
  'POST /queue/:queueId/recall': {
    ...patientManagers,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    assistant: 404,
  },
  'POST /queue/calls/:callId/undo': {
    ...patientManagers,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    assistant: 404,
  },
  'PUT /queue/:queueId/delay': {
    ...patientManagers,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    assistant: 404,
  },
  'DELETE /queue/:queueId/delay': {
    ...patientManagers,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    assistant: 404,
  },
  'POST /queue/:queueId/delay/audience': {
    ...patientManagers,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    assistant: 404,
  },
  'PUT /queue/:queueId/room': {
    ...patientManagers,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    assistant: 404,
  },
  'POST /queue/entries/:appointmentId/call': deskWrite,
  'POST /queue/entries/:appointmentId/back-to-waiting': deskWrite,
  'POST /queue/entries/:appointmentId/reopen': deskWrite,
  'GET /queue/mine': patientManagers,
  'GET /queue/settings': ownerOnly,
  'PATCH /queue/settings/doctors/:memberId': { ...ownerOnly, owner: 404 },
  'PATCH /queue/settings/branch/:branchId': ownerOnly,
  // The device belongs to a member: the matrix's callers hold their roles without a membership
  // row of the clinic, so every caller past the permission gets 403 `forbidden`; the 201 path and
  // `label_taken` are proven in test/queue/devices.test.ts.
  'POST /devices': {
    ...patientManagers,
    owner: 403,
    doctor: 403,
    receptionist: 403,
    assistant: 403,
  },
  // A-05-05: the realtime token (queue.view, every clinic role). The matrix's app runs without
  // Centrifugo, so every caller past the permission gets 503 `realtime_unavailable`; the 200 path
  // and its claims are proven in test/realtime/token.test.ts.
  'GET /realtime/token': {
    ...clinicMember,
    owner: 503,
    doctor: 503,
    receptionist: 503,
    assistant: 503,
    accountant: 503,
  },
  // A-05-06: screens. `queue.setup.manage` (the owner) lists, adds, changes, pairs and revokes;
  // the samples name a doctor, room or screen the clinic does not hold, so the owner gets 404
  // past the gate (the 2xx paths are in test/queue/screens.test.ts). The test is `queue.manage`.
  'GET /queue/screens': ownerOnly,
  'POST /queue/screens': { ...ownerOnly, owner: 404 },
  'PATCH /queue/screens/:id': { ...ownerOnly, owner: 404 },
  'POST /queue/screens/:id/pair': { ...ownerOnly, owner: 404 },
  'POST /queue/screens/:id/revoke': { ...ownerOnly, owner: 404 },
  'POST /queue/screens/:id/test': {
    ...patientManagers,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    assistant: 404,
  },
  // The TV's routes are public: a code for anyone; a poll token it never gave 404; the screen
  // read and its channel token need the device token (none in the matrix: 401).
  'POST /screen-devices/pairing-codes': {
    anonymous: 200,
    owner: 200,
    doctor: 200,
    receptionist: 200,
    assistant: 200,
    accountant: 200,
    platform_admin: 200,
  },
  'POST /screen-devices/pairing-codes/poll': {
    anonymous: 404,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    assistant: 404,
    accountant: 404,
    platform_admin: 404,
  },
  'GET /screen/state': {
    anonymous: 401,
    owner: 401,
    doctor: 401,
    receptionist: 401,
    assistant: 401,
    accountant: 401,
    platform_admin: 401,
  },
  // A-05-07: the QR page's read is public; a token no ticket has answers 404 to everyone.
  'GET /public/queue/:token': {
    anonymous: 404,
    owner: 404,
    doctor: 404,
    receptionist: 404,
    assistant: 404,
    accountant: 404,
    platform_admin: 404,
  },
  'GET /screen/realtime-token': {
    anonymous: 401,
    owner: 401,
    doctor: 401,
    receptionist: 401,
    assistant: 401,
    accountant: 401,
    platform_admin: 401,
  },
};
