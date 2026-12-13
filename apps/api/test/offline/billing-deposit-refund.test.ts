// Spec A-06 criteria 20, 27 (slice A-06-08; the offline billing command table rows `deposit` and
// `refund`): a deposit taken offline goes to the patient's credit in the session the device held,
// and a refund the owner gave offline from a receipt it took offline (named by its `pay` command)
// is applied at sync with its final number, a `refund` drawer movement and the invoice owed again.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { creditSum } from '../billing/credit-support.ts';
import { visitOf } from '../billing/invoices-support.ts';
import { issued } from '../billing/payments-support.ts';
import {
  type CashWorld,
  cashWorld,
  type Desk,
  deskFor,
  deskOne,
  invoiceRow,
  movementsOf,
  oneFrom,
  payCmd,
  receiptRow,
  refundCmd,
  seenOf,
} from './billing-support.ts';
import { cmd } from './commands-support.ts';

let w: CashWorld;
let owner: Desk;

beforeAll(async () => {
  w = await cashWorld(2026_12_147);
  owner = await deskFor(w, w.owner);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const FINAL = /^\d{4}-\d{6}$/;

describe('a deposit taken offline', () => {
  it('goes to the patient’s credit in the session the device held', async () => {
    const { patientId } = await visitOf(w, '09:00');
    const r = await deskOne(
      w,
      cmd(w.day, 'deposit', {
        invoiceRefs: [],
        patientRef: patientId,
        sessionId: w.session.id,
        tenders: [{ currency: 'USD', amount: '2000' }],
        provisionalNumber: 1,
        ratesSeen: seenOf(w.snap),
      }),
    );
    expect(r.outcome).toBe('applied');
    expect(r.remaps.receiptNumber?.from).toBe(1);
    expect(r.remaps.receiptNumber?.to).toMatch(FINAL);
    const rec = await receiptRow(r.created?.receiptId ?? '');
    expect(rec.kind).toBe('deposit');
    expect(rec.offline).toBe(true);
    expect(rec.sessionId).toBe(w.session.id);
    expect(await creditSum(patientId)).toBe(2000n);
  });
});

describe('a refund given offline', () => {
  it('gives back from a receipt taken offline, named by its pay command', async () => {
    const { invoice } = await issued(w, '09:20', [{ serviceId: w.services.visit }]);
    const pay = payCmd(
      w,
      {
        invoiceRefs: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000' }],
        dueSeen: '150000',
        provisionalNumber: 1,
        sessionId: owner.session.id,
      },
      owner.snap,
    );
    const refund = refundCmd(
      w,
      {
        receiptRef: pay.commandId,
        refundLines: [{ currency: 'SYP', amount: '50000' }],
        sessionId: owner.session.id,
        provisionalNumber: 2,
      },
      owner.snap,
    );
    const pr = await oneFrom(w, owner, pay);
    const r = await oneFrom(w, owner, refund);
    expect(pr.outcome).toBe('applied');
    expect(r.outcome).toBe('applied');
    expect(r.remaps.receiptNumber?.from).toBe(2);
    expect(r.remaps.receiptNumber?.to).toMatch(FINAL);
    expect(r.created?.invoiceId).toBe(invoice.id);
    const rec = await receiptRow(r.created?.receiptId ?? '');
    expect(rec.kind).toBe('refund');
    expect(rec.provisionalNumber).toBe(2);
    expect((await movementsOf(rec.id)).map((m) => [m.kind, m.currency, m.amountMinor])).toEqual([
      ['refund', 'SYP', -50000n],
    ]);
    expect((await invoiceRow(invoice.id)).state).toBe('partly_paid');
  });
});
