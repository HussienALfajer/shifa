// A-03 criteria 18, 19, 25, 33, 36 (A-03-07; OD-141): the chart-read audit and its log.
// - Every answer carrying a chart's summary writes exactly one `patient.chart_viewed` row in its
//   transaction (actor, role keys, branch, chart id, `sensitiveIncluded`): `GET /patients/:id`,
//   the registration and its replay, an edit (changing something or nothing), the archive and the
//   restore (security review M2), beside the write's own audit row. A failed read writes none; search, the count, family, duplicates, the recent list and the log
//   write none.
// - In a support session the row is marked support (the grant id; A-02 criterion 14).
// - `GET /patients/:id/reads` (owner, support reads): newest first, page numbers, 50 a page at
//   most, `total`, `supportTotal`, `support=only`; a support opening shows the super admin's name.
// - `GET /patients/recent`: the member's last 8 distinct charts from their own rows, a merged one
//   replaced by the chart it leads to.
import { randomUUID } from 'node:crypto';
import { ChartReadPage, RecentPatients } from '@shifa/contracts';
import { patient, supportAccessGrant } from '@shifa/db';
import { superuserDb, testDb, workerDatabaseName } from '@shifa/db/testing';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readLogQuery } from '../../src/modules/patients/reads.ts';
import { testClock } from '../identity/support.ts';
import { activeMember, type Clinic, type TeamWorld, teamWorld } from '../team/support.ts';
import { readPage, readsOf, recentOf, supportTabOn, viewRows } from './reads-support.ts';
import {
  archive,
  type ChartBody,
  candidates,
  chartInput,
  chartOf,
  countOf,
  edit,
  familyOf,
  found,
  register,
  registered,
  restore,
} from './support.ts';
import { fieldOf } from './values-support.ts';

const clock = testClock();
let world: TeamWorld;
let clinic: Clinic;
type Member = Awaited<ReturnType<typeof activeMember>>;
let reception: Member;
let doctor: Member;
let accountant: Member;
let owner: string;
const su = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  world = await teamWorld(clock, 2026_12_22);
  clinic = await world.clinic();
  owner = clinic.owner.cookie;
  reception = await activeMember(world, clinic, [
    { role: 'receptionist', branchId: clinic.branchId },
  ]);
  doctor = await activeMember(world, clinic, [{ role: 'doctor', branchId: null }]);
  accountant = await activeMember(world, clinic, [{ role: 'accountant', branchId: null }]);
});

afterAll(async () => {
  await world.app.app.close();
});

