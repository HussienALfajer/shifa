// Who may pay a doctor, and what the payer is told (spec A-12 criteria 21, 22; slice A-12-03 and its
// security review): 44.00 USD due to doctor A, 10.00 of it paid from the accountant's drawer.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PermissionCheck } from '../../src/access/index.ts';
import {
  openSession,
  type PaymentWorld,
  paymentWorld,
  setKey,
} from '../billing/payments-support.ts';
import { supportTabOn } from '../patients/reads-support.ts';
import type { Member } from '../queue/support.ts';
import {
  approve,
  joinedIn,
  listOf,
  PREV,
  payDoctor,
  previewed,
  previewPayout,
  refused,
  reversePayout,
  ruled,
  statement,
  statementOf,
  usd,
  worked,
} from './statements-support.ts';

const outside = { source: 'outside', note: 'حوالة' };
const inUsd = { currency: 'USD', rateId: null, amount: '100' };

let w: PaymentWorld;
let a: Member;
let taken: string;

beforeAll(async () => {
  w = await paymentWorld(2027_12_11);
  a = w.doctor;
  await openSession(w, w.accountant);
  for (const m of [a, w.otherDoctor]) await joinedIn(m, PREV);
  await ruled(w, a, { from: `${PREV}-01`, pct: '40' });
  await worked(w, '09:00', {
    doctor: a,
    lines: [{ serviceId: w.services.implant, quantity: 3 }],
    paid: [{ on: `${PREV}-04`, currency: 'USD', amount: '11000' }],
  });
  statement(await approve(w, a, PREV, '4400'));
  const body = { ...inUsd, expectVersion: 1, source: 'drawer', amount: '1000' };
  const s = statement(await payDoctor(w, a, PREV, body), 201);
  taken = s.payouts?.[0]?.id ?? '';
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const paidSoFar = async () => (await statementOf(w, a, PREV)).paid;

describe('who may pay', () => {
  it('nobody pays themselves unless they are an owner', async () => {
    const pay = (m: Member) =>
      payDoctor(w, m, PREV, { ...inUsd, expectVersion: 2, ...outside }, a.cookie);
    await setKey(w, a, 'commissions.pay', true);
    expect(refused(await pay(a))).toMatchObject({ status: 403, code: 'own_statement' });
    // Nor another's: every answer is a statement, which they may not read.
    expect(refused(await pay(w.otherDoctor)).code).toBe('forbidden');
    expect(refused(await reversePayout(w, taken, {}, a.cookie)).code).toBe('own_statement');
  });

  it('the switch alone reads no statement, not even by a stale payment', async () => {
    const desk = w.desk.cookie;
    await setKey(w, w.desk, 'commissions.pay', true);
    const all = { source: 'outside', currency: 'USD', all: true };
    for (const res of [
      await payDoctor(w, a, PREV, { ...inUsd, expectVersion: 0, ...outside }, desk),
      await previewPayout(w, a, PREV, all, desk),
      await reversePayout(w, taken, {}, desk),
    ]) {
      expect(refused(res)).toMatchObject({ status: 403, code: 'forbidden' });
      expect(refused(res)).not.toHaveProperty('statement');
    }
  });

  it('a drawer left open by a member no longer a cashier pays nothing', async () => {
    await setKey(w, w.accountant, 'billing.cash.session', false);
    const body = { ...inUsd, expectVersion: 2, source: 'drawer' };
    expect(refused(await payDoctor(w, a, PREV, body)).status).toBe(403);
    expect(refused(await reversePayout(w, taken)).status).toBe(403);
    expect(await paidSoFar()).toEqual(usd('1000'));
    await setKey(w, w.accountant, 'billing.cash.session', true);
  });
});

describe('what the payer is told', () => {
  it('who counts the drawer blind is not told what it holds', async () => {
    const of = async (currency: string) =>
      previewPayout(w, a, PREV, { source: 'drawer', currency, all: true });
    expect(previewed(await of('USD')).drawerHolds).toEqual(usd('9000'));
    const check = w.day.world.app.app.get(PermissionCheck);
    const holdsIn = check.holdsIn.bind(check);
    const spy = vi
      .spyOn(check, 'holdsIn')
      .mockImplementation((p, key, b) => key !== 'billing.cash.approve' && holdsIn(p, key, b));
    try {
      expect(previewed(await of('USD')).drawerHolds).toBeNull();
      const short = refused(await of('TRY'));
      expect(short.code).toBe('drawer_short');
      expect(short).not.toHaveProperty('holds');
    } finally {
      spy.mockRestore();
    }
  });

  it('a support session reads the statements without what was paid, and pays nothing', async () => {
    const { tab } = await supportTabOn(w.day.world, w.day.clinic);
    expect(await statementOf(w, a, PREV, tab)).toMatchObject({
      state: 'approved',
      share: usd('4400'),
      paid: null,
      remaining: null,
      payouts: null,
      allowed: [],
      version: 1,
    });
    expect((await listOf(w, PREV, tab)).totals).toMatchObject({ paid: null, remaining: null });
    const body = { source: 'outside', currency: 'USD', all: true };
    expect(refused(await previewPayout(w, a, PREV, body, tab)).code).toBe('support_read_only');
  });
});
