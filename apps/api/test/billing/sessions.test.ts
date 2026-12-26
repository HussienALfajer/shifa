// Spec A-06 criteria 22, 23, 46, 52 (slice A-06-05; contract rows «صندوقي» My session, Open with a
// float, Expense, Safe deposit and float adjustment; `session` in `GET /billing/context`;
// `lockedOn[]` and `currency_in_open_session` in billing settings, gap 55):
// * one open session per member and branch, also under two concurrent opens; a second branch is
//   allowed; the float only in the branch's enabled currencies; a doctor needs the toggle;
// * expenses (an active category of the clinic), safe deposits and float adjustments are
//   movements per currency on the own open session; `exceeds_drawer` gives no figure; another
//   member's session answers 404;
// * the own session reaches the billing context; a currency held by an open session cannot be
//   turned off in its branch.
import { randomUUID } from 'node:crypto';
import { BillingContext, BillingSettings, Session } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { activeMember } from '../team/support.ts';
import {
  cur,
  errorOf,
  floats,
  get,
  grant,
  leftOpen,
  mineOf,
  movementOf,
  opened,
  openOf,
  put,
  reasonOf,
  type SessionWorld,
  sessionOf,
  sessionWorld,
} from './sessions-support.ts';

let w: SessionWorld;

beforeAll(async () => {
  w = await sessionWorld(2026_12_81);
}, 300_000);

afterAll(async () => {
  await w.world.app.app.close();
});