describe('one row per summary read (criterion 18)', () => {
  it('GET /patients/:id writes exactly one row with actor, roles, branch and the chart', async () => {
    const chart = await registered(world, reception.cookie);
    // The registration's answer is the first read.
    expect(await viewRows(clinic, chart.id)).toHaveLength(1);
    const res = await chartOf(world, reception.cookie, chart.id);
    expect(res.statusCode, res.body).toBe(200);
    const rows = await viewRows(clinic, chart.id);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({
      actorId: reception.userId,
      targetId: chart.id,
      data: { roles: ['receptionist'], branchId: clinic.branchId, sensitiveIncluded: false },
    });
    expect(rows[1]?.requestId).toEqual(expect.any(String));
    await chartOf(world, reception.cookie, chart.id);
    expect(await viewRows(clinic, chart.id)).toHaveLength(3);
  });

  it('search, the count, family, duplicates, recent and the log write none', async () => {
    const chart = await registered(world, reception.cookie);
    const before = (await viewRows(clinic)).length;
    await found(world, owner, String(chart.fileNumber));
    await countOf(world, owner);
    await familyOf(world, owner, { phone: chart.contactPhone });
    await candidates(world, owner, {
      givenName: chart.givenName,
      contactPhone: chart.contactPhone,
    });
    await recentOf(world, owner);
    await readPage(world, owner, chart.id);
    expect((await viewRows(clinic)).length).toBe(before);
  });

  it('a failed read writes none', async () => {
    const before = (await viewRows(clinic)).length;
    expect((await chartOf(world, owner, randomUUID())).statusCode).toBe(404);
    expect((await viewRows(clinic)).length).toBe(before);
  });

  // Security review M2: every answer carrying the summary is a read, writes included, so a stale
  // probe followed by a real edit still shows in «من فتح هذا الملف».
  it('every answer carrying the chart writes one row: create, no-op edit, replay, real edit', async () => {
    const input = chartInput(world.phone());
    const created = await register(world, reception.cookie, input);
    expect(created.statusCode, created.body).toBe(201);
    const chart = created.json<ChartBody>();
    expect(await viewRows(clinic, chart.id)).toHaveLength(1);
    const noOp = await edit(world, reception.cookie, chart.id, {
      expectedUpdatedAt: chart.updatedAt,
    });
    expect(noOp.statusCode, noOp.body).toBe(200);
    expect(await viewRows(clinic, chart.id)).toHaveLength(2);
    const replay = await register(world, reception.cookie, input);
    expect(replay.statusCode, replay.body).toBe(201);
    expect(await viewRows(clinic, chart.id)).toHaveLength(3);
    const changed = await edit(world, reception.cookie, chart.id, {
      motherName: 'سلمى',
      expectedUpdatedAt: chart.updatedAt,
    });
    expect(changed.statusCode, changed.body).toBe(200);
    expect(await viewRows(clinic, chart.id)).toHaveLength(4);
    // A refused write (409 stale) answers no chart and writes none.
    const stale = await edit(world, reception.cookie, chart.id, {
      motherName: 'هدى',
      expectedUpdatedAt: chart.updatedAt,
    });
    expect(stale.statusCode, stale.body).toBe(409);
    expect(await viewRows(clinic, chart.id)).toHaveLength(4);
  });

  it('the archive and the restore write one row each', async () => {
    const chart = await registered(world, reception.cookie);
    const gone = await archive(world, owner, chart.id, chart.updatedAt);
    expect(gone.statusCode, gone.body).toBe(200);
    expect(await viewRows(clinic, chart.id)).toHaveLength(2);
    const back = await restore(world, owner, chart.id, gone.json<ChartBody>().updatedAt);
    expect(back.statusCode, back.body).toBe(200);
    const rows = await viewRows(clinic, chart.id);
    expect(rows.map((r) => r.data['roles'])).toEqual([['receptionist'], ['owner'], ['owner']]);
  });

  it('records whether sensitive fields were in the answer, by role', async () => {
    const money = await fieldOf(world.app, owner, 'text', {
      sensitive: true,
      viewRoles: ['owner', 'accountant'],
      editRoles: ['owner'],
    });
    const chart = await registered(world, owner, { fields: { [money.key]: 'دين 500' } });
    await chartOf(world, reception.cookie, chart.id);
    await chartOf(world, accountant.cookie, chart.id);
    const rows = await viewRows(clinic, chart.id);
    // The owner's registration, then reception's and the accountant's openings.
    expect(rows.map((r) => r.data['sensitiveIncluded'])).toEqual([true, false, true]);
    expect(rows.map((r) => r.data['roles'])).toEqual([['owner'], ['receptionist'], ['accountant']]);
    // The owner's log carries the same flag, newest first (criterion 36).
    const log = await readPage(world, owner, chart.id);
    expect(log.reads.map((r) => r.sensitiveIncluded)).toEqual([true, false, true]);
    // No value, no field label, no name in the row.
    const text = JSON.stringify(rows);
    expect(text).not.toContain('دين');
    expect(text).not.toContain(chart.givenName);
  });
});

describe('a support session (criteria 18, 19; A-02 criterion 14)', () => {
  it('marks the row support and shows the super admin’s name in the log', async () => {
    const chart = await registered(world, reception.cookie);
    const { grantId, tab } = await supportTabOn(world, clinic);
    const res = await chartOf(world, tab, chart.id);
    expect(res.statusCode, res.body).toBe(200);
    // Reception's registration, then the support opening.
    const rows = await viewRows(clinic, chart.id);
    expect(rows).toHaveLength(2);
    expect(rows[1]?.data).toMatchObject({ roles: ['owner'], grantId, branchId: null });
    const [grant] = await su()
      .select({ adminName: supportAccessGrant.adminName })
      .from(supportAccessGrant)
      .where(eq(supportAccessGrant.id, grantId));
    await chartOf(world, owner, chart.id);
    const log = await readPage(world, owner, chart.id);
    expect(log.reads).toHaveLength(3);
    expect(log.reads[1]).toMatchObject({
      actorName: null,
      roles: ['owner'],
      support: true,
      supportAgentName: grant?.adminName,
      branchName: null,
    });
    expect(log.reads[0]).toMatchObject({ support: false, supportAgentName: null });
    expect(log).toMatchObject({ total: 3, supportTotal: 1 });
    // The support session reads the log too, and that writes no row.
    const fromSupport = await readsOf(world, tab, chart.id);
    expect(fromSupport.statusCode, fromSupport.body).toBe(200);
    expect(await viewRows(clinic, chart.id)).toHaveLength(3);
    const only = await readPage(world, owner, chart.id, '?support=only');
    expect(only.reads.map((r) => r.support)).toEqual([true]);
    expect(only).toMatchObject({ total: 3, supportTotal: 1 });
  });
});

