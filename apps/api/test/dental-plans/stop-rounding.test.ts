// Spec B-02b criterion 18 (slice B-02-07, OD-344): what was paid above what stays, when no note makes
// it. The smallest note of the Syrian pound is 10.00.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { creditSum, movementsOfKind } from '../billing/credit-support.ts';
import { openSession } from '../billing/payments-support.ts';
import {
  agreed,
  type ChargeWorld,
  chargeWorld,
  invoiceNow,
  payIn,
  previewStop,
  scheduleOf,
  stopCharged,
  WEEK,
} from './charge-support.ts';
import { made, mouthWith, offered, planned, said, saved } from './support.ts';

let w: ChargeWorld;
beforeAll(async () => {
  w = await chargeWorld(2030_04_13);
  await openSession(w.money, w.accountant);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

/** A root canal of 3,000.00 and an extraction of 796.00 agreed on; `paid`, then the first stopped. */
async function rootStopped(paid: string) {
  const [root, out] = [planned('root_canal', 36), planned('extracted', 38)];
  const patientId = await mouthWith(w, [root, out]);
  const me = w.dentist.cookie;
  const of = { phase: 0, choice: null };
  const items = [
    { ...of, id: randomUUID(), serviceId: w.service.root_molar, recordIds: [root.recordId] },
    { ...of, id: randomUUID(), serviceId: w.service.extraction, recordIds: [out.recordId] },
  ].map((i, n) => ({ ...i, discount: n === 0 ? null : { kind: 'amount', value: '400' } }));
  const draft = await saved(w, me, await made(w, me, patientId, []), { items });
  const offer = await offered(w, me, draft, WEEK);
  const ids = offer.items.map((i) => i.id);
  const plan = await said(
    w,
    me,
    offer,
    ids.map((id) => [id, 'yes'] as const),
  );
  const [inv] = await agreed(w, plan, ids, [scheduleOf('SYP', '379600')]);
  await payIn(w, inv?.id ?? '', 'SYP', paid, w.accountant.cookie);
  const itemIds = [ids[0] ?? ''];
  const before = await previewStop(w, plan.id, itemIds);
  const body = { itemIds, excessAs: 'refund' };
  const { receipts, reductions } = await stopCharged(w, plan.id, before, body);
  const cash = await movementsOfKind(receipts[0]?.id ?? '', 'refund');
  const now = await invoiceNow(w, inv?.id ?? '');
  return {
    excess: before.parts[0]?.excess.minor,
    given: reductions[0]?.excess,
    cash: cash.map((m) => [m.currency, m.amountMinor]),
    credit: await creditSum(patientId),
    left: [now.state, now.totals.paid.minor, now.totals.balance.minor],
  };
}

describe('cash back that no note makes', () => {
  it('leaves the drawer down to the note; the rest is the rounding of the refund', async () => {
    const { excess, given, cash, credit, left } = await rootStopped('90000');
    expect(excess).toBe('10400');
    expect(given).toMatchObject({ as: 'refund', amount: { minor: '10400' } });
    expect(cash).toEqual([['SYP', -10000n]]);
    expect(credit).toBe(0n);
    expect(left).toEqual(['paid', '79600', '0']);
  });

  it('is the patient’s credit when it is less than one', async () => {
    const { excess, given, cash, credit, left } = await rootStopped('80000');
    expect(excess).toBe('400');
    expect(given).toMatchObject({ as: 'credit', amount: { minor: '400' } });
    expect(cash).toEqual([]);
    expect(credit).toBeGreaterThan(0n);
    expect(left).toEqual(['paid', '79600', '0']);
  });
});
