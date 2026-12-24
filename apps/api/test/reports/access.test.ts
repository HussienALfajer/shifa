// Who may open which report (spec A-12 criteria 6, 12, 15, 26, 43, 44; Permissions; slice A-12-02),
// the nine of them by role, on the home, on their rows and per branch; «إغلاقات الصناديق» with a
// short and an over drawer; what a request may ask for; another clinic; and the database's time
// limit answered as «report_timeout».
import { randomUUID } from 'node:crypto';
import { ReportKey } from '@shifa/contracts';
import { cashMovement } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { TenantDb } from '../../src/access/index.ts';
import { ReportReads } from '../../src/modules/reports/report-reads.ts';
import type { Who } from '../../src/modules/reports/report-scope.ts';
import { ReportsService } from '../../src/modules/reports/reports.service.ts';
import { ApiError } from '../../src/platform/errors.ts';
import { setKey } from '../billing/payments-support.ts';
import {
  amounts,
  approveOf,
  countOf,
  floats,
  get,
  opened,
  type SessionWorld,
  sessionOf,
  sessionWorld,
} from '../billing/sessions-support.ts';
import { activeMember } from '../queue/support.ts';
import {
  type Asked,
  allRows,
  askReport,
  askRows,
  figure,
  figures,
  homeOf,
  reportOf,
  rewritten,
  rowsOf,
  statusCode,
  table,
} from './reports-support.ts';

let w: SessionWorld;
let as: Record<'owner' | 'accountant' | 'desk' | 'doctor' | 'assistant', Asked>;
const KEYS = ReportKey.options;
const MONEY = ['revenue', 'expenses', 'rounding', 'sessions'];
const DEBTS = ['receivables', 'installments'];
const VISITS = ['appointments', 'new_patients', 'follow_ups'];