describe('the log (criteria 19, 33, 36; contract `GET /patients/:id/reads`)', () => {
  it('holds the opening just made (criterion 33), with name, role and branch', async () => {
    const chart = await registered(world, reception.cookie);
    await chartOf(world, reception.cookie, chart.id);
    const page = ChartReadPage.parse(await readPage(world, owner, chart.id, '?page=1&pageSize=5'));
    const [branchRow] = await su()
      .execute<{ name: string }>(sql`select name from branch where id = ${clinic.branchId}::uuid`)
      .then((r) => r.rows);
    // The registration's answer and the opening.
    expect(page).toMatchObject({ page: 1, pageSize: 5, total: 2, supportTotal: 0 });
    expect(page.reads[0]).toMatchObject({
      actorName: 'موظف تجريبي',
      roles: ['receptionist'],
      branchName: branchRow?.name,
      support: false,
      supportAgentName: null,
      sensitiveIncluded: false,
    });
  });

  it('pages by 50, newest first', async () => {
    const chart = await registered(world, reception.cookie);
    for (let i = 0; i < 53; i += 1) await chartOf(world, reception.cookie, chart.id);
    const first = await readPage(world, owner, chart.id);
    // 53 openings and the registration.
    expect(first).toMatchObject({ page: 1, pageSize: 50, total: 54, supportTotal: 0 });
    expect(first.reads).toHaveLength(50);
    const times = first.reads.map((r) => Date.parse(r.at));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    const second = await readPage(world, owner, chart.id, '?page=2&pageSize=50');
    expect(second.reads).toHaveLength(4);
    expect(Date.parse(second.reads[0]?.at ?? '')).toBeLessThanOrEqual(times[49] ?? 0);
    const past = await readPage(world, owner, chart.id, '?page=9');
    expect(past.reads).toEqual([]);
    expect((await readsOf(world, owner, chart.id, '?pageSize=51')).statusCode).toBe(400);
  });

  it('is the owner’s: other roles 403; another clinic’s or no chart 404', async () => {
    const chart = await registered(world, reception.cookie);
    for (const cookie of [doctor.cookie, reception.cookie, accountant.cookie]) {
      expect((await readsOf(world, cookie, chart.id)).statusCode).toBe(403);
    }
    expect((await readsOf(world, owner, randomUUID())).statusCode).toBe(404);
    const elsewhere = await world.clinic();
    expect((await readsOf(world, elsewhere.owner.cookie, chart.id)).statusCode).toBe(404);
  });
});

describe('recently opened (criterion 25; contract `GET /patients/recent`)', () => {
  it('lists the member’s own last 8 distinct charts, newest first', async () => {
    const charts: ChartBody[] = [];
    for (let i = 0; i < 10; i += 1) charts.push(await registered(world, reception.cookie));
    for (const chart of charts) await chartOf(world, doctor.cookie, chart.id);
    const again = charts[2];
    if (!again) throw new Error('no chart');
    await chartOf(world, doctor.cookie, again.id);
    const before = (await viewRows(clinic)).length;
    const items = RecentPatients.parse({ items: await recentOf(world, doctor.cookie) }).items;
    expect((await viewRows(clinic)).length).toBe(before);
    expect(items.map((i) => i.id)).toEqual([
      again.id,
      ...charts
        .slice(3)
        .reverse()
        .map((c) => c.id)
        .slice(0, 7),
    ]);
    expect(items[0]?.openedAt).toEqual(expect.any(String));
    // Another member's openings are not theirs.
    expect((await recentOf(world, accountant.cookie)).map((i) => i.id)).not.toContain(again.id);
  });

  it('a merged chart is replaced by the chart it leads to, once', async () => {
    const kept = await registered(world, reception.cookie);
    const gone = await registered(world, reception.cookie);
    await chartOf(world, accountant.cookie, kept.id);
    await chartOf(world, accountant.cookie, gone.id);
    await su()
      .update(patient)
      .set({ state: 'merged', mergedIntoId: kept.id })
      .where(eq(patient.id, gone.id));
    const items = await recentOf(world, accountant.cookie);
    expect(items.filter((i) => i.id === kept.id)).toHaveLength(1);
    expect(items.map((i) => i.id)).not.toContain(gone.id);
    expect(items[0]?.id).toBe(kept.id);
  });
});

describe('the log query plan (criterion 19)', () => {
  it('reads a chart’s rows on the partial index, not by scanning the audit table', async () => {
    const chart = await registered(world, reception.cookie);
    // Enough unrelated rows that a scan would cost more than the index.
    await su().execute(sql`
      insert into audit_event (tenant_id, actor_id, target_id, event, data)
      select ${clinic.clinicId}::uuid, gen_random_uuid(), gen_random_uuid(),
        case when g % 2 = 0 then 'patient.chart_viewed' else 'patient.edited' end, '{}'::jsonb
      from generate_series(1, 20000) g`);
    await su().execute(sql`analyze audit_event`);
    const query = readLogQuery(chart.id, { limit: 50, offset: 0, supportOnly: false });
    // Under the application role and RLS, as a request runs it.
    const plan = await testDb().withTenant(
      { tenantId: clinic.clinicId, userId: reception.userId },
      async (tx) => {
        const { rows } = await tx.execute(sql`explain (format json) ${query}`);
        return JSON.stringify(rows);
      },
    );
    expect(plan).toContain('audit_event_tenant_id_target_id_at_chart_viewed_idx');
    expect(plan).not.toMatch(/"Node Type":"Seq Scan"[^}]*"Relation Name":"audit_event"/);
    // The rows written here belong to no chart of the clinic: the log holds the registration only.
    expect((await readPage(world, owner, chart.id)).total).toBe(1);
  });
});
