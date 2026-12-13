// Spec A-06 criteria 24, 46, 49, 33 (slice A-06-05; contract rows «صندوقي» Blind count, Awaiting
// approval, Approve or send back; the `billing.session` signal):
// * blind: before the count the own cashier never sees the expected balance (mine, context, the
//   count's absence), nor the amounts of sales and refunds, only how many (OD-197); an approver
//   sees everything;
// * the count by amount or by notes, every currency of the session once; saved once
//   (`already_counted`, a replay of its command answers the same); expected and difference per
//   currency, never netted (+20 TRY and −20 USD stay two differences);
// * a difference exactly at the threshold (two cash units) is not over it, one minor unit more is;
//   over it the session awaits approval and takes no movement;
// * approve or send back with a note (`billing.cash.approve`), never on one's own session
//   (`own_session`); `not_awaiting` otherwise; a recount clears the count and hides expected
//   again;
// * one audit row per open, close, approval and send-back with codes and ids only; a signal per
//   change with ids and the version only.
import { randomUUID } from 'node:crypto';
import { BillingContext, BillingSessionSignal, type Session } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  amounts,
  approveOf,
  countOf,
  cur,
  dayBody,
  dayOf,
  errorOf,
  floats,
  get,
  grant,
  mineOf,
  movementOf,
  opened,
  reasonOf,
  recountOf,
  type SessionWorld,
  sale,
  sessionAudit,
  sessionOf,
  sessionSignals,
  sessionWorld,
} from './sessions-support.ts';

let w: SessionWorld;
let s: Session;

beforeAll(async () => {
  w = await sessionWorld(2026_12_82);
  await grant(w, w.accountant, 'billing.cash.session');
  s = await opened(w, w.desk, floats('500000', '10000', '10000'));
  await sale(w, s, w.owner, 'sale', 'SYP', 150000n);
  await sale(w, s, w.owner, 'refund', 'SYP', 20000n);
  await sale(w, s, w.owner, 'sale', 'SYP', 90000n, true);
  const expense = await movementOf(
    w,
    s.id,
    'expenses',
    { currency: 'SYP', amount: '5000', categoryId: w.categories.stationery },
    w.desk.cookie,
  );
  if (expense.statusCode !== 201) throw new Error(`expense: ${expense.body}`);
}, 300_000);

afterAll(async () => {
  await w.world.app.app.close();
});

const sessionIn = async (cookie: string, id: string) =>
  dayBody(await dayOf(w, cookie, w.main)).sessions.find((x) => x.id === id);

describe('before the count (gap 30, OD-197)', () => {
  it('shows the own cashier counts, never the expected balance or sale amounts', async () => {
    const mine = await mineOf(w, w.desk.cookie);
    const syp = mine.session && cur(mine.session, 'SYP');
    expect(syp).toMatchObject({
      float: { currency: 'SYP', minor: '500000' },
      expenses: { currency: 'SYP', minor: '5000' },
      saleCount: 2,
      refundCount: 1,
      counted: null,
    });
    for (const hidden of ['expected', 'difference', 'overThreshold', 'sales', 'refunds']) {
      expect(syp).not.toHaveProperty(hidden);
    }
    expect(mine.session).not.toHaveProperty('nonCash');
    const kinds = mine.movements.map((m) => [m.kind, m.amount?.minor ?? null]);
    expect(kinds).toEqual([
      ['sale', null],
      ['refund', null],
      ['sale', null],
      ['expense', '-5000'],
    ]);
    const ctx = BillingContext.parse(
      (await get(w.world.app, `/billing/context?branchId=${w.main}`, w.desk.cookie)).json(),
    );
    expect(ctx.session).toEqual({ id: s.id, state: 'open' });
  });

  it('shows an approver the expected balance, the amounts and the non-cash lines', async () => {
    const seen = await sessionIn(w.accountant.cookie, s.id);
    expect(seen && cur(seen, 'SYP')).toMatchObject({
      sales: { currency: 'SYP', minor: '150000' },
      refunds: { currency: 'SYP', minor: '20000' },
      expected: { currency: 'SYP', minor: '625000' },
      counted: null,
    });
    expect(seen?.nonCash).toEqual({ currency: 'SYP', minor: '90000' });
    expect(seen && cur(seen, 'TRY')?.expected).toEqual({ currency: 'TRY', minor: '10000' });
  });
});

