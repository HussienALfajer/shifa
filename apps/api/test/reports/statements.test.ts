// Two months of three doctors worked out by hand (spec A-12 criteria 16–19, 45–48, 50, 58; slice
// A-12-03), in the base USD; «زرعة» is 50 USD, «معاينة» 1,500 SYP (÷ 130 = 11.54 USD).
// * Doctor A: 40 % after the whole lab cost; from the last month's 16th 50 % after half of it.
// * Doctor B: 30 %, the lab cost not deducted.
// * Doctor C: no rule.
// The cases run in order: each stands on what the one before approved.
import { randomUUID } from 'node:crypto';
import { cashSession, doctorStatement, doctorStatementLine } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditOf, refunded, refundOf } from '../billing/credit-support.ts';
import {
  leftOpen,
  openSession,
  type PaymentWorld,
  paymentWorld,
  setKey,
} from '../billing/payments-support.ts';
import type { Member } from '../queue/support.ts';
import { figures, homeOf, receivedOn, reportOf, rewritten } from './reports-support.ts';
import {
  adjustmentsOf,
  approve,
  askMine,
  askStatement,
  headOf,
  joinedIn,
  LAST,
  labbed,
  linesOf,
  listOf,
  mineOf,
  NOW,
  PREV,
  refused,
  ruled,
  showLive,
  statement,
  statementOf,
  usd,
  worked,
} from './statements-support.ts';

const prev = (n: number) => `${PREV}-${String(n).padStart(2, '0')}`;
const last = (n: number) => `${LAST}-${String(n).padStart(2, '0')}`;

let w: PaymentWorld;
let a: Member;
let b: Member;
let c: Member;
let two: { invoice: { id: string }; receipts: string[] };
let returned: { invoice: { id: string } };
let leftDrawer: string;

