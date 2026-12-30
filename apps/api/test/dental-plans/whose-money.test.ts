// Spec B-02b criteria 9, 14, 18 (slice B-02-07): whom what is collected on a treatment counts for when
// two dentists worked on it: money given back by the receipt that brought it, an invoice opened again,
// work corrected by a third, and work sent late by a device that was offline.
import { dentalCharge, invoiceLineDoctor } from '@shifa/db';
import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { allocationsOfInvoice, refunded, refundOf } from '../billing/credit-support.ts';
import { voided, voidOf } from '../billing/invoices-support.ts';
import { openSession } from '../billing/payments-support.ts';
import { ask, dentist } from '../clinical/teeth-support.ts';
import type { Member } from '../queue/support.ts';
import {
  agreedOne,
  atWork,
  type ChargeWorld,
  chargeWorld,
  db,
  invoiceNow,
  itemReviews,
  payIn,
  previewStop,
  stopCharged,
} from './charge-support.ts';

let w: ChargeWorld;
let third: Member;
beforeAll(async () => {
  w = await chargeWorld(2030_04_09);
  third = await dentist(w);
  await openSession(w.money, w.money.accountant);
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const ROOT = ['root_canal', 36, 'root_molar'] as const;
const SYP = { currency: 'SYP', total: '300000' };
/** Who holds how much of an invoice, `null` being its line's own dentist. */
async function heldFor(invoiceId: string) {
  const sums = new Map<string | null, bigint>();
  for (const r of await allocationsOfInvoice(invoiceId)) {
    sums.set(r.doctorMemberId, (sums.get(r.doctorMemberId) ?? 0n) + r.amountMinor);
  }
  return sums;
}
const lineOf = async (invoiceId: string) => (await invoiceNow(w, invoiceId)).lines[0];
const turnsOf = async (invoiceId: string) => {
  const line = await lineOf(invoiceId);
  return db()
    .select({ doctor: invoiceLineDoctor.doctorMemberId, since: invoiceLineDoctor.since })
    .from(invoiceLineDoctor)
    .where(eq(invoiceLineDoctor.invoiceLineId, line?.id ?? ''))
    .orderBy(asc(invoiceLineDoctor.since));
};

describe('money given back (criterion 14)', () => {
  it('leaves the dentist it was collected for, by the receipt that is named', async () => {
    const { patientId, record, inv } = await agreedOne(w, ROOT, SYP);
    const first = await payIn(w, inv.id, 'SYP', '100000');
    const work = await atWork(w, patientId, w.other);
    await work.done(record, 36);
    await payIn(w, inv.id, 'SYP', '120000');
    const lines = [{ currency: 'SYP', amount: '40000' }];
    refunded(await refundOf(w.money, { receiptId: first, lines }));
    const held = await heldFor(inv.id);
    expect(held.get(w.other.membershipId)).toBe(120000n);
    expect(held.get(null)).toBeLessThanOrEqual(60000n);
    expect(held.get(null)).toBeGreaterThan(59000n);
  });
});

describe('an agreement opened again after another dentist did its work', () => {
  it('is a line of who did it; taken back, of the plan’s dentist, and the plan can be stopped', async () => {
    const { plan, patientId, record, inv } = await agreedOne(w, ROOT, SYP);
    const work = await atWork(w, patientId, w.other);
    await work.done(record, 36);
    const res = await voidOf(w.money, await invoiceNow(w, inv.id), { reopenWithLines: true });
    const { replacement: next } = voided(res);
    expect(next?.lines.map((l) => l.doctorMemberId)).toEqual([w.other.membershipId]);
    await work.undo(record, 36);
    const left = await invoiceNow(w, next?.id ?? '');
    expect(left.lines.map((l) => l.doctorMemberId)).toEqual([w.dentist.membershipId]);
    await stopCharged(w, plan.id, await previewStop(w, plan.id));
    expect((await invoiceNow(w, next?.id ?? '')).lines).toEqual([]);
  });
});

describe('work corrected on the chart by a third dentist', () => {
  it('stays of who did it', async () => {
    const crown = ['crown', 16, 'crown_zirconia'] as const;
    const { patientId, record, inv, itemId } = await agreedOne(w, crown, {
      ...{ currency: 'USD', total: '15000' },
    });
    const work = await atWork(w, patientId, w.other);
    await work.done(record, 16);
    w.clock.advanceBy(1000);
    const theirs = await atWork(w, patientId, third);
    for (const said of [{}, { charges: [{ planItemId: itemId, count: 1 }] }]) {
      const body = { detail: 'zirconia', reasonText: null, ask: true, ...said };
      await theirs.send(ask('change', record, 16, await theirs.versionOf(16), body));
    }
    await theirs.send(ask('change', record, 16, await theirs.versionOf(16), { detail: 'metal' }));
    expect((await turnsOf(inv.id)).map((t) => t.doctor)).toEqual([w.other.membershipId]);
    expect(await itemReviews(itemId)).toEqual([]);
  });
});

describe('work sent late by a device that was offline (criterion 9)', () => {
  it('counts for its dentist from the moment it was done, not from its sending', async () => {
    const { patientId, record, inv } = await agreedOne(w, ROOT, SYP);
    const opened = w.clock.now();
    const work = await atWork(w, patientId, w.other);
    w.clock.advanceBy(20 * 60_000);
    const now = w.clock.now().getTime();
    const deviceTime = new Date(now - 600_000).toISOString();
    await work.charged(await work.doneSent(record, 36, { deviceTime }));
    expect(await turnsOf(inv.id)).toEqual([
      { doctor: w.other.membershipId, since: new Date(deviceTime) },
    ]);
    // A device whose clock is years behind did nothing before its visit.
    const early = await agreedOne(w, ROOT, SYP);
    const visit = await atWork(w, early.patientId, w.other);
    const from = w.clock.now();
    w.clock.advanceBy(60_000);
    const long = { deviceTime: '2020-01-01T08:00:00.000Z' };
    await visit.charged(await visit.doneSent(early.record, 36, long));
    expect((await turnsOf(early.inv.id)).map((t) => t.since)).toEqual([from]);
    expect(from.getTime()).toBeGreaterThan(opened.getTime());
    // One whose clock runs ahead does nothing in the future.
    const next = await agreedOne(w, ROOT, SYP);
    const other = await atWork(w, next.patientId, w.other);
    const ahead = new Date(now + 3_600_000).toISOString();
    const sent = await other.doneSent(next.record, 36, { deviceTime: ahead });
    await other.send(sent);
    const [turn] = await turnsOf(next.inv.id);
    expect(turn === undefined || turn.since.getTime() <= w.clock.now().getTime()).toBe(true);
  });

  it('taken back it is the plan’s dentist’s again, and nothing waits', async () => {
    const { patientId, record, inv, itemId } = await agreedOne(w, ROOT, SYP);
    const work = await atWork(w, patientId, w.other);
    await work.done(record, 36);
    await work.undo(record, 36);
    const turns = await turnsOf(inv.id);
    expect(turns.at(-1)?.doctor).toBe(w.dentist.membershipId);
    expect(await itemReviews(itemId)).toEqual([]);
    const charges = await db()
      .select({ endedHow: dentalCharge.endedHow })
      .from(dentalCharge)
      .where(eq(dentalCharge.planItemId, itemId));
    expect(charges).toEqual([{ endedHow: null }]);
  });
});
