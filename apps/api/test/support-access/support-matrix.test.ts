// A-02-05 criterion 12, enforced twice: every route of the API called from a real support tab (the
// production AuthPort and cookie). Expected statuses come from the reviewed route matrix: a GET
// answers what an owner gets, except @PlatformAdmin routes and the owner reads the spec keeps from
// support (subscription card, support log: 403, `NOT_IN_SUPPORT`); every other method answers 403
// `support_read_only` before the handler, `@SignedIn` account writes included, except
// `POST /auth/support/end`; public routes act as nobody and are left out. Then a write forced past
// the guard (a GET that writes) fails on the READ ONLY transaction.
import { Controller, Get, Inject } from '@nestjs/common';
import { appointment, branch, patient, schedule } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CurrentScope,
  type RequestScope,
  RequirePermission,
  TenantDb,
} from '../../src/access/index.ts';
import { Contract } from '../../src/platform/contract/index.ts';
import { CREDENTIAL_ROUTES, EXPECTED_MATRIX } from '../architecture/route-matrix.expected.ts';
import { isPatientRoute } from '../architecture/route-matrix.online.ts';
import { errorCode } from '../platform/support.ts';
import { testContract } from '../support.ts';
import {
  grantRow,
  nextPhone,
  request,
  supportAuditRows,
  supportTab,
  supportWorld,
  type World,
} from './support.ts';

/** A route that writes although it is a GET: only the database stops it in a support session. */
@Controller('__support_probe')
class ForcedWriteController {
  constructor(@Inject(TenantDb) private readonly tenantDb: TenantDb) {}

  @RequirePermission('clinic.settings.manage')
  @Contract(testContract('GET', '/__support_probe/write'))
  @Get('write')
  async write(@CurrentScope() scope: RequestScope): Promise<{ ok: true }> {
    await this.tenantDb.run(scope, (tx) =>
      tx.insert(branch).values({ tenantId: scope.tenantId, name: 'فرع مكتوب' }),
    );
    return { ok: true };
  }
}

const ALLOWED_WRITE = 'POST /auth/support/end';
/**
 * Owner reads a support session may not make: subscription card, support log (A-02 Permissions);
 * a ticket's reprint (A-05-07: it prints the QR link and writes its audit row).
 */
const NOT_IN_SUPPORT = new Set([
  'GET /clinic/subscription',
  'GET /clinic/support-grants',
  'GET /queue/entries/:appointmentId/ticket',
  // A-05-08: offline reception's pull (`queue.offline` has no support session; it writes an audit
  // row and downloads charts with their phones)
  'GET /offline/snapshot',
  'GET /offline/changes',
  // A-07-16: a support session writes nothing, so it keeps nothing on the device
  'GET /me/device-key',
  // A-09-02: the QR links a phone; a trial and the opt-in card show the clinic's number
  'GET /messaging/whatsapp/qr',
  'GET /messaging/whatsapp/test/:id',
  'GET /messaging/opt-in',
  // A-12-03: a report's file leaves the clinic
  'GET /reports/files',
  // A-12-04: the clinic's whole record leaves with its owner alone
  'GET /clinic/exports',
  'GET /clinic/exports/notices',
  'GET /clinic/exports/content/:token',
  'GET /clinic/exports/:id',
]);
/**
 * Clinical reads a support session makes though the owner role lacks the key (OD-245, spec A-07
 * criterion 28): the sample names no visit and no chart, so 404 shows the access
 * (test/clinical/history-access.test.ts reads a chart in a support session).
 */