beforeAll(async () => {
  w = await paymentWorld(2027_12_08);
  [a, b, c] = [w.doctor, w.otherDoctor, await w.day.doctor()];
  await setKey(w, w.accountant, 'billing.refund', true);
  await openSession(w, w.accountant);
  for (const m of [a, b, c]) await joinedIn(m, PREV);
  await ruled(w, a, { from: prev(1), pct: '40', labMode: 'full' });
  await ruled(w, a, { from: last(16), pct: '50', labMode: 'percent', labPct: '50' });
  await ruled(w, b, { from: prev(1), pct: '30' });
  const { implant, visit } = w.services;
  const cash = (on: string, amount: string, currency = 'USD') => ({ on, amount, currency });

  // A, half in each month: 25 − half of the 10 USD of the laboratory, 40 %: 8.00 each time.
  await worked(w, '09:00', {
    doctor: a,
    lines: [{ serviceId: implant }],
    lab: '1000',
    paid: [cash(prev(5), '2500'), cash(last(10), '2500')],
  });
  // A: 2 × 50 less 10 % = 90, no lab cost: 36.00.
  two = await worked(w, '09:10', {
    doctor: a,
    lines: [{ serviceId: implant, quantity: 2 }],
    discount: { kind: 'percent', value: '10' },
    paid: [cash(prev(20), '9000')],
  });
  // A, under the second rule: 50 − 5 = 45, 50 %: 22.50; 11.54, 50 %: 5.77.
  await worked(w, '09:20', {
    doctor: a,
    lines: [{ serviceId: implant }],
    lab: '1000',
    paid: [cash(last(16), '5000')],
  });
  await worked(w, '09:30', {
    doctor: a,
    lines: [{ serviceId: visit }],
    paid: [cash(last(20), '150000', 'SYP')],
  });
  // B: 50 whatever the laboratory cost, 30 %: 15.00; given back in the last month.
  returned = await worked(w, '09:00', {
    doctor: b,
    lines: [{ serviceId: implant }],
    lab: '1000',
    paid: [cash(prev(8), '5000')],
  });
  const back = refunded(
    await refundOf(w, {
      invoiceId: returned.invoice.id,
      lines: [{ currency: 'USD', amount: '5000' }],
    }),
  );
  await receivedOn(back.receipt.id, last(12));
  // C has no rule.
  await worked(w, '09:00', {
    doctor: c,
    lines: [{ serviceId: implant }],
    paid: [cash(last(10), '3000')],
  });
  // A drawer of the last month nobody closed.
  leftDrawer = await leftOpen(w, w.assistant);
  await rewritten((tx) =>
    tx
      .update(cashSession)
      .set({ branchDay: last(20) })
      .where(eq(cashSession.id, leftDrawer)),
  );
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('a month worked out live', () => {
  it('lines by the rule of their day, with the lab cost in proportion', async () => {
    const s = await statementOf(w, a, PREV);
    expect(linesOf(s)).toEqual([
      [prev(5), '2500', '500', '40', '800'],
      [prev(20), '9000', '0', '40', '3600'],
    ]);
    expect(s).toMatchObject({
      state: 'ready',
      share: usd('4400'),
      paid: usd('0'),
      remaining: usd('0'),
      blockedBy: null,
      version: 0,
      allowed: ['approve', 'show_live'],
      ladder: {
        collected: usd('11500'),
        labCost: usd('500'),
        afterLab: usd('11000'),
        pct: '40',
        own: usd('4400'),
        adjustments: usd('0'),
        carriedIn: usd('0'),
        total: usd('4400'),
        carriedOut: usd('0'),
      },
      lineCount: 2,
      nextCursor: null,
      payouts: [],
      approval: null,
    });
    // «زرعة» carries a lab cost elsewhere, and none on the second line.
    expect(s.checks).toEqual({
      openSessions: [],
      missingLabCost: [{ invoiceId: two.invoice.id, service: 'زرعة', on: prev(20) }],
      matchesReport: true,
    });
  });

  it('a rule changed inside the month', async () => {
    const s = await statementOf(w, a, LAST);
    expect(linesOf(s)).toEqual([
      [last(10), '2500', '500', '40', '800'],
      [last(16), '5000', '500', '50', '2250'],
      [last(20), '1154', '0', '50', '577'],
    ]);
    expect(s.lines[2]?.own).toEqual({ currency: 'SYP', minor: '150000' });
    expect(s.ladder).toMatchObject({ pct: null, total: usd('3627') });
    expect(s.rules.map((r) => [r.pct, r.lab, r.effectiveFrom])).toEqual([
      ['40', 'full', prev(1)],
      ['50', 'percent', last(16)],
    ]);
    expect(s.rule?.pct).toBe('50');
    expect(s.blockedBy).toBe(PREV);
    expect(s.checks?.openSessions.map((o) => [o.sessionId, o.branchDay])).toEqual([
      [leftDrawer, last(20)],
    ]);
    expect(s.checks?.matchesReport).toBe(true);
    // The very figure of the revenue report for the doctor.
    const report = await reportOf({ app: w.day.world.app, cookie: w.owner }, 'revenue', {
      period: 'last_month',
      currency: 'USD',
      memberIds: a.membershipId,
    });
    expect(figures(report)['collected']).toBe(s.ladder.collected.minor);
  });

  it('what is given back of an earlier month is an adjustment naming it', async () => {
    expect(linesOf(await statementOf(w, b, PREV))).toEqual([[prev(8), '5000', '0', '30', '1500']]);
    const s = await statementOf(w, b, LAST);
    expect(s.lines).toEqual([]);
    expect(adjustmentsOf(s)).toEqual([[PREV, 'refund', last(12), '-1500']]);
    expect(s.ladder).toMatchObject({ total: usd('-1500'), carriedOut: usd('-1500') });
  });

  it('without a rule the share is 0', async () => {
    const s = await statementOf(w, c, LAST);
    expect(linesOf(s)).toEqual([[last(10), '3000', '0', null, '0']]);
    expect(s).toMatchObject({ rule: null, rules: [], share: usd('0') });
  });

  it('the list: every doctor by name, and what waits', async () => {
    const list = await listOf(w);
    expect(list.month).toBe(LAST);
    expect(list.months).toEqual([NOW, LAST, PREV]);
    expect(list.items.map((i) => i.memberId).sort()).toEqual(
      [a, b, c].map((m) => m.membershipId).sort(),
    );
    // 36.27 − 15.00 + 0
    expect(list.totals).toEqual({
      share: usd('2127'),
      paid: usd('0'),
      remaining: usd('0'),
      awaiting: usd('2127'),
    });
    // The home counts them: A and B both months, C the last one.
    const home = await homeOf({ app: w.day.world.app, cookie: w.owner });
    expect(home.statements).toEqual({ waiting: 5 });
    expect(home.attention.find((x) => x.key === 'unapproved')).toMatchObject({ count: 5 });
    const desk = await homeOf({ app: w.day.world.app, cookie: w.desk.cookie });
    expect(desk.statements).toBeNull();
  });
});

describe('approving', () => {
  it('months in their order, over, with the total that was read', async () => {
    expect(refused(await approve(w, a, NOW, '0'))).toMatchObject({
      status: 409,
      code: 'month_open',
    });
    expect(refused(await approve(w, a, LAST, '3627'))).toMatchObject({
      status: 409,
      code: 'earlier_month_open',
      month: PREV,
    });
    const changed = refused(await approve(w, a, PREV, '4399'));
    expect(changed).toMatchObject({
      status: 409,
      code: 'total_changed',
      statement: { share: usd('4400') },
    });
    for (const cookie of [w.accountant.cookie, a.cookie, w.desk.cookie]) {
      expect((await approve(w, a, PREV, '4400', {}, cookie)).statusCode).toBe(403);
    }
  });

  it('two at once: one freezes the month, the other is told', async () => {
    const all = await Promise.all([
      approve(w, a, PREV, '4400'),
      approve(w, a, PREV, '4400'),
      approve(w, a, PREV, '4400'),
    ]);
    expect(all.map((r) => r.statusCode).sort()).toEqual([200, 409, 409]);
    const lost = all.filter((r) => r.statusCode === 409).map((r) => refused(r));
    for (const x of lost) {
      expect(x).toMatchObject({ code: 'already_approved', statement: { state: 'approved' } });
    }
    const s = statement(all.find((r) => r.statusCode === 200) ?? all[0]);
    expect(s).toMatchObject({
      state: 'approved',
      remaining: usd('4400'),
      version: 1,
      allowed: ['pay', 'show_live'],
      checks: null,
    });
    expect(s.approval).not.toBeNull();
    expect(linesOf(s)).toEqual(linesOf(await statementOf(w, a, PREV)));
    const audit = await auditOf(w.day.clinic.clinicId, 'commission.statement_approved');
    expect(audit.map((x) => x.data)).toEqual([{ memberId: a.membershipId, month: PREV }]);
  });

  it('the same command again answers the same month; for another it is refused', async () => {
    const commandId = randomUUID();
    const first = statement(await approve(w, b, PREV, '1500', { commandId }));
    const again = statement(await approve(w, b, PREV, '1500', { commandId }));
    expect(again).toEqual(first);
    expect(refused(await approve(w, a, LAST, '3627', { commandId })).code).toBe('command_id_taken');
  });

  it('a month without a rule needs a tick', async () => {
    expect(refused(await approve(w, c, LAST, '0')).code).toBe('no_rule');
    const s = statement(await approve(w, c, LAST, '0', { acceptNoRule: true }));
    // Nothing is due, so nothing is left to pay.
    expect(s.state).toBe('paid');
  });
});

describe('after the approval', () => {
  it('a lab cost, a refund and a late receipt settle in the first open month', async () => {
    const before = await statementOf(w, a, PREV);
    // 9 USD of 90: 81 × 40 % = 32.40 instead of 36.00.
    await labbed(w, two.invoice.id, '900');
    // 10 USD of the 90 given back: 1 of lab cost off, 9 × 40 % = 3.60.
    const back = refunded(
      await refundOf(w, {
        invoiceId: two.invoice.id,
        lines: [{ currency: 'USD', amount: '1000' }],
      }),
    );
    await receivedOn(back.receipt.id, last(25));
    // Fifty taken on a day of the approved month and recorded only now: 40 % of it.
    const late = await worked(w, '10:00', {
      doctor: a,
      lines: [{ serviceId: w.services.implant }],
      paid: [{ on: prev(28), currency: 'USD', amount: '5000' }],
    });
    const s = await statementOf(w, a, LAST);
    expect(adjustmentsOf(s).sort()).toEqual(
      [
        [PREV, 'refund', last(25), '-360'],
        [PREV, 'late_receipt', prev(28), '2000'],
        [PREV, 'lab_cost', prev(20), '-360'],
      ].sort(),
    );
    expect(s.adjustments.find((x) => x.causeKey === 'late_receipt')?.invoiceId).toBe(
      late.invoice.id,
    );
    // 36.27 + 20.00 − 3.60 − 3.60
    expect(s.ladder).toMatchObject({
      own: usd('3627'),
      adjustments: usd('1280'),
      total: usd('4907'),
    });
    expect(s.checks?.matchesReport).toBe(true);
    // What was approved reads as it did.
    expect(await statementOf(w, a, PREV)).toEqual(before);
  });

  it('a total that moved since it was read is refused, then the new one is taken', async () => {
    expect(refused(await approve(w, a, LAST, '3627'))).toMatchObject({
      code: 'total_changed',
      statement: { share: usd('4907') },
    });
    const s = statement(await approve(w, a, LAST, '4907'));
    expect(adjustmentsOf(s)).toHaveLength(3);
    // Settled once: the open month owes none of it.
    const now = await statementOf(w, a, NOW);
    expect(now).toMatchObject({ state: 'open', adjustments: [], share: usd('0') });
  });

  it('a negative total is carried into the next month', async () => {
    const s = statement(await approve(w, b, LAST, '-1500'));
    expect(s).toMatchObject({ state: 'carried', remaining: usd('0') });
    expect(s.allowed).toEqual(['show_live']);
    expect((await statementOf(w, b, NOW)).ladder).toMatchObject({
      carriedIn: usd('-1500'),
      total: usd('-1500'),
    });
    expect(await headOf(w, b, LAST)).toMatchObject({ state: 'carried' });
  });

  it('the database keeps the frozen rows, and their sums', async () => {
    const db = superuserDb(workerDatabaseName());
    const rows = await db
      .select()
      .from(doctorStatement)
      .where(eq(doctorStatement.memberId, a.membershipId))
      .orderBy(doctorStatement.month);
    for (const row of rows) {
      const lines = await db
        .select()
        .from(doctorStatementLine)
        .where(eq(doctorStatementLine.statementId, row.id));
      const share = lines.reduce((n, l) => n + l.shareMinor, 0n);
      expect(share + row.carriedInMinor).toBe(row.totalMinor);
    }
    expect(rows.map((r) => r.totalMinor)).toEqual([4400n, 4907n]);
  });
});

describe('«كشفي»', () => {
  it('a doctor reads their own approved months only', async () => {
    const mine = await mineOf(w, a);
    expect(mine.items.map((i) => [i.month, i.state, i.share.minor])).toEqual([
      [LAST, 'approved', '4907'],
      [PREV, 'approved', '4400'],
    ]);
    expect(mine.live).toBeNull();
    const own = statement(await askMine(w, a, PREV));
    expect(own).toMatchObject({ memberId: a.membershipId, allowed: [], checks: null });
    expect(linesOf(own)).toEqual(linesOf(await statementOf(w, a, PREV)));
    expect((await askMine(w, a, NOW)).statusCode).toBe(404);
    // C's month before the last was never approved.
    expect((await askMine(w, c, PREV)).statusCode).toBe(404);
    // Another doctor's is behind the clinic's key.
    expect((await askStatement(w, b, PREV, a.cookie)).statusCode).toBe(403);
  });

  it('the open month once the owner shows it, and no longer after', async () => {
    expect((await showLive(w, b, true, w.accountant.cookie)).statusCode).toBe(403);
    expect((await showLive(w, b, true)).json()).toEqual({
      memberId: b.membershipId,
      liveForDoctor: true,
    });
    expect((await mineOf(w, b)).live).toEqual({ month: NOW, share: usd('-1500') });
    expect(statement(await askMine(w, b, NOW)).state).toBe('open');
    expect((await statementOf(w, b, NOW)).liveForDoctor).toBe(true);
    // The others' stays closed.
    expect((await mineOf(w, a)).live).toBeNull();
    await showLive(w, b, false);
    expect((await mineOf(w, b)).live).toBeNull();
    expect((await askMine(w, b, NOW)).statusCode).toBe(404);
  });
});

describe('what is not there', () => {
  it('another clinic’s doctor, one who is no doctor, and months outside the clinic’s', async () => {
    const foreign = w.foreign.owner.cookie;
    expect((await askStatement(w, a, PREV, foreign)).statusCode).toBe(404);
    expect((await approve(w, a, PREV, '4400', {}, foreign)).statusCode).toBe(404);
    expect((await showLive(w, a, true, foreign)).statusCode).toBe(404);
    expect((await askStatement(w, w.accountant, LAST)).statusCode).toBe(404);
    expect((await showLive(w, w.accountant, true)).statusCode).toBe(404);
    expect((await askStatement(w, a, '2099-01')).statusCode).toBe(404);
    expect((await askStatement(w, a, '2020-01')).statusCode).toBe(404);
    expect((await askStatement(w, a, '2026-13')).statusCode).toBe(400);
  });
});
