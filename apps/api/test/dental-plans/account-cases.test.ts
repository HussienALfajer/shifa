// Spec B-02b criteria 5, 16, 18, 19, 21 (slice B-02-07), the cases the slice's reviews found: work
// charged in another currency than its offer, units taken back, an invoice of a branch the member does
// not read, a stop in lira, in dollars given back, past an installment's day, or twice on one line.
import { dentalOffer, invoice } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { creditSum, movementsOfKind, shiftPlanBack } from '../billing/credit-support.ts';
import { issueOf, parsed } from '../billing/invoices-support.ts';
import { openSession } from '../billing/payments-support.ts';
import { add, ask, at } from '../clinical/teeth-support.ts';
import type { Member } from '../queue/support.ts';
import { rewritten } from '../reports/reports-support.ts';
import { activeMember } from '../team/support.ts';
import {
  accountNow,
  agreed,
  agreedOne,
  atWork,
  bridgeOf,
  type ChargeWorld,
  chargeWorld,
  ended,
  invoiceNow,
  itemOf,
  itemReviews,
  linesOf,
  onlyInvoice,
  payIn,
  planOfWork,
  previewStop,
  previewStopRaw,
  reviewsFor,
  scheduleOf,
  stopCharged,
} from './charge-support.ts';
import { refusal, setPrice } from './support.ts';

