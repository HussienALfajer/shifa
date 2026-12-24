// Spec A-06 criteria 25, 26, 46, 49 (slice A-06-05; contract rows «الصناديق» The day, Left open,
// Remind the cashier, Support; «صندوقي» My session's `lastClose`; the Z report data):
// * the branch day per currency: the counted sessions' expected, counted and difference, what the
//   uncounted ones hold now and the safe deposits, never netted; on today, a session left open on
//   an earlier day comes too, as «لم يُغلق»; a branch not the member's answers 404; a support
//   session reads and never writes;
// * remind: only a session left open (409 `not_not_closed`), stored and signalled, shown on the
//   cashier's «صندوقي»;
// * the Z report of a counted session for 80 mm and A4 against a hand-computed session, with the
//   approval and its currencies; 409 `not_closed` before the count; another cashier 404;
// * the last close pre-fills the next float (improvement 17).
import { BillingSessionSignal, type Session } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { supportTabOn } from '../patients/reads-support.ts';
import {
  amounts,
  approveOf,
  countOf,
  dayBody,
  dayOf,
  errorOf,
  floats,
  leftOpen,
  mineOf,
  movementOf,
  opened,
  remindOf,
  type SessionWorld,
  sale,
  sessionOf,
  sessionSignals,
  sessionWorld,
  zBody,
  zReportOf,
} from './sessions-support.ts';

let w: SessionWorld;
/** The second branch's day: s1 counted and closed, s2 open today, s3 left open yesterday. */
let s1: Session;
let s2: Session;
let s3: string;