const CLINICAL_READS = new Set([
  'GET /clinical/visits/by-appointment/:appointmentId',
  'GET /clinical/visits/:id',
  // A-07-05: the chart's clinical reads, a visit in its row, a history item's revisions
  'GET /clinical/patients/:id/alerts',
  'GET /clinical/patients/:id/summary',
  'GET /clinical/patients/:id/timeline',
  'GET /clinical/patients/:id/history',
  'GET /clinical/visits/:id/brief',
  'GET /clinical/history/:id/revisions',
  // A-07-09: the gallery and its small pictures; opening a file is a POST, refused as a write
  'GET /clinical/patients/:id/attachments',
  'GET /clinical/attachments/:id/thumbnail',
  // A-08-03: a draft, and an issued document as printed
  'GET /clinical/prescriptions/:id',
  'GET /clinical/documents/:id',
  // A-11b-03: what the patient sees of a visit
  'GET /clinical/visits/:id/release',
  // B-01-02: the dental chart (teeth-access.test.ts reads one in a support session)
  'GET /clinical/patients/:id/teeth',
  // B-02-02: the dental plans (dental-plans/access.test.ts reads them in a support session)
  'GET /clinical/patients/:id/plans',
  // B-02-09: the consents of a chart, and one of them (dental-plans/consents.test.ts)
  'GET /clinical/patients/:id/consents',
  'GET /clinical/consents/:id',
]);
/** A-08-02: a signature is its doctor's alone, so the row says 404 to a support session too. */
const NEVER_THEIRS = 'GET /me/print-profile/images/:kind';
const READS = new Set(['GET', 'HEAD']);
/** Reads whose input is personal data, so it travels in a POST body (A-03-03, A-03-04). */
const READS_IN_BODY = new Map<string, Record<string, unknown>>([
  ['POST /patients/search', { term: 'مريض' }],
  // A-08-02: the drug search and the clinic's own drugs
  ['POST /clinical/drugs/search', { query: 'دواء' }],
  ['POST /clinical/clinic-drugs/search', { query: null, state: 'active', cursor: null }],
  ['POST /patients/duplicates', { givenName: 'مريض', contactPhone: '+963930000001' }],
  ['POST /patients/family', { phone: '+963930000001' }],
]);
const ANY_ID = '00000000-0000-4000-8000-0000000000ff';

let world: World;
let tab: string;
let grantId: string;
/** Real ids for owner GETs with a path parameter, so they show access, not 404. */
const samples = new Map<string, string>();