beforeAll(async () => {
  w = await sessionWorld(2027_12_05);
  const { app } = w.world;
  const assistant = await activeMember(w.world, w.clinic, [{ role: 'assistant', branchId: null }]);
  as = {
    owner: { app, cookie: w.owner.cookie },
    accountant: { app, cookie: w.accountant.cookie },
    desk: { app, cookie: w.desk.cookie },
    doctor: { app, cookie: w.doctor.cookie },
    assistant: { app, cookie: assistant.cookie },
  };
}, 300_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('the nine reports by role', () => {
  it.each([
    ['owner', KEYS],
    ['accountant', [...MONEY, ...DEBTS]],
    ['desk', DEBTS],
    ['doctor', [...DEBTS, ...VISITS]],
  ] as const)('%s', async (role, allowed) => {
    const who = as[role];
    const kind: Record<string, string> = {
      receivables: 'total',
      installments: 'remaining',
      sessions: 'short',
      appointments: 'booked',
      new_patients: 'registered',
      follow_ups: 'missed',
      rounding: 'rounding',
      expenses: 'expenses',
      revenue: 'issued',
    };
    for (const key of KEYS) {
      const expected = allowed.some((k) => k === key) ? 200 : 403;
      const report = await askReport(who, key);
      const rows = await askRows(who, key, { rowsKey: kind[key] ?? '' });
      expect([key, report.statusCode, rows.statusCode]).toEqual([key, expected, expected]);
    }
    const home = await homeOf(who);
    expect(home.cards.map((c) => c.key).sort()).toEqual([...allowed].sort());
    // Only who holds the money reports sees a total of what is owed.
    const debts = home.cards.find((c) => c.key === 'receivables');
    expect(debts?.figure === null).toBe(role === 'desk' || role === 'doctor');
  });

  it('an assistant has none, and the clinic’s home is not theirs', async () => {
    expect(statusCode(await get(as.assistant.app, '/reports', as.assistant.cookie))).toEqual([
      403,
      'forbidden',
    ]);
  });

  it('the money reports can be taken from an accountant', async () => {
    const day = { day: { world: w.world }, owner: w.owner.cookie };
    await setKey(day as Parameters<typeof setKey>[0], w.accountant, 'reports.finance', false);
    expect((await askReport(as.accountant, 'revenue')).statusCode).toBe(403);
    const r = await reportOf(as.accountant, 'receivables');
    expect(r.figures).toEqual([]);
    await setKey(day as Parameters<typeof setKey>[0], w.accountant, 'reports.finance', true);
    expect((await askReport(as.accountant, 'revenue')).statusCode).toBe(200);
  });

  it('who owes needs the invoices’ own right, whatever else is held', async () => {
    const day = { day: { world: w.world }, owner: w.owner.cookie } as Parameters<typeof setKey>[0];
    await setKey(day, w.doctor, 'reports.finance', true);
    // The doctor's own patients still: another right does not open everyone's debts.
    const r = await reportOf(as.doctor, 'receivables');
    expect([r.filters.memberIds, r.figures]).toEqual([[w.doctor.membershipId], []]);
    await setKey(day, w.doctor, 'reports.finance', false);
  });
});

describe('branches', () => {
  it('a member of one branch has it alone, and is told how many there are', async () => {
    const r = await reportOf(as.accountant, 'revenue');
    expect(r.coverage).toEqual({ branches: 1, ofBranches: 2 });
    expect(r.filters.branchIds).toEqual([w.main]);
    const both = await reportOf(as.accountant, 'revenue', { branchIds: `${w.second},${w.main}` });
    expect(both.filters.branchIds).toEqual([w.main]);
    const res = await askReport(as.accountant, 'revenue', { branchIds: w.second });
    expect(statusCode(res)).toEqual([403, 'forbidden']);
  });

  it('another clinic’s branch and members are not there', async () => {
    const res = await askReport(as.owner, 'revenue', { branchIds: w.foreign.branchId });
    expect(res.statusCode).toBe(403);
    const foreign = { app: as.owner.app, cookie: w.foreign.owner.cookie };
    const theirs = await reportOf(foreign, 'sessions', { period: 'today' });
    expect(theirs.coverage).toEqual({ branches: 1, ofBranches: 1 });
    expect(theirs.rowCount).toBe(0);
  });
});

describe('«إغلاقات الصناديق»', () => {
  const today = { period: 'today', currency: 'USD' };

  it('each drawer by currency; what is short and what is over never cancel out', async () => {
    const mine = await opened(w, w.desk, floats('130000', '0', '5000'));
    // 1,300 SYP over (10 USD) and 20 USD short: it waits for a decision.
    const counted = sessionOf(
      await countOf(w, mine.id, amounts('260000', '0', '3000'), w.desk.cookie),
    );
    expect(counted.state).toBe('awaiting_approval');
    const waits = async () =>
      (await homeOf(as.owner)).attention.find((a) => a.key === 'session_difference');
    expect(await waits()).toEqual({
      key: 'session_difference',
      count: 1,
      amount: null,
      report: 'sessions',
    });
    const approved = await approveOf(w, mine.id, w.owner.cookie);
    expect(approved.statusCode).toBe(200);
    expect(await waits()).toBeUndefined();

    const r = await reportOf(as.accountant, 'sessions', today);
    expect(figures(r)).toEqual({ sessions: '1', short: '2000', over: '1000' });
    expect(figure(r, 'over').own).toEqual([{ currency: 'SYP', minor: '130000' }]);
    expect(table(r)[`${mine.id}:SYP`]).toMatchObject({
      countedOn: w.today,
      expected: '130000',
      counted: '260000',
      difference: '130000',
      approver: expect.stringMatching(/./) as unknown,
      lateMovements: '0',
    });
    expect(table(r)[`${mine.id}:USD`]).toMatchObject({ difference: '-2000' });
    for (const key of ['sessions', 'short', 'over']) {
      const rows = await allRows(as.accountant, 'sessions', { ...today, rowsKey: key });
      expect(rows.items.map((x) => x.link)).toEqual([{ kind: 'session', id: mine.id }]);
    }
    const line = await rowsOf(as.owner, 'sessions', {
      ...today,
      rowsKey: `difference:${mine.id}:USD`,
    });
    expect(line.items.map((x) => x.own?.minor)).toEqual(['-2000']);

    // A movement uploaded after the count (criterion 15).
    await rewritten((tx) =>
      tx.insert(cashMovement).values({
        tenantId: w.clinic.clinicId,
        sessionId: mine.id,
        kind: 'sale',
        currency: 'SYP',
        amountMinor: 1000n,
        receiptId: randomUUID(),
        late: true,
        createdBy: randomUUID(),
      }),
    );
    const later = table(await reportOf(as.accountant, 'sessions', today));
    expect(later[`${mine.id}:SYP`]).toMatchObject({ lateMovements: '1' });
    expect(later[`${mine.id}:USD`]).toMatchObject({ lateMovements: '0' });
  });
});

describe('what may be asked for', () => {
  it.each([
    [{ from: '2026-02-30', to: '2026-03-01' }, ''],
    [{ from: '2026-01-01' }, ''],
    [{ period: 'custom' }, ''],
    [{ period: 'month', from: '2026-01-01', to: '2026-01-02' }, ''],
    [{ from: '2026-01-02', to: '2026-01-01' }, 'period_reversed'],
    [{ from: '2025-01-01', to: '2026-01-02' }, 'period_too_long'],
    // No year a clinic can have: the days are counted one by one (security review H1).
    [{ from: '9999-06-01', to: '9999-12-30' }, ''],
    [{ from: '9999-12-31', to: '9999-12-31' }, ''],
    [{ from: '0050-06-01', to: '0050-06-02' }, ''],
    [{ groupBy: 'source' }, 'unknown_group_by'],
    [{ branchIds: 'x' }, ''],
    [{ currency: 'EUR' }, ''],
  ] as [Record<string, string>, string][])('refuses %o', async (query, reason) => {
    const res = await askReport(as.owner, 'revenue', query);
    expect(res.statusCode).toBe(400);
    expect(res.body).toContain(reason);
  });

  it('takes a leap year of 366 days, and refuses a report it does not know', async () => {
    const year = { from: '2028-01-01', to: '2028-12-31' };
    expect((await askReport(as.owner, 'revenue', year)).statusCode).toBe(200);
    expect((await askReport(as.owner, 'secrets')).statusCode).toBe(400);
  });

  it('refuses rows of a figure the report lacks, and a cursor it did not write', async () => {
    const rows = await askRows(as.owner, 'revenue', { rowsKey: 'booked' });
    expect(rows.statusCode).toBe(400);
    expect(rows.body).toContain('unknown_rows');
    for (const rowsKey of ["issued:'; select 1", 'received', 'difference:x']) {
      const query = { rowsKey, memberIds: w.doctor.membershipId };
      expect((await askRows(as.owner, 'revenue', query)).statusCode).toBe(400);
    }
    // Not a cursor, and one past what the database can count.
    for (const text of ['not a cursor', `${'9'.repeat(20)}|a|USD`]) {
      const bad = { rowsKey: 'issued', cursor: Buffer.from(text).toString('base64url') };
      expect((await askRows(as.owner, 'revenue', bad)).statusCode).toBe(400);
    }
  });

  it('the home takes a month', async () => {
    expect((await homeOf(as.owner, { month: '2026-02' })).month).toBe('2026-02');
    expect((await homeOf(as.owner)).currency).toBe('USD');
  });
});

describe('the database’s time limit (criterion 7)', () => {
  it('asks for a shorter period', async () => {
    // The database's own refusal of a statement past its limit.
    const read = () =>
      superuserDb(workerDatabaseName()).transaction(async (tx) => {
        await tx.execute(sql`set local statement_timeout = 20`);
        await tx.execute(sql`select pg_sleep(2)`);
      });
    const tenants = { read } as unknown as TenantDb;
    const clock = { now: () => new Date() };
    const service = new ReportsService(tenants, clock, new ReportReads(tenants, clock));
    const me = { scope: { tenantId: w.clinic.clinicId, userId: 'me' } } as Who;
    const answer = await service.report(me, 'revenue', {}).catch((err: unknown) => err);
    expect(answer).toBeInstanceOf(ApiError);
    expect((answer as ApiError).getStatus()).toBe(503);
    expect(JSON.stringify(answer)).toContain('report_timeout');
  });
});