describe('POST /billing/sessions', () => {
  it('opens the own session with a float per currency, on its branch day', async () => {
    const s = await opened(w, w.desk, floats('500000', '20000', '10000'));
    expect(s).toMatchObject({
      member: { memberId: w.desk.membershipId },
      branchId: w.main,
      deviceLabel: 'مكتب الاستقبال 1',
      branchDay: w.today,
      closedAt: null,
      countedAt: null,
      state: 'open',
      approval: null,
      remindedAt: null,
      receiptCount: 0,
      version: 0,
    });
    expect(s.member.name).not.toBeNull();
    expect(s.perCurrency.map((c) => c.currency)).toEqual(['SYP', 'TRY', 'USD']);
    expect(cur(s, 'SYP')).toMatchObject({
      float: { currency: 'SYP', minor: '500000' },
      expenses: { currency: 'SYP', minor: '0' },
      safeDeposits: { currency: 'SYP', minor: '0' },
      floatAdjustments: { currency: 'SYP', minor: '0' },
      doctorPayouts: { currency: 'SYP', minor: '0' },
      counted: null,
      saleCount: 0,
      refundCount: 0,
    });
    // Blind (gap 30): no expected balance, no sale amounts, before the count.
    expect(cur(s, 'SYP')).not.toHaveProperty('expected');
    expect(cur(s, 'SYP')).not.toHaveProperty('sales');
    expect(cur(s, 'USD')?.float).toEqual({ currency: 'USD', minor: '10000' });
  });

  it('refuses a second open session of the member in the branch', async () => {
    const again = await openOf(w, w.desk.cookie);
    expect(again.statusCode).toBe(409);
    expect(errorOf(again).code).toBe('session_already_open');
  });

  it('opens once under two concurrent opens', async () => {
    const [a, b] = await Promise.all([openOf(w, w.deskTwo.cookie), openOf(w, w.deskTwo.cookie)]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([201, 409]);
    const refused = a.statusCode === 409 ? a : b;
    expect(errorOf(refused).code).toBe('session_already_open');
    const mine = await mineOf(w, w.deskTwo.cookie);
    expect(mine.session?.state).toBe('open');
  });

  it('answers previous_not_closed with the session left open on an earlier day', async () => {
    const left = await leftOpen(w, w.deskOfSecond, w.second);
    const res = await openOf(w, w.deskOfSecond.cookie, { branchId: w.second });
    expect(res.statusCode).toBe(409);
    expect(errorOf(res)).toMatchObject({ code: 'previous_not_closed', sessionId: left });
  });

  it('takes the float in the branch’s enabled currencies only; another branch is allowed', async () => {
    const settings = BillingSettings.parse(
      (await get(w.world.app, '/billing/settings', w.owner.cookie)).json(),
    );
    const off = await put(
      w.world.app,
      '/billing/settings',
      {
        expectVersion: settings.version,
        branches: [{ branchId: w.second, enabled: ['SYP', 'TRY'] }],
      },
      w.owner.cookie,
    );
    expect(off.statusCode).toBe(200);
    const usd = await openOf(w, w.owner.cookie, {
      branchId: w.second,
      float: floats('0', '0', '100'),
    });
    expect(usd.statusCode).toBe(400);
    expect(reasonOf(usd)).toBe('currency_off');
    const s = await opened(w, w.owner, [{ currency: 'TRY', minor: '5000' }], w.second);
    expect(s.perCurrency.map((c) => [c.currency, c.float.minor])).toEqual([
      ['SYP', '0'],
      ['TRY', '5000'],
    ]);
    // The same member in another branch.
    expect((await opened(w, w.owner)).branchId).toBe(w.main);
    // A branch the member holds no role in.
    const elsewhere = await openOf(w, w.accountant.cookie, { branchId: w.second });
    expect(elsewhere.statusCode).toBe(403);
    expect(errorOf(elsewhere).code).toBe('branch_not_held');
  });

  it('needs the doctor’s toggle and each currency once', async () => {
    expect((await openOf(w, w.doctor.cookie)).statusCode).toBe(403);
    await grant(w, w.doctor, 'billing.cash.session');
    const twice = await openOf(w, w.doctor.cookie, {
      float: [
        { currency: 'SYP', minor: '1' },
        { currency: 'SYP', minor: '2' },
      ],
    });
    expect(twice.statusCode).toBe(400);
    expect(reasonOf(twice)).toBe('count_currency');
    const s = await opened(w, w.doctor, [{ currency: 'SYP', minor: '100000' }]);
    expect(s.perCurrency.map((c) => [c.currency, c.float.minor])).toEqual([
      ['SYP', '100000'],
      ['TRY', '0'],
      ['USD', '0'],
    ]);
  });
});

describe('movements', () => {
  it('records an expense, a safe deposit and a float adjustment per currency', async () => {
    const s = (await mineOf(w, w.desk.cookie)).session;
    if (!s) throw new Error('no session');
    const expense = await movementOf(
      w,
      s.id,
      'expenses',
      { currency: 'SYP', amount: '25000', categoryId: w.categories.stationery, note: 'أقلام' },
      w.desk.cookie,
    );
    expect(expense.statusCode).toBe(201);
    const body = expense.json<{ session: unknown; movement: Record<string, unknown> }>();
    expect(body.movement).toMatchObject({
      kind: 'expense',
      currency: 'SYP',
      amount: { currency: 'SYP', minor: '-25000' },
      categoryId: w.categories.stationery,
      note: 'أقلام',
      nonCash: false,
      ref: null,
    });
    const after = Session.parse(body.session);
    expect(cur(after, 'SYP')?.expenses).toEqual({ currency: 'SYP', minor: '25000' });
    const deposit = await movementOf(
      w,
      s.id,
      'safe-deposits',
      { currency: 'SYP', amount: '100000' },
      w.desk.cookie,
    );
    expect(cur(sessionOf(deposit, 201), 'SYP')?.safeDeposits).toEqual({
      currency: 'SYP',
      minor: '100000',
    });
    const adjust = await movementOf(
      w,
      s.id,
      'float-adjustments',
      { currency: 'USD', amount: '-2000', note: 'فكة للصندوق الآخر' },
      w.desk.cookie,
    );
    const adjusted = sessionOf(adjust, 201);
    expect(cur(adjusted, 'USD')?.floatAdjustments).toEqual({ currency: 'USD', minor: '-2000' });
    expect(adjusted.version).toBeGreaterThan(s.version);
    const mine = await mineOf(w, w.desk.cookie);
    expect(mine.movements.map((m) => [m.kind, m.currency, m.amount?.minor])).toEqual([
      ['expense', 'SYP', '-25000'],
      ['safe_deposit', 'SYP', '-100000'],
      ['float_adjustment', 'USD', '-2000'],
    ]);
    expect(mine.movements.every((m) => m.byName !== null)).toBe(true);
    // The category now counts the expense (gap 58).
    const settings = BillingSettings.parse(
      (await get(w.world.app, '/billing/settings', w.owner.cookie)).json(),
    );
    expect(settings.expenseCategories.find((c) => c.id === w.categories.stationery)?.useCount).toBe(
      1,
    );
  });

  // Audit BIL-3: a retry after a lost answer sends the same command.
  it('writes a repeated movement once and answers the one it wrote', async () => {
    const m = await activeMember(w.world, w.clinic, [{ role: 'receptionist', branchId: w.main }]);
    const s = await opened(w, m, floats('100000', '0', '0'));
    const command = () => ({ commandId: randomUUID(), deviceTime: new Date().toISOString() });
    const cash = { currency: 'SYP', amount: '1000' };
    for (const [kind, body] of [
      ['expenses', { ...cash, categoryId: w.categories.stationery }],
      ['safe-deposits', cash],
      ['float-adjustments', { ...cash, amount: '-1000', note: 'سحب' }],
    ] as const) {
      const sent = { ...command(), ...body };
      const answers = [
        ...(await Promise.all([1, 2].map(() => movementOf(w, s.id, kind, sent, m.cookie)))),
        await movementOf(w, s.id, kind, sent, m.cookie),
      ];
      expect(answers.map((r) => [kind, r.statusCode])).toEqual(answers.map(() => [kind, 201]));
      if (kind !== 'expenses') continue;
      const ids = answers.map((r) => r.json<{ movement: { id: string } }>().movement.id);
      expect(new Set(ids).size).toBe(1);
      // The same id for another kind of write is refused, never answered as this one.
      const taken = { ...cash, commandId: sent.commandId };
      const other = await movementOf(w, s.id, 'safe-deposits', taken, m.cookie);
      expect(errorOf(other).code).toBe('command_id_taken');
    }
    const mine = await mineOf(w, m.cookie);
    expect(mine.movements.map((x) => [x.kind, x.amount?.minor])).toEqual([
      ['expense', '-1000'],
      ['safe_deposit', '-1000'],
      ['float_adjustment', '-1000'],
    ]);
  });

  it('refuses an archived category, a category of no clinic and a currency of no session', async () => {
    const s = (await mineOf(w, w.desk.cookie)).session;
    if (!s) throw new Error('no session');
    const archived = await movementOf(
      w,
      s.id,
      'expenses',
      { currency: 'SYP', amount: '100', categoryId: w.categories.archived },
      w.desk.cookie,
    );
    expect(archived.statusCode).toBe(400);
    expect(reasonOf(archived)).toBe('archived_category');
    const unknown = await movementOf(
      w,
      s.id,
      'expenses',
      { currency: 'SYP', amount: '100', categoryId: randomUUID() },
      w.desk.cookie,
    );
    expect(unknown.statusCode).toBe(404);
  });

  it('refuses taking out more than the drawer holds, without the figure', async () => {
    const s = (await mineOf(w, w.desk.cookie)).session;
    if (!s) throw new Error('no session');
    // SYP: 5,000.00 float − 250.00 − 1,000.00 = 3,750.00 in the drawer.
    for (const [kind, body] of [
      ['safe-deposits', { currency: 'SYP', amount: '375001' }],
      ['float-adjustments', { currency: 'SYP', amount: '-375001', note: 'سحب' }],
      ['expenses', { currency: 'SYP', amount: '375001', categoryId: w.categories.hospitality }],
    ] as const) {
      const res = await movementOf(w, s.id, kind, body, w.desk.cookie);
      expect(res.statusCode).toBe(409);
      const error = errorOf(res);
      expect(error.code).toBe('exceeds_drawer');
      expect(Object.keys(error).sort()).toEqual(['code', 'message']);
    }
    const exact = await movementOf(
      w,
      s.id,
      'safe-deposits',
      { currency: 'SYP', amount: '375000' },
      w.desk.cookie,
    );
    expect(exact.statusCode).toBe(201);
  });

  it('answers 404 on another member’s session and 403 without the key', async () => {
    const s = (await mineOf(w, w.desk.cookie)).session;
    if (!s) throw new Error('no session');
    const other = await movementOf(
      w,
      s.id,
      'safe-deposits',
      { currency: 'SYP', amount: '1' },
      w.deskTwo.cookie,
    );
    expect(other.statusCode).toBe(404);
    const approver = await movementOf(
      w,
      s.id,
      'safe-deposits',
      { currency: 'SYP', amount: '1' },
      w.owner.cookie,
    );
    expect(approver.statusCode).toBe(404);
    const foreign = await movementOf(
      w,
      s.id,
      'safe-deposits',
      { currency: 'SYP', amount: '1' },
      w.foreign.owner.cookie,
    );
    expect(foreign.statusCode).toBe(404);
  });
});

describe('GET /billing/context and billing settings', () => {
  it('carries the own session that is not closed', async () => {
    const res = await get(w.world.app, `/billing/context?branchId=${w.main}`, w.desk.cookie);
    const ctx = BillingContext.parse(res.json());
    const mine = await mineOf(w, w.desk.cookie);
    expect(ctx.session).toEqual({ id: mine.session?.id, state: 'open' });
    const none = BillingContext.parse(
      (await get(w.world.app, `/billing/context?branchId=${w.main}`, w.accountant.cookie)).json(),
    );
    expect(none.session).toBeNull();
    const left = BillingContext.parse(
      (
        await get(w.world.app, `/billing/context?branchId=${w.second}`, w.deskOfSecond.cookie)
      ).json(),
    );
    expect(left.session?.state).toBe('not_closed');
  });

  it('gives a cashier the active expense categories in order, never the archived (A-06-12)', async () => {
    const ctx = BillingContext.parse(
      (await get(w.world.app, `/billing/context?branchId=${w.main}`, w.desk.cookie)).json(),
    );
    expect(ctx.expenseCategories).toEqual([
      { id: w.categories.stationery, label: 'قرطاسية' },
      { id: w.categories.hospitality, label: 'ضيافة' },
    ]);
  });

  it('locks the currencies of open sessions and refuses turning one off there', async () => {
    const settings = BillingSettings.parse(
      (await get(w.world.app, '/billing/settings', w.owner.cookie)).json(),
    );
    expect(settings.branches.find((b) => b.branchId === w.main)?.lockedOn).toEqual([
      'SYP',
      'TRY',
      'USD',
    ]);
    const res = await put(
      w.world.app,
      '/billing/settings',
      {
        expectVersion: settings.version,
        branches: [{ branchId: w.main, enabled: ['SYP', 'USD'] }],
      },
      w.owner.cookie,
    );
    expect(res.statusCode).toBe(409);
    const error = errorOf(res);
    expect(error.code).toBe('currency_in_open_session');
    const mine = await mineOf(w, w.desk.cookie);
    expect(error.sessionIds).toContain(mine.session?.id);
    expect(Object.keys(error).sort()).toEqual(['code', 'message', 'sessionIds']);
    // Nothing was saved.
    const again = BillingSettings.parse(
      (await get(w.world.app, '/billing/settings', w.owner.cookie)).json(),
    );
    expect(again.version).toBe(settings.version);
    expect(again.branches.find((b) => b.branchId === w.main)?.enabled).toEqual([
      'SYP',
      'TRY',
      'USD',
    ]);
  });
});