beforeAll(async () => {
  world = await supportWorld({ controllers: [ForcedWriteController] });
  ({ tab, grantId } = await supportTab(world));
  const members = await request(world, 'GET', '/team/members', world.owner);
  const memberId = members.json<{ members: { id: string }[] }>().members[0]?.id ?? ANY_ID;
  const branches = await request(world, 'GET', '/branches', world.owner);
  const branchId = branches.json<{ active: { id: string }[] }>().active[0]?.id ?? ANY_ID;
  samples.set('GET /team/members/:id', `/team/members/${memberId}`);
  samples.set(
    'GET /clinical/visits/by-appointment/:appointmentId',
    `/clinical/visits/by-appointment/${ANY_ID}`,
  );
  // A-12-02: a report and the rows of a figure, as the owner reads them.
  samples.set('GET /reports/:key', '/reports/revenue');
  samples.set('GET /reports/:key/rows', '/reports/revenue/rows?rowsKey=issued');
  // A-12-03: a statement of nobody's (404, as for the owner), and a doctor's own (403, likewise)
  samples.set(
    'GET /commissions/statements/:memberId/:month',
    `/commissions/statements/${ANY_ID}/2026-01`,
  );
  samples.set('GET /commissions/mine/:month', '/commissions/mine/2026-01');
  // A-07-08: no upload and no link of anyone's; the app has no file storage (503).
  samples.set('GET /files/uploads/:uploadId', `/files/uploads/${ANY_ID}`);
  samples.set('GET /files/content/:token', '/files/content/not-a-link');
  samples.set(NEVER_THEIRS, '/me/print-profile/images/signature');
  samples.set('GET /branches/:id/archive-preview', `/branches/${branchId}/archive-preview`);
  // A-04-02: a branch's rooms (the branch is required).
  samples.set('GET /scheduling/rooms', `/scheduling/rooms?branchId=${branchId}`);
  // A-04-05: «مواعيد تحتاج نقلاً» of the branch, and a room's archive preview (a room the owner adds).
  samples.set('GET /scheduling/needs-moving', `/scheduling/needs-moving?branchId=${branchId}`);
  samples.set(
    'GET /scheduling/needs-moving/count',
    `/scheduling/needs-moving/count?branchId=${branchId}`,
  );
  const room = await request(world, 'POST', '/scheduling/rooms', world.owner, {
    branchId,
    name: 'غرفة الدعم',
    kind: 'room',
  });
  samples.set(
    'GET /scheduling/rooms/:id/archive-preview',
    `/scheduling/rooms/${room.json<{ id?: string }>().id ?? ANY_ID}/archive-preview`,
  );
  // A-04-03: the branch's doctors and a doctor's week (a doctor the owner invites).
  const doctor = await request(world, 'POST', '/team/members', world.owner, {
    name: 'طبيب الدعم',
    phone: nextPhone(),
    roles: [{ role: 'doctor', branchId: null }],
  });
  const doctorId = doctor.json<{ member?: { id: string } }>().member?.id ?? ANY_ID;
  samples.set('GET /scheduling/schedules', `/scheduling/schedules?branchId=${branchId}`);
  samples.set(
    'GET /scheduling/schedules/:id',
    `/scheduling/schedules/${doctorId}?branchId=${branchId}`,
  );
  // A-11a-04: the branch's online requests, and a chart no booking made (404, as for the owner)
  samples.set('GET /booking/requests', `/booking/requests?branchId=${branchId}`);
  samples.set('GET /booking/requests/count', `/booking/requests/count?branchId=${branchId}`);
  samples.set(
    'GET /booking/online-patients/:patientId/similar',
    `/booking/online-patients/${ANY_ID}/similar`,
  );
  samples.set('GET /scheduling/doctors', `/scheduling/doctors?branchId=${branchId}`);
  samples.set('GET /scheduling/exceptions', `/scheduling/exceptions?branchId=${branchId}`);
  samples.set(
    'GET /scheduling/shifts',
    `/scheduling/shifts?branchId=${branchId}&doctorId=${doctorId}&from=2099-01-03&to=2099-01-09`,
  );
  // A-04-04: the doctor's free time for a type the owner adds (a read).
  const type = await request(world, 'POST', '/scheduling/appointment-types', world.owner, {
    name: 'استشارة الدعم',
    durationMinutes: 20,
    bufferMinutes: 0,
    colour: 'teal',
    doctorIds: null,
    roomIds: [],
  });
  const typeId = type.json<{ id?: string }>().id ?? ANY_ID;
  samples.set(
    'GET /scheduling/free-time',
    `/scheduling/free-time?branchId=${branchId}&doctorId=${doctorId}&typeId=${typeId}&from=2099-01-05&to=2099-01-06`,
  );
  // A-03-02: a chart of the clinic, registered by the owner.
  const chart = await request(world, 'POST', '/patients', world.owner, {
    id: '00000000-0000-4000-8000-0000000000c1',
    givenName: 'مريض',
    contactPhone: nextPhone(),
    sex: 'male',
    age: { value: 40, unit: 'years' },
  });
  const chartId = chart.json<{ id?: string }>().id ?? ANY_ID;
  samples.set('GET /patients/:id', `/patients/${chartId}`); // A-03-07: the chart's read log, as the owner reads it.
  samples.set('GET /patients/:id/reads', `/patients/${chartId}/reads`);
  // A-11b-04: the accounts linked to it, as every member reads them.
  samples.set('GET /patients/:id/app-links', `/patients/${chartId}/app-links`);
  // A-04-05: an appointment's detail (a read); written as the superuser (the invited doctor has
  // no week to book on).
  const db = superuserDb(workerDatabaseName());
  const [owned] = await db.select({ tenantId: patient.tenantId }).from(patient);
  const appointmentId = '00000000-0000-4000-8000-0000000000a1';
  await db.insert(appointment).values({
    tenantId: owned?.tenantId ?? ANY_ID,
    id: appointmentId,
    patientId: chartId,
    memberId: doctorId,
    branchId,
    typeId,
    startsAt: new Date('2099-01-05T07:00:00.000Z'),
    endsAt: new Date('2099-01-05T07:20:00.000Z'),
    bufferUntil: new Date('2099-01-05T07:20:00.000Z'),
    source: 'phone',
    createHash: 's'.repeat(64),
    createdBy: ANY_ID,
    updatedBy: ANY_ID,
  });
  samples.set('GET /appointments/:id', `/appointments/${appointmentId}`);
  // A-11a-02: the online rules of the branch, and of the doctor's schedule there (the owner's reads).
  const [week] = await db
    .insert(schedule)
    .values({
      tenantId: owned?.tenantId ?? ANY_ID,
      memberId: doctorId,
      branchId,
      createdBy: ANY_ID,
      updatedBy: ANY_ID,
    })
    .returning({ id: schedule.id });
  samples.set('GET /booking/online-rules', `/booking/online-rules?branchId=${branchId}`);
  samples.set(
    'GET /booking/online-rules/:scheduleId/online-count',
    `/booking/online-rules/${week?.id ?? ANY_ID}/online-count`,
  );
  // A-05-02: today's queues of the branch and its search (reads; the automatic no-show is not run
  // in a support session); a list of no occurrence today answers 404, as for the owner.
  samples.set('GET /queue/today', `/queue/today?branchId=${branchId}`);
  samples.set('GET /queue/:queueId/list', `/queue/${ANY_ID}/list`);
  // A-05-03: the branch's queue settings (the owner's read)
  samples.set('GET /queue/settings', `/queue/settings?branchId=${branchId}`);
  samples.set('GET /queue/voice/clips', `/queue/voice/clips?branchId=${branchId}`);
  // A-10-03: the branch's voice document and its calls of today
  samples.set('GET /queue/voice', `/queue/voice?branchId=${branchId}`);
  samples.set('GET /queue/calls', `/queue/calls?branchId=${branchId}`);
  // A-05-06: a support session reads «الشاشات» (contract: "support: read")
  samples.set('GET /queue/screens', `/queue/screens?branchId=${branchId}`);
  // A-06-02: the branch's billing context (the owner's read)
  samples.set('GET /billing/context', `/billing/context?branchId=${branchId}`);
  // A-06-03: the rates in force and the history (contract: "support: read")
  samples.set('GET /billing/rates/now', `/billing/rates/now?branchId=${branchId}`);
  samples.set('GET /billing/rates', '/billing/rates?currency=SYP&scope=clinic');
  // A-06-04a: the price list, a service and a branch's services (contract: "support: read")
  READS_IN_BODY.set('POST /billing/services/search', { text: 'كشف' });
  samples.set('GET /billing/services', `/billing/services?branchId=${branchId}`);
  const priced = await request(world, 'POST', '/billing/services', world.owner, {
    name: 'كشف الدعم',
    currency: 'SYP',
    price: '150000',
  });
  const serviceId = priced.json<{ id?: string }>().id ?? ANY_ID;
  samples.set('GET /billing/services/:id', `/billing/services/${serviceId}`);
  // A-06-04b: the doctor's frequent services and today's unpaid invoices (reads).
  samples.set(
    'GET /billing/services/frequent',
    `/billing/services/frequent?doctorMemberId=${doctorId}&branchId=${branchId}`,
  );
  samples.set('GET /billing/invoices', `/billing/invoices?branchId=${branchId}&state=unpaid_today`);
  // A-06-05: the own cash session, the branch day (a past date) and a Z report of no session.
  samples.set('GET /billing/sessions/mine', `/billing/sessions/mine?branchId=${branchId}`);
  samples.set('GET /billing/sessions', `/billing/sessions?branchId=${branchId}&date=2026-01-05`);
  samples.set(
    'GET /billing/sessions/:id/z-report',
    `/billing/sessions/${ANY_ID}/z-report?width=80`,
  );
  // A-06-06: a receipt's print data (no receipt: 404, as for the owner).
  samples.set('GET /billing/receipts/:id/print', `/billing/receipts/${ANY_ID}/print?width=80`);
  // A-06-07: a patient's balance card and movements (no such chart: 404, as for the owner).
  samples.set('GET /billing/patients/:patientId/balance', `/billing/patients/${ANY_ID}/balance`);
  samples.set(
    'GET /billing/patients/:patientId/movements',
    `/billing/patients/${ANY_ID}/movements`,
  );
  // A-09-04: reception's list, follow-ups and replies of a branch: states, no name.
  for (const list of ['tasks', 'tasks/count', 'follow-ups', 'replies']) {
    samples.set(`GET /messaging/${list}`, `/messaging/${list}?branchId=${branchId}`);
  }
  samples.set('GET /queue/walk-in-options', `/queue/walk-in-options?branchId=${branchId}`);
  READS_IN_BODY.set('POST /queue/search', { branchId, text: '1234' });
  // A-04-05 part 3: the calendar and the chart's appointments (reads).
  samples.set(
    'GET /scheduling/calendar/day',
    `/scheduling/calendar/day?branchId=${branchId}&date=2099-01-05`,
  );
  samples.set(
    'GET /scheduling/calendar/week',
    `/scheduling/calendar/week?branchId=${branchId}&doctorId=${doctorId}&from=2099-01-03`,
  );
  samples.set(
    'GET /scheduling/calendar/month',
    `/scheduling/calendar/month?branchId=${branchId}&month=2099-01`,
  );
  samples.set('GET /patients/:id/appointments', `/patients/${chartId}/appointments`);
  samples.set(
    'GET /patients/:id/appointments/history',
    `/patients/${chartId}/appointments/history?page=1`,
  );
  // A-03-08: the merge preview of two of the clinic's charts (a read; its rows via recordRead).
  const second = await request(world, 'POST', '/patients', world.owner, {
    id: '00000000-0000-4000-8000-0000000000c2',
    givenName: 'مريضة',
    contactPhone: nextPhone(),
    sex: 'female',
    age: { value: 30, unit: 'years' },
  });
  const secondId = second.json<{ id?: string }>().id ?? ANY_ID;
  samples.set(
    'GET /patients/:id/merge-preview',
    `/patients/${chartId}/merge-preview?other=${secondId}`,
  );
});

