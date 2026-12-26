// Audit BIL-1 and BIL-9 (spec A-06 criteria 20, 48; OD-208). A refund given offline hands back what
// was paid: its worth at the give rate, above the receive rate it was paid at as soon as the rates
// are split or moved, never refuses it, while a second one still saves nothing. Cash synced while a
// session awaits approval is in the drawer when it is counted again, so that count shows no
// difference and the day does not add it a second time.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { refunded, refundOf } from '../billing/credit-support.ts';
import { visitOf } from '../billing/invoices-support.ts';
import { issued, issuedFor, paid, payOf } from '../billing/payments-support.ts';
import { createService } from '../billing/services-support.ts';
import { DAY } from '../queue/support.ts';
import { get, post } from '../scheduling/support.ts';
import {
  type CashWorld,
  cashWorld,
  type Desk,
  deskFor,
  freshId,
  invoiceRow,
  movementsOf,
  oneFrom,
  payCmd,
  receiptRow,
  refundCmd,
  sessionRow,
} from './billing-support.ts';
import { snapshot } from './support.ts';

let w: CashWorld;
let owner: Desk;
let other: Desk;

beforeAll(async () => {
  w = await cashWorld(2026_12_263);
  owner = await deskFor(w, w.owner);
  other = await deskFor(w, (await w.day.member('receptionist')).cookie);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

/** A visit of 1,500.00 SYP paid online in SYP at 130 a dollar. */
async function visitPaid(time: string) {
  const { invoice } = await issued(w, time, [{ serviceId: w.services.visit }]);
  const tenders = [{ currency: 'SYP', amount: '150000' }];
  const { receipt } = paid(await payOf(w, { invoiceIds: [invoice.id], tenders }));
  return { invoice, receipt };
}

/** The whole of it (or `amount`) given back offline by the owner. */
const giveBack = (
  receiptId: string,
  provisionalNumber: number,
  snap = owner.snap,
  amount = '150000',
) =>
  oneFrom(
    w,
    owner,
    refundCmd(
      w,
      {
        receiptRef: receiptId,
        refundLines: [{ currency: 'SYP', amount }],
        sessionId: owner.session.id,
        provisionalNumber,
      },
      snap,
    ),
  );

describe('a full refund given offline (BIL-1)', () => {
  it('is taken at a split rate, once', async () => {
    const { invoice, receipt } = await visitPaid('09:00');
    const r = await giveBack(receipt.id, 1);
    expect(r.outcome).toBe('applied');
    const made = r.created?.receiptId ?? '';
    expect((await movementsOf(made)).map((m) => [m.currency, m.amountMinor])).toEqual([
      ['SYP', -150000n],
    ]);
    // Worth 11.72 USD at 128, paid 11.54 at 130: the 0.18 is the rates' difference.
    expect(await receiptRow(made)).toMatchObject({ roundingMinor: null, exchangeBaseMinor: -18n });
    expect(await invoiceRow(invoice.id)).toMatchObject({ state: 'issued', paidMinor: 0n });
    const again = await giveBack(receipt.id, 2);
    expect(again.outcome).toBe('conflict');
    expect(again.conflict?.code).toBe('refund_exceeds_paid');
  });

  it('is refused above what is left after a refund that named the invoice only', async () => {
    const { invoice, receipt } = await visitPaid('10:00');
    const lines = [{ currency: 'SYP', amount: '100000' }];
    refunded(await refundOf(w, { invoiceId: invoice.id, lines }, w.owner));
    const r = await giveBack(receipt.id, 4);
    expect(r.outcome).toBe('conflict');
    expect(r.conflict?.code).toBe('refund_exceeds_paid');
    // The 500.00 that is left is still the patient's: that refund was from this receipt too.
    const rest = await giveBack(receipt.id, 6, owner.snap, '50000');
    expect(rest.outcome).toBe('applied');
    expect(await invoiceRow(invoice.id)).toMatchObject({ state: 'issued', paidMinor: 0n });
  });

  it('is held to what the invoice has left when a refund did not say from which receipt', async () => {
    const { invoice } = await issued(w, '10:30', [{ serviceId: w.services.visit }]);
    const half = { invoiceIds: [invoice.id], tenders: [{ currency: 'SYP', amount: '75000' }] };
    const first = paid(await payOf(w, half)).receipt;
    const second = paid(await payOf(w, half)).receipt;
    const lines = [{ currency: 'SYP', amount: '100000' }];
    refunded(await refundOf(w, { invoiceId: invoice.id, lines }, w.owner));
    expect((await giveBack(first.id, 7, owner.snap, '75000')).outcome).toBe('conflict');
    expect((await giveBack(first.id, 8, owner.snap, '25000')).outcome).toBe('applied');
    expect((await giveBack(second.id, 9, owner.snap, '50000')).outcome).toBe('conflict');
  });

  it('is refused above what was paid net of the change given in another currency', async () => {
    const { invoice } = await issued(w, '10:10', [{ serviceId: w.services.visit }]);
    // 20 USD for 1,500.00 SYP: the change went back in SYP.
    const tenders = [{ currency: 'USD', amount: '2000' }];
    const { receipt } = paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders, changeCurrencies: ['SYP'] }),
    );
    const refund = refundCmd(
      w,
      {
        receiptRef: receipt.id,
        refundLines: [{ currency: 'USD', amount: '2000' }],
        sessionId: owner.session.id,
        provisionalNumber: 5,
      },
      owner.snap,
    );
    const r = await oneFrom(w, owner, refund);
    expect(r.outcome).toBe('conflict');
    expect(r.conflict?.code).toBe('refund_exceeds_paid');
  });

  it('is taken after the pound rose', async () => {
    const { invoice, receipt } = await visitPaid('09:20');
    const rate = { currency: 'SYP', scope: 'clinic', receive: '120', give: '118' };
    expect((await post(w.day.world.app, '/billing/rates', rate, w.owner)).statusCode).toBe(201);
    const r = await giveBack(receipt.id, 3, await snapshot(w.day, owner.cookie));
    expect(r.outcome).toBe('applied');
    // 1,500 ÷ 118 = 12.71 USD.
    expect((await receiptRow(r.created?.receiptId ?? '')).exchangeBaseMinor).toBe(-117n);
    expect(await invoiceRow(invoice.id)).toMatchObject({ state: 'issued', paidMinor: 0n });
  });
});