describe('POST /billing/sessions/:id/count', () => {
  it('refuses a count missing a currency, naming one twice, or with an unknown note', async () => {
    const missing = await countOf(w, s.id, amounts('1', '1', '1').slice(0, 2), w.desk.cookie);
    expect(missing.statusCode).toBe(400);
    expect(reasonOf(missing)).toBe('count_currency');
    const twice = await countOf(
      w,
      s.id,
      [...amounts('1', '1', '1'), { currency: 'SYP', amount: '1' }],
      w.desk.cookie,
    );
    expect(twice.statusCode).toBe(400);
    expect(reasonOf(twice)).toBe('count_currency');
    const both = await countOf(
      w,
      s.id,
      [{ currency: 'SYP', amount: '1', notes: [] }, ...amounts('1', '1', '1').slice(1)],
      w.desk.cookie,
    );
    expect(both.statusCode).toBe(400);
    const note = await countOf(
      w,
      s.id,
      [
        { currency: 'SYP', notes: [{ note: '1000', quantity: 1 }] },
        ...amounts('1', '1', '1').slice(1),
      ],
      w.desk.cookie,
    );
    expect(note.statusCode).toBe(400);
    expect(reasonOf(note)).toBe('note_value');
    expect((await mineOf(w, w.desk.cookie)).session?.countedAt).toBeNull();
  });

  it('answers 404 to another member, and the session stays uncounted', async () => {
    const other = await countOf(w, s.id, amounts('1', '1', '1'), w.accountant.cookie);
    expect(other.statusCode).toBe(404);
  });

  it('saves the count by notes, then shows expected and the differences per currency, never netted', async () => {
    const commandId = randomUUID();
    const counts = [
      {
        currency: 'SYP',
        notes: [
          { note: '500', quantity: 12 },
          { note: '200', quantity: 1 },
          { note: '50', quantity: 1 },
        ],
      },
      { currency: 'TRY', amount: '12000' },
      { currency: 'USD', amount: '8000' },
    ];
    const res = await countOf(w, s.id, counts, w.desk.cookie, commandId);
    const counted = sessionOf(res);
    expect(counted.state).toBe('awaiting_approval');
    expect(counted.countedAt).not.toBeNull();
    expect(cur(counted, 'SYP')).toMatchObject({
      sales: { currency: 'SYP', minor: '150000' },
      refunds: { currency: 'SYP', minor: '20000' },
      expected: { currency: 'SYP', minor: '625000' },
      counted: { currency: 'SYP', minor: '625000' },
      difference: { currency: 'SYP', minor: '0' },
      overThreshold: false,
    });
    expect(cur(counted, 'TRY')).toMatchObject({
      counted: { currency: 'TRY', minor: '12000' },
      difference: { currency: 'TRY', minor: '2000' },
      overThreshold: true,
    });
    expect(cur(counted, 'USD')).toMatchObject({
      counted: { currency: 'USD', minor: '8000' },
      difference: { currency: 'USD', minor: '-2000' },
      overThreshold: true,
    });
    expect(counted.nonCash).toEqual({ currency: 'SYP', minor: '90000' });
    // A replay of the same command answers the same; another count is refused.
    const replay = sessionOf(await countOf(w, s.id, counts, w.desk.cookie, commandId));
    expect(replay.countedAt).toBe(counted.countedAt);
    const again = await countOf(w, s.id, amounts('625000', '10000', '10000'), w.desk.cookie);
    expect(again.statusCode).toBe(409);
    expect(errorOf(again).code).toBe('already_counted');
  });

  it('awaits approval: no movement, the state on mine and the context', async () => {
    const deposit = await movementOf(
      w,
      s.id,
      'safe-deposits',
      { currency: 'SYP', amount: '100' },
      w.desk.cookie,
    );
    expect(deposit.statusCode).toBe(409);
    expect(errorOf(deposit).code).toBe('session_not_open');
    const mine = await mineOf(w, w.desk.cookie);
    expect(mine.session?.state).toBe('awaiting_approval');
    expect(mine.movements.find((m) => m.kind === 'sale')?.amount).toEqual({
      currency: 'SYP',
      minor: '150000',
    });
    const ctx = BillingContext.parse(
      (await get(w.world.app, `/billing/context?branchId=${w.main}`, w.desk.cookie)).json(),
    );
    expect(ctx.session).toEqual({ id: s.id, state: 'awaiting_approval' });
  });
});

describe('the threshold per currency', () => {
  it('is not over at exactly two cash units, and over at one minor unit more', async () => {
    const at = await opened(w, w.deskTwo, floats('0', '10000', '0'));
    const exact = sessionOf(await countOf(w, at.id, amounts('0', '9000', '0'), w.deskTwo.cookie));
    expect(cur(exact, 'TRY')).toMatchObject({
      difference: { currency: 'TRY', minor: '-1000' },
      overThreshold: false,
    });
    expect(exact.state).toBe('closed');
    expect(exact.closedAt).not.toBeNull();
    const above = await opened(w, w.deskTwo, floats('0', '10000', '0'));
    const over = sessionOf(await countOf(w, above.id, amounts('0', '8999', '0'), w.deskTwo.cookie));
    expect(cur(over, 'TRY')).toMatchObject({
      difference: { currency: 'TRY', minor: '-1001' },
      overThreshold: true,
    });
    expect(over.state).toBe('awaiting_approval');
  });
});