afterAll(async () => {
  await world.app.app.close();
});

/** What the route answers a support session, from the reviewed matrix; null: left out. */
function expected(route: string): { status: number; code?: string } | null {
  const row = EXPECTED_MATRIX[route];
  if (!row) throw new Error(`no matrix row for ${route}`);
  // Public: acts as nobody (A-05-06: the TV's routes take their own credential, not a session).
  if (row.anonymous !== 401 || CREDENTIAL_ROUTES.has(route)) return null;
  const [method = ''] = route.split(' ');
  if (route === ALLOWED_WRITE) return null; // ends the grant: its own test
  // A-11a-04: a patient's own route reads the patient's cookie alone; a support session is nobody.
  if (isPatientRoute(route)) return { status: 401 };
  // A-03-03: reads by POST (@ReadInBody) answer as an owner's GET would.
  if (!READS.has(method) && !READS_IN_BODY.has(route)) {
    return { status: 403, code: 'support_read_only' };
  }
  // The super admin belongs to no clinic: their own chooser has nothing to list (as for any super
  // admin; the route matrix shows 200 with an invitation).
  if (route === 'GET /me/clinics') return { status: 404, code: 'no_clinic' };
  // The spec's Permissions table keeps these owner reads from support (review 2).
  if (NOT_IN_SUPPORT.has(route)) return { status: 403, code: 'forbidden' };
  // A-09-04: a message's text holds a name; the screen contract gives it this code.
  if (route === 'GET /messaging/messages/:id/text') {
    return { status: 403, code: 'support_read_only' };
  }
  // B-02-09: the page of a device that a patient holds; no support session is ever handed over.
  if (route === 'GET /consent-page') return { status: 409, code: 'not_with_patient' };
  if (CLINICAL_READS.has(route)) return { status: 404, code: 'not_found' };
  const platformOnly = row.platform_admin === 200 && row.owner === 403;
  return { status: platformOnly ? 403 : row.owner };
}