beforeAll(async () => {
  w = await sessionWorld(2026_12_83);
  s1 = await opened(w, w.deskOfSecond, floats('100000', '0', '1000'), w.second);
  await sale(w, s1, w.owner, 'sale', 'SYP', 50000n);
  const deposit = await movementOf(
    w,
    s1.id,
    'safe-deposits',
    { currency: 'SYP', amount: '30000' },
    w.deskOfSecond.cookie,
  );
  if (deposit.statusCode !== 201) throw new Error(`deposit: ${deposit.body}`);
  s1 = sessionOf(await countOf(w, s1.id, amounts('120000', '500', '900'), w.deskOfSecond.cookie));
  s2 = await opened(w, w.owner, floats('20000', '0', '0'), w.second);
  await sale(w, s2, w.owner, 'sale', 'SYP', 10000n);
  s3 = await leftOpen(w, w.deskAll, w.second);
}, 300_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const money = (currency: string, minor: string) => ({ currency, minor });

describe('GET /billing/sessions', () => {
  it('answers the day per currency, never netted, with every session’s expected', async () => {
    const day = dayBody(await dayOf(w, w.owner.cookie, w.second));
    expect(day).toMatchObject({ branchId: w.second, date: w.today, timeZone: w.zone });
    expect(day.day).toEqual([
      {
        currency: 'SYP',
        closedExpected: money('SYP', '120000'),
        counted: money('SYP', '120000'),
        difference: money('SYP', '0'),
        openNow: money('SYP', '130000'),
        safeDeposits: money('SYP', '30000'),
        closedCount: 1,
        sessionCount: 3,
        late: money('SYP', '0'),
      },
      {
        currency: 'TRY',
        closedExpected: money('TRY', '0'),
        counted: money('TRY', '500'),
        difference: money('TRY', '500'),
        openNow: money('TRY', '100000'),
        safeDeposits: money('TRY', '0'),
        closedCount: 1,
        sessionCount: 3,
        late: money('TRY', '0'),
      },
      {
        currency: 'USD',
        closedExpected: money('USD', '1000'),
        counted: money('USD', '900'),
        difference: money('USD', '-100'),
        openNow: money('USD', '100000'),
        safeDeposits: money('USD', '0'),
        closedCount: 1,
        sessionCount: 3,
        late: money('USD', '0'),
      },
    ]);
    expect(day.roundingTotal).toEqual(money('USD', '0'));
    expect(day.nonCash).toEqual(money('SYP', '0'));
    const byId = new Map(day.sessions.map((x) => [x.id, x]));
    expect(byId.get(s1.id)?.state).toBe('closed');
    expect(byId.get(s2.id)?.state).toBe('open');
    expect(byId.get(s2.id)?.perCurrency[0]?.expected).toEqual(money('SYP', '30000'));
    expect(byId.get(s3)).toMatchObject({ state: 'not_closed', branchDay: w.yesterday });
  });

  it('answers an earlier day with the sessions opened then', async () => {
    const day = dayBody(await dayOf(w, w.owner.cookie, w.second, w.yesterday));
    expect(day.sessions.map((x) => [x.id, x.state])).toEqual([[s3, 'not_closed']]);
    expect(day.day[0]).toMatchObject({ closedCount: 0, sessionCount: 1 });
  });

  it('refuses a future date, a branch not the member’s, and a member without the key', async () => {
    const tomorrow = new Date(`${w.today}T00:00:00Z`);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const future = await dayOf(w, w.owner.cookie, w.second, tomorrow.toISOString().slice(0, 10));
    expect(future.statusCode).toBe(400);
    expect((await dayOf(w, w.accountant.cookie, w.second)).statusCode).toBe(404);
    expect((await dayOf(w, w.accountant.cookie, w.main)).statusCode).toBe(200);
    expect((await dayOf(w, w.deskOfSecond.cookie, w.second)).statusCode).toBe(403);
    expect((await dayOf(w, w.foreign.owner.cookie, w.second)).statusCode).toBe(404);
  });

  it('is read only in a support session', async () => {
    const support = await supportTabOn(w.world, w.clinic);
    const day = dayBody(await dayOf(w, support.tab, w.second));
    expect(day.sessions.find((x) => x.id === s1.id)?.perCurrency[0]?.expected).toEqual(
      money('SYP', '120000'),
    );
    const remind = await remindOf(w, s3, support.tab);
    expect(remind.statusCode).toBe(403);
    expect(errorOf(remind).code).toBe('support_read_only');
  });
});

describe('POST /billing/sessions/:id/remind', () => {
  it('reminds the cashier of a session left open: stored, signalled, on «صندوقي»', async () => {
    const res = await remindOf(w, s3, w.owner.cookie);
    expect(res.statusCode).toBe(202);
    const mine = await mineOf(w, w.deskAll.cookie, w.second);
    expect(mine.session).toMatchObject({ id: s3, state: 'not_closed' });
    expect(mine.session?.remindedAt).not.toBeNull();
    const signals = (await sessionSignals(w.clinic.clinicId)).filter((p) => p['sessionId'] === s3);
    expect(signals).toHaveLength(1);
    expect(BillingSessionSignal.parse(signals[0])).toEqual(signals[0]);
  });

  it('answers not_not_closed for a session open today or closed, and 404 outside the branches', async () => {
    for (const id of [s1.id, s2.id]) {
      const res = await remindOf(w, id, w.owner.cookie);
      expect(res.statusCode).toBe(409);
      expect(errorOf(res).code).toBe('not_not_closed');
    }
    expect((await remindOf(w, s3, w.accountant.cookie)).statusCode).toBe(404);
    expect((await remindOf(w, s3, w.deskOfSecond.cookie)).statusCode).toBe(403);
  });
});

describe('GET /billing/sessions/mine', () => {
  it('answers today’s closed session and the last close for the next float', async () => {
    const mine = await mineOf(w, w.deskOfSecond.cookie, w.second);
    expect(mine.session).toMatchObject({ id: s1.id, state: 'closed' });
    expect(mine.lastClose).toMatchObject({
      sessionId: s1.id,
      counted: [money('SYP', '120000'), money('TRY', '500'), money('USD', '900')],
    });
    expect(mine.lastClose?.at).toBe(s1.closedAt);
  });

  it('answers no session for a member who never opened one', async () => {
    const mine = await mineOf(w, w.deskAll.cookie, w.main);
    expect(mine).toEqual({ session: null, movements: [], lastClose: null });
  });
});

describe('GET /billing/sessions/:id/z-report', () => {
  it('prints a counted session per currency, 80 mm and A4', async () => {
    const z = zBody(await zReportOf(w, s1.id, w.deskOfSecond.cookie));
    expect(z).toMatchObject({
      width: '80',
      branchName: 'فرع اعزاز',
      timeZone: w.zone,
      sessionId: s1.id,
      state: 'closed',
      approval: null,
      roundingTotal: money('USD', '0'),
      nonCash: money('SYP', '0'),
      receiptCount: 0,
    });
    expect(z.cashierName).not.toBeNull();
    expect(z.clinicName.length).toBeGreaterThan(0);
    expect(z.perCurrency).toEqual([
      {
        currency: 'SYP',
        float: money('SYP', '100000'),
        sales: money('SYP', '50000'),
        refunds: money('SYP', '0'),
        expenses: money('SYP', '0'),
        safeDeposits: money('SYP', '30000'),
        floatAdjustments: money('SYP', '0'),
        doctorPayouts: money('SYP', '0'),
        expected: money('SYP', '120000'),
        counted: money('SYP', '120000'),
        difference: money('SYP', '0'),
      },
      {
        currency: 'TRY',
        float: money('TRY', '0'),
        sales: money('TRY', '0'),
        refunds: money('TRY', '0'),
        expenses: money('TRY', '0'),
        safeDeposits: money('TRY', '0'),
        floatAdjustments: money('TRY', '0'),
        doctorPayouts: money('TRY', '0'),
        expected: money('TRY', '0'),
        counted: money('TRY', '500'),
        difference: money('TRY', '500'),
      },
      {
        currency: 'USD',
        float: money('USD', '1000'),
        sales: money('USD', '0'),
        refunds: money('USD', '0'),
        expenses: money('USD', '0'),
        safeDeposits: money('USD', '0'),
        floatAdjustments: money('USD', '0'),
        doctorPayouts: money('USD', '0'),
        expected: money('USD', '1000'),
        counted: money('USD', '900'),
        difference: money('USD', '-100'),
      },
    ]);
    expect(z.ratesFooter.find((r) => r.currency === 'SYP')?.receive).toBe('130');
    const a4 = zBody(await zReportOf(w, s1.id, w.owner.cookie, 'a4'));
    expect(a4.width).toBe('a4');
    expect(a4.perCurrency).toEqual(z.perCurrency);
  });

  it('carries the approval and the currencies approved', async () => {
    const s4 = await opened(w, w.deskAll, floats('0', '0', '10000'));
    await countOf(w, s4.id, amounts('0', '0', '0'), w.deskAll.cookie);
    await approveOf(w, s4.id, w.owner.cookie, 'عجز بالدولار');
    const z = zBody(await zReportOf(w, s4.id, w.deskAll.cookie, 'a4'));
    expect(z.approval).toMatchObject({ note: 'عجز بالدولار', currencies: ['USD'] });
    expect(z.approval?.byName).not.toBeNull();
    expect(z.closedAt).not.toBeNull();
  });

  it('answers not_closed before the count and 404 to another cashier', async () => {
    const early = await zReportOf(w, s2.id, w.owner.cookie);
    expect(early.statusCode).toBe(409);
    expect(errorOf(early).code).toBe('not_closed');
    expect((await zReportOf(w, s1.id, w.deskAll.cookie)).statusCode).toBe(404);
    expect((await zReportOf(w, s1.id, w.accountant.cookie)).statusCode).toBe(404);
    expect((await zReportOf(w, s1.id, w.foreign.owner.cookie)).statusCode).toBe(404);
  });
});