describe('approve and send back', () => {
  it('refuses a member without the key and an approver’s own session', async () => {
    const desk = await approveOf(w, s.id, w.deskTwo.cookie);
    expect(desk.statusCode).toBe(403);
    const own = await opened(w, w.accountant, floats('0', '0', '10000'));
    const awaiting = sessionOf(
      await countOf(w, own.id, amounts('0', '0', '0'), w.accountant.cookie),
    );
    expect(awaiting.state).toBe('awaiting_approval');
    const self = await approveOf(w, own.id, w.accountant.cookie);
    expect(self.statusCode).toBe(403);
    expect(errorOf(self).code).toBe('own_session');
    const selfBack = await recountOf(w, own.id, w.accountant.cookie);
    expect(errorOf(selfBack).code).toBe('own_session');
    const byOwner = sessionOf(await approveOf(w, own.id, w.owner.cookie, 'عجز مبرر'));
    expect(byOwner.state).toBe('closed');
    expect(byOwner.approval).toMatchObject({ note: 'عجز مبرر' });
    expect(byOwner.approval?.byName).not.toBeNull();
  });

  it('sends a session back: the count is cleared and expected hidden again', async () => {
    const back = sessionOf(await recountOf(w, s.id, w.accountant.cookie));
    expect(back.state).toBe('counting');
    expect(back.countedAt).toBeNull();
    expect(cur(back, 'TRY')?.counted).toBeNull();
    const mine = await mineOf(w, w.desk.cookie);
    expect(mine.session?.state).toBe('counting');
    expect(mine.session && cur(mine.session, 'SYP')).not.toHaveProperty('expected');
    expect(mine.movements.find((m) => m.kind === 'sale')).not.toHaveProperty('amount');
    const ctx = BillingContext.parse(
      (await get(w.world.app, `/billing/context?branchId=${w.main}`, w.desk.cookie)).json(),
    );
    expect(ctx.session).toEqual({ id: s.id, state: 'counting' });
    // A counting session still takes no movement, and counts again.
    const deposit = await movementOf(
      w,
      s.id,
      'safe-deposits',
      { currency: 'SYP', amount: '100' },
      w.desk.cookie,
    );
    expect(errorOf(deposit).code).toBe('session_not_open');
    const recounted = sessionOf(
      await countOf(w, s.id, amounts('625000', '10000', '10000'), w.desk.cookie),
    );
    expect(recounted.state).toBe('closed');
    expect(recounted.approval).toBeNull();
  });

  it('answers not_awaiting once closed', async () => {
    const approve = await approveOf(w, s.id, w.accountant.cookie);
    expect(approve.statusCode).toBe(409);
    expect(errorOf(approve).code).toBe('not_awaiting');
    const back = await recountOf(w, s.id, w.accountant.cookie);
    expect(errorOf(back).code).toBe('not_awaiting');
  });

  it('approves another member’s difference with a note', async () => {
    const mine = await mineOf(w, w.deskTwo.cookie);
    const waiting = mine.session;
    expect(waiting?.state).toBe('awaiting_approval');
    if (!waiting) throw new Error('no session');
    const res = await approveOf(w, waiting.id, w.accountant.cookie, 'فرق صغير');
    const closed = sessionOf(res);
    expect(closed).toMatchObject({ state: 'closed', approval: { note: 'فرق صغير' } });
    expect(closed.closedAt).not.toBeNull();
    expect(closed.version).toBeGreaterThan(waiting.version);
    // The note is required.
    const empty = await approveOf(w, waiting.id, w.accountant.cookie, ' ');
    expect(empty.statusCode).toBe(400);
  });
});

describe('audit and signals (criteria 33, 49)', () => {
  it('writes one row per open, close, approval and send-back, codes and ids only', async () => {
    const rows = (await sessionAudit(w.clinic.clinicId)).filter((r) => r.targetId === s.id);
    expect(rows.map((r) => [r.event, r.data])).toEqual([
      ['billing.session_opened', { branchId: w.main, currencies: ['SYP', 'TRY', 'USD'] }],
      ['billing.session_closed', { state: 'awaiting_approval', over: ['TRY', 'USD'] }],
      ['billing.close_sent_back', { over: ['TRY', 'USD'] }],
      ['billing.session_closed', { state: 'closed', over: [] }],
    ]);
    const all = await sessionAudit(w.clinic.clinicId);
    expect(all.filter((r) => r.event === 'billing.close_approved')).toHaveLength(2);
    for (const r of all) {
      const text = JSON.stringify(r.data);
      expect(text).not.toMatch(/فرق|عجز|مراجعة|625000/);
      expect(r.actorId).not.toBeNull();
    }
  });

  it('signals each change with the session’s id and version only', async () => {
    const signals = (await sessionSignals(w.clinic.clinicId)).filter(
      (p) => p['sessionId'] === s.id,
    );
    expect(signals.length).toBeGreaterThanOrEqual(4);
    for (const p of signals) expect(BillingSessionSignal.parse(p)).toEqual(p);
    const versions = signals.map((p) => p['version'] as number);
    expect(new Set(versions).size).toBe(versions.length);
  });
});