const urlOf = (route: string) =>
  samples.get(route) ??
  (route.split(' ')[1] ?? '')
    .replace(/:key/g, 'session.idle_minutes')
    .replace(/:event/g, 'booked')
    .replace(/:id/g, ANY_ID);

describe('every route in a support session (criterion 12)', () => {
  it('answers a GET as an owner, refuses platform routes and every write', async () => {
    const problems: string[] = [];
    let called = 0;
    for (const route of world.app.routes) {
      if (route.includes('/__support_probe')) continue;
      const want = expected(route);
      if (!want) continue;
      const [method = 'GET'] = route.split(' ');
      const body = READS_IN_BODY.get(route);
      const res = await request(world, method as 'GET', urlOf(route), tab, body);
      // A patient's route never asks whose support session it is, so nothing of it is recorded.
      if (!isPatientRoute(route)) called += 1;
      const status = res.statusCode >= 200 && res.statusCode < 300 ? 200 : res.statusCode;
      if (status !== want.status || (want.code && errorCode(res) !== want.code)) {
        problems.push(`${route}: expected ${String(want.status)}, got ${String(res.statusCode)}`);
      }
    }
    expect(problems).toEqual([]);
    expect(called).toBeGreaterThan(40);
    // Every one of them was audited, refused ones too; the grant is still open.
    const audited = (await supportAuditRows()).filter((r) => r.event === 'support.request');
    expect(audited.length).toBeGreaterThanOrEqual(called);
    expect((await grantRow(grantId))?.endedAt).toBeNull();
  });

  it('the matrix covers both kinds: some writes are @SignedIn account routes', () => {
    const signedInWrites = Object.entries(EXPECTED_MATRIX).filter(
      ([route, row]) =>
        !READS.has(route.split(' ')[0] ?? '') && row.anonymous === 401 && row.doctor === 200,
    );
    expect(signedInWrites.map(([r]) => r)).toContain('POST /auth/sign-out');
  });
});

describe('a write forced past the guard (criterion 12, the second wall)', () => {
  it('fails on the READ ONLY transaction in a support session, and works for the owner', async () => {
    const forced = await request(world, 'GET', '/__support_probe/write', tab);
    expect(forced.statusCode).toBe(500);
    const before = await request(world, 'GET', '/branches', world.owner);
    const count = before.json<{ active: unknown[] }>().active.length;
    const owner = await request(world, 'GET', '/__support_probe/write', world.owner);
    expect(owner.statusCode).toBe(200);
    const after = await request(world, 'GET', '/branches', world.owner);
    expect(after.json<{ active: unknown[] }>().active.length).toBe(count + 1);
  });
});