/** `amount` SYP given back offline by the owner, naming the invoice as the device does. */
const giveInvoice = (invoiceId: string, provisionalNumber: number, amount: string) =>
  oneFrom(
    w,
    owner,
    refundCmd(
      w,
      {
        invoiceRef: invoiceId,
        refundLines: [{ currency: 'SYP', amount }],
        sessionId: owner.session.id,
        provisionalNumber,
      },
      owner.snap,
    ),
  );

/** An invoice of one service at `price` SYP for the chart. */
async function pricedAt(patientId: string, price: string) {
  const { id } = await createService(w.day.world.app, w.owner, { price });
  return issuedFor(w, patientId, [{ serviceId: id }]);
}

describe('a full refund when the cash is not what the invoice was paid (criterion 20)', () => {
  // The device was given the rates in force by its last snapshot.
  beforeAll(async () => {
    owner.snap = await snapshot(w.day, owner.cookie);
  });

  it('is taken when the change was rounded in the patient’s favour', async () => {
    const { patientId } = await visitOf(w, '10:40');
    // 2,000.00 for 1,062.50 and 940.00 change: 1,060.00 is in the drawer. The device fills 1,062.50.
    for (const [price, tender, number] of [
      ['106250', '200000', 10],
      ['150200', '200000', 11],
      ['127500', '150000', 12],
    ] as const) {
      const invoice = await pricedAt(patientId, price);
      const tenders = [{ currency: 'SYP', amount: tender }];
      const pay = { invoiceIds: [invoice.id], tenders, changeCurrencies: ['SYP'] };
      expect(paid(await payOf(w, pay)).receipt.rounding).not.toBeNull();
      const more = await giveInvoice(invoice.id, number, (BigInt(price) + 1_000n).toString());
      expect(more).toMatchObject({ rejected: null, conflict: { code: 'refund_exceeds_paid' } });
      expect((await giveInvoice(invoice.id, number, price)).outcome).toBe('applied');
      expect(await invoiceRow(invoice.id)).toMatchObject({ state: 'issued', paidMinor: 0n });
      const again = await giveInvoice(invoice.id, number, '1000');
      expect(again.conflict?.code).toBe('refund_exceeds_paid');
    }
  });

  it('is taken for each invoice of a receipt that paid several', async () => {
    const { patientId } = await visitOf(w, '10:50');
    const bills = [await pricedAt(patientId, '106250'), await pricedAt(patientId, '130000')];
    const tenders = [{ currency: 'SYP', amount: '250000' }];
    const invoiceIds = bills.map((b) => b.id);
    paid(await payOf(w, { invoiceIds, tenders, changeCurrencies: ['SYP'] }));
    for (const [i, { id, totals }] of bills.entries()) {
      expect((await giveInvoice(id, 13 + i, totals.total.minor)).outcome).toBe('applied');
      expect(await invoiceRow(id)).toMatchObject({ state: 'issued', paidMinor: 0n });
    }
  });

  it('is refused above it, in two parts too, when it was paid in dollars', async () => {
    const { invoice } = await issued(w, '11:00', [{ serviceId: w.services.visit }]);
    const tenders = [{ currency: 'USD', amount: '2000' }];
    paid(await payOf(w, { invoiceIds: [invoice.id], tenders, changeCurrencies: ['USD'] }));
    // The pound falls: 1,400.00 is worth less than the half of the dollars that is left.
    const rate = { currency: 'SYP', scope: 'clinic', receive: '520', give: '512' };
    const large = { confirmLargeChange: true, reason: 'قفزة في السوق' };
    const made = await post(w.day.world.app, '/billing/rates', { ...rate, ...large }, w.owner);
    expect(made.statusCode).toBe(201);
    owner.snap = await snapshot(w.day, owner.cookie);
    expect((await giveInvoice(invoice.id, 15, '75000')).outcome).toBe('applied');
    const more = await giveInvoice(invoice.id, 16, '140000');
    expect(more.conflict?.code).toBe('refund_exceeds_paid');
    expect((await giveInvoice(invoice.id, 17, '75000')).outcome).toBe('applied');
    expect(await invoiceRow(invoice.id)).toMatchObject({ state: 'issued', paidMinor: 0n });
  });

  it('owes again what each of two receipts at two rates had paid', async () => {
    const { invoice } = await issued(w, '11:10', [{ serviceId: w.services.visit }]);
    const half = { invoiceIds: [invoice.id], tenders: [{ currency: 'SYP', amount: '75000' }] };
    paid(await payOf(w, half));
    const rate = { currency: 'SYP', scope: 'clinic', receive: '900', give: '890' };
    const large = { confirmLargeChange: true, reason: 'قفزة في السوق' };
    const made = await post(w.day.world.app, '/billing/rates', { ...rate, ...large }, w.owner);
    expect(made.statusCode).toBe(201);
    const { receipt } = paid(await payOf(w, half));
    // The dearer pounds of the first are most of the base; 750.00 of the invoice is this one's.
    expect((await giveBack(receipt.id, 18, owner.snap, '76000')).outcome).toBe('conflict');
    expect((await giveBack(receipt.id, 18, owner.snap, '75000')).outcome).toBe('applied');
    expect(await invoiceRow(invoice.id)).toMatchObject({ state: 'partly_paid', paidMinor: 75000n });
    expect((await giveInvoice(invoice.id, 19, '75000')).outcome).toBe('applied');
    expect(await invoiceRow(invoice.id)).toMatchObject({ state: 'issued', paidMinor: 0n });
  });
});

