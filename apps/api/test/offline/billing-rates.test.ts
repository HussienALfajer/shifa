// Spec A-06 criterion 28, gap 39 (slice A-06-08): an offline payment keeps the rate the device
// stored. A rate entered during the outage is noted (`rate_superseded`) and the receipt keeps its
// rate; a rate the branch never had with those values (a forged value, an unknown row) is
// `rate_unknown`, and so is one superseded before the device's last snapshot (a device cannot bring
// its own rate, nor one older than what it was last given).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { issued } from '../billing/payments-support.ts';
import { post } from '../scheduling/support.ts';
import {
  type CashWorld,
  cashWorld,
  deskOne,
  freshId,
  payCmd,
  receiptLinesOf,
  seenOf,
} from './billing-support.ts';
import { snapshot } from './support.ts';

let w: CashWorld;

beforeAll(async () => {
  w = await cashWorld(2026_12_143);
});

afterAll(async () => {
  await w.day.world.app.app.close();
});

async function enterSyp(receive: string, give: string): Promise<void> {
  const res = await post(
    w.day.world.app,
    '/billing/rates',
    { currency: 'SYP', scope: 'clinic', receive, give },
    w.owner,
  );
  if (res.statusCode !== 201) throw new Error(`rate: ${res.body}`);
}

/** 50 USD paid with 6,500 SYP at 130. */
const sypFor = async (time: string, n: number, seen = seenOf(w.snap)) => {
  const { invoice } = await issued(w, time, [{ serviceId: w.services.implant, quantity: 1 }]);
  return payCmd(w, {
    invoiceRefs: [invoice.id],
    tenders: [{ currency: 'SYP', amount: '650000' }],
    dueSeen: '5000',
    provisionalNumber: n,
    ratesSeen: seen,
  });
};

describe('the rates an offline payment used', () => {
  it('rejects a forged value or an unknown rate row: rate_unknown', async () => {
    const forged = seenOf(w.snap).map((r) => (r.receive === '130' ? { ...r, receive: '200' } : r));
    const a = await deskOne(w, await sypFor('09:00', 1, forged));
    expect(a.outcome).toBe('rejected');
    expect(a.rejected?.code).toBe('rate_unknown');
    const unknown = seenOf(w.snap).map((r) =>
      r.receive === '130' ? { ...r, rateId: freshId() } : r,
    );
    const b = await deskOne(w, await sypFor('09:10', 2, unknown));
    expect(b.rejected?.code).toBe('rate_unknown');
  });

  it('keeps the stored rate when a newer one was entered meanwhile: rate_superseded', async () => {
    const pay = await sypFor('09:20', 3);
    await enterSyp('135', '133');
    const r = await deskOne(w, pay);
    expect(r.outcome).toBe('applied');
    expect(r.notice?.code).toBe('rate_superseded');
    const [tender] = await receiptLinesOf(r.created?.receiptId ?? '');
    const old = seenOf(w.snap).find((s) => s.receive === '130');
    expect(tender?.rateId).toBe(old?.rateId);
    expect(tender?.rate).toBe('130');
  });

  it('refuses a rate superseded before the device’s last snapshot', async () => {
    // The device took a snapshot after the 135 rate: the 130 rate is older than what it was given.
    const later = await snapshot(w.day, w.desk.cookie);
    expect(seenOf(later).map((r) => r.receive)).toContain('135');
    const r = await deskOne(w, await sypFor('09:40', 4, seenOf(w.snap)));
    expect(r.outcome).toBe('rejected');
    expect(r.rejected?.code).toBe('rate_unknown');
    // The rates of the later snapshot go through.
    const ok = await deskOne(w, {
      ...(await sypFor('09:50', 5, seenOf(later))),
    });
    expect(ok.outcome).toBe('applied');
    expect(ok.notice).toBeNull();
  });
});