let w: ChargeWorld;
/** Accounting of the first branch alone, and of the second one alone. */
let here: Member;
let beside: Member;
beforeAll(async () => {
  w = await chargeWorld(2030_04_11);
  await openSession(w.money, w.accountant);
  const of = (branchId: string) =>
    activeMember(w.world, w.clinic, [{ role: 'accountant', branchId }]);
  here = await of(w.clinic.branchId);
  beside = await of(w.money.second);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const ROOT = ['root_canal', 36, 'root_molar'] as const;
const OUT = ['extracted', 38, 'extraction'] as const;
const CROWN = ['crown', 16, 'crown_zirconia'] as const;
const METAL = ['crown', 26, 'crown_metal'] as const;
const money = (currency: string, minor: string) => ({ currency, minor });
/** The invoice is one of the second branch. */
const movedTo = (id: string, branchId: string) =>
  rewritten((tx) => tx.update(invoice).set({ branchId }).where(eq(invoice.id, id)));

describe('the account of a plan (criterion 16)', () => {
  it('has work charged after its offer ended in the currency it was charged in', async () => {
    const { plan, patientId, records } = await planOfWork(w, [ROOT, OUT], { yes: 1 });
    // Said yes to, and in the offer: its price holds. The other one was never answered.
    await rewritten((tx) =>
      tx
        .update(dentalOffer)
        .set({ validUntil: '2020-01-01' })
        .where(eq(dentalOffer.planId, plan.id)),
    );
    expect((await setPrice(w, 'extraction', '700', 'USD')).statusCode).toBe(200);
    try {
      const work = await atWork(w, patientId, w.dentist);
      await work.done(records[0] ?? '', 36);
      await work.done(records[1] ?? '', 38);
      const parts = (await accountNow(w, plan.id)).parts.map((p) => [p.currency, p.done.minor]);
      expect(parts).toEqual([
        ['SYP', '300000'],
        ['USD', '700'],
      ]);
    } finally {
      await setPrice(w, 'extraction', '80000');
    }
  });

  it('counts the units that were done, and no more when some are taken back', async () => {
    const { patientId } = await planOfWork(w, [ROOT], { yes: 0 });
    const planning = await atWork(w, patientId, w.dentist);
    const teeth = [14, 24].map((t) => [t, 'abutment'] as const);
    const crowns = teeth.map(([tooth]) => ['crown', tooth, 'crown_zirconia'] as const);
    const { plan, records } = await planOfWork(w, crowns, { patientId });
    await agreed(
      w,
      plan,
      plan.items.map((i) => i.id),
      [scheduleOf('USD', '30000')],
    );
    const done = async () => (await accountNow(w, plan.id)).parts[0]?.done.minor;
    await planning.done(records[0] ?? '', 14);
    await planning.done(records[1] ?? '', 24);
    expect(await done()).toBe('30000');
    await planning.undo(records[1] ?? '', 24);
    expect(await done()).toBe('15000');
  });

  it('names only the invoices the member may read, and its sums stay those of the plan', async () => {
    const { plan, inv } = await agreedOne(w, CROWN, { currency: 'USD', total: '15000' });
    await payIn(w, inv.id, 'USD', '4000');
    const whole = await accountNow(w, plan.id, here.cookie);
    expect(whole.invoices.map((i) => i.id)).toEqual([inv.id]);
    await shiftPlanBack(inv.id, 90);
    await movedTo(inv.id, w.money.second);
    try {
      const { parts, invoices } = await accountNow(w, plan.id, here.cookie);
      expect(invoices).toEqual([]);
      expect(parts).toEqual(whole.parts);
      // Nor does one stop what is on it: the invoice is of a branch where they void none.
      expect(refusal(await previewStopRaw(w, plan.id, [], here.cookie))).toEqual([
        ...[403, 'forbidden'],
      ]);
      expect((await accountNow(w, plan.id, w.owner)).invoices).toHaveLength(1);
    } finally {
      await movedTo(inv.id, w.clinic.branchId);
    }
    expect((await accountNow(w, plan.id, here.cookie)).parts[0]?.overdue).not.toBeNull();
    expect([403, 404]).toContain((await previewStopRaw(w, plan.id, [], beside.cookie)).statusCode);
  });
});

describe('a stop (criteria 17, 18, 19, 21)', () => {
  it('in lira, with what is late now of what stays', async () => {
    expect((await setPrice(w, 'crown_metal', '240000', 'TRY')).statusCode).toBe(200);
    expect((await setPrice(w, 'extraction', '60000', 'TRY')).statusCode).toBe(200);
    try {
      const { plan } = await planOfWork(w, [METAL, OUT]);
      const ids = plan.items.map((i) => i.id);
      const [inv] = await agreed(w, plan, ids, [scheduleOf('TRY', '300000')]);
      const id = inv?.id ?? '';
      // The first installment, of 150000, is late, and a third of it is paid.
      await shiftPlanBack(id, 40);
      await payIn(w, id, 'TRY', '50000');
      const out = ids[1] ?? '';
      const before = await previewStop(w, plan.id, [out]);
      expect(before.parts).toMatchObject([
        {
          ...{ currency: 'TRY', reduction: money('TRY', '60000'), after: money('TRY', '240000') },
          ...{ paid: money('TRY', '50000'), left: money('TRY', '190000') },
        },
      ]);
      expect(before.schedule.map((s) => s.after?.minor ?? null).slice(-2)).toEqual([
        ...['150000', '90000'],
      ]);
      await stopCharged(w, plan.id, before, { itemIds: [out] });
      const [part] = (await accountNow(w, plan.id)).parts;
      expect(part).toMatchObject({
        ...{ currency: 'TRY', left: money('TRY', '190000') },
        overdue: { amount: money('TRY', '100000') },
      });
      // The rest as well: the money goes to the credit, and nothing is late.
      await stopCharged(w, plan.id, await previewStop(w, plan.id), { excessAs: 'credit' });
      expect((await accountNow(w, plan.id)).parts.map((p) => p.overdue)).toEqual([]);
    } finally {
      await setPrice(w, 'crown_metal', '6000', 'USD');
      await setPrice(w, 'extraction', '80000');
    }
  });

  it('gives dollars back from the member’s own drawer', async () => {
    const { plan, inv, patientId } = await agreedOne(w, CROWN, { currency: 'USD', total: '15000' });
    await payIn(w, inv.id, 'USD', '6000', w.accountant.cookie);
    const before = await previewStop(w, plan.id);
    const { receipts } = await stopCharged(w, plan.id, before, { excessAs: 'refund' });
    const cash = await movementsOfKind(receipts[0]?.id ?? '', 'refund');
    expect(cash.map((m) => [m.currency, m.amountMinor])).toEqual([['USD', -6000n]]);
    expect(await creditSum(patientId)).toBe(0n);
    expect((await invoiceNow(w, inv.id)).totals.paid.minor).toBe('0');
  });

  it('two of one invoice, one after the other: what was moved once moves again', async () => {
    const { plan } = await planOfWork(w, [CROWN, METAL, ['crown', 46, 'crown_metal']]);
    const ids = plan.items.map((i) => i.id);
    const [inv] = await agreed(w, plan, ids, [scheduleOf('USD', '27000')]);
    const id = inv?.id ?? '';
    await payIn(w, id, 'USD', '7000', w.accountant.cookie);
    for (const [n, left] of [
      [0, '5000'],
      [1, '0'],
    ] as const) {
      const itemIds = [ids[n] ?? ''];
      const before = await previewStop(w, plan.id, itemIds);
      expect(before.parts[0]?.left.minor).toBe(left);
      const excessAs = before.parts[0]?.excess.minor === '0' ? null : 'credit';
      await stopCharged(w, plan.id, before, { itemIds, excessAs });
    }
    const now = await invoiceNow(w, id);
    expect([now.state, now.due.minor, now.totals.balance.minor]).toEqual(['paid', '6000', '0']);
    expect(now.reductions.map((r) => r.number)).toEqual([1, 2]);
    const { parts } = await accountNow(w, plan.id);
    expect(parts).toMatchObject([{ invoiced: money('USD', '6000'), paid: money('USD', '6000') }]);
  });

  it('leaves what waits of another patient, and of another plan of the same one', async () => {
    const other = await planOfWork(w, [ROOT]);
    const theirs = await atWork(w, other.patientId, w.dentist);
    await theirs.done(other.records[0] ?? '', 36);
    parsed(await issueOf(w.money, await onlyInvoice(w, theirs.visitId)));
    await theirs.undo(other.records[0] ?? '', 36);
    const { plan } = await planOfWork(w, [OUT]);
    await stopCharged(w, plan.id, await previewStop(w, plan.id));
    expect(await reviewsFor(w, other.patientId)).toHaveLength(1);
    expect(await itemReviews(itemOf(other.plan))).toEqual([['not_done', 1, null]]);
  });
});

describe('one line reduced by its units, twice (criterion 21)', () => {
  it('each time by what the dentist says is not in the mouth, and by no more', async () => {
    const { patientId } = await planOfWork(w, [ROOT], { yes: 0 });
    const work = await atWork(w, patientId, w.dentist);
    for (const tooth of [24, 25]) await work.send(add('missing', tooth, 0).sent);
    const four = [
      ...([
        [23, 'abutment'],
        [24, 'pontic'],
        [25, 'pontic'],
        [26, 'abutment'],
      ] as const),
    ];
    const as = (count: number) => ({ ask: true, charges: [{ serviceId: w.bridge, count }] });
    const bridge = await bridgeOf(work, four, { status: 'done_here', ...as(4) });
    await work.charged(bridge.sent);
    const inv = parsed(await issueOf(w.money, await onlyInvoice(w, work.visitId)));
    expect(linesOf(inv)).toEqual([[w.bridge, 4, '40000', 'chair']]);
    for (const [count, detail, due] of [
      [3, 'metal', '30000'],
      [1, 'zirconia', '10000'],
    ] as const) {
      const now = await work.versions();
      const [record = ''] = bridge.recordIds;
      const change = ask('change', record, 23, 0, { detail, ...as(count) });
      const baseVersions = at(...four.map(([tooth]) => [tooth, now.get(tooth) ?? 0] as const));
      await work.charged({ ...change, baseVersions });
      const [row] = await reviewsFor(w, patientId);
      expect(row).toMatchObject({ cause: 'not_done', allowed: ['reduce', 'leave'] });
      await ended(w, row?.id ?? '', { how: 'reduce', reason: 'وحدة لم تُركّب', excessAs: null });
      expect((await invoiceNow(w, inv.id)).due.minor).toBe(due);
    }
    expect((await invoiceNow(w, inv.id)).reductions.map((r) => r.total.minor)).toEqual([
      ...['10000', '20000'],
    ]);
    expect(await reviewsFor(w, patientId)).toEqual([]);
  });
});