describe('a session counted again after a late sync (BIL-9)', () => {
  it('holds the synced cash in the second count and leaves it out of the late sum', async () => {
    const { invoice } = await issued(w, '09:40', [{ serviceId: w.services.visit }]);
    const { id } = other.session;
    const app = w.day.world.app;
    // The float and the 1,500.00 taken offline, which the server does not know of yet.
    const count = () =>
      post(
        app,
        `/billing/sessions/${id}/count`,
        {
          commandId: freshId(),
          counts: [
            { currency: 'SYP', amount: '650000' },
            { currency: 'TRY', amount: '100000' },
            { currency: 'USD', amount: '10000' },
          ],
        },
        other.cookie,
      );
    const syp = async () => {
      const url = `/billing/sessions?branchId=${w.branchId}&date=${DAY}`;
      const { day } = (await get(app, url, w.owner)).json<{
        day: { currency: string; late: { minor: string }; difference: { minor: string } }[];
      }>();
      const row = day.find((c) => c.currency === 'SYP');
      return [row?.late.minor, row?.difference.minor];
    };
    expect((await count()).statusCode).toBe(200);
    expect((await sessionRow(id)).state).toBe('awaiting_approval');
    const r = await oneFrom(
      w,
      other,
      payCmd(
        w,
        {
          invoiceRefs: [invoice.id],
          tenders: [{ currency: 'SYP', amount: '150000' }],
          dueSeen: '150000',
          provisionalNumber: 1,
          sessionId: id,
        },
        other.snap,
      ),
    );
    expect(r.conflict?.code).toBe('session_closed');
    // Beside the first count: a surplus, and the late cash that explains it.
    expect(await syp()).toEqual(['150000', '150000']);
    const back = await post(app, `/billing/sessions/${id}/recount`, { note: 'أعد العد' }, w.owner);
    expect(back.statusCode).toBe(200);
    w.day.clock.advanceBy(1_000);
    expect((await count()).statusCode).toBe(200);
    // Even, but it includes late cash: accounts look at it before it closes (security review S3).
    expect((await sessionRow(id)).state).toBe('awaiting_approval');
    const note = { note: 'دفعة وصلت بعد العد' };
    const done = await post(app, `/billing/sessions/${id}/approve`, note, w.owner);
    expect(done.statusCode).toBe(200);
    expect((await sessionRow(id)).state).toBe('closed');
    expect(await syp()).toEqual(['0', '0']);
  });
});
