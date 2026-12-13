// Spec A-06 criteria 15, 17, 30, 46, 49 (slice A-06-06; contract rows «الدفع» `short`, `saved`):
// a payment replayed by its command id answers the first receipt; two concurrent payments of one
// invoice never over-apply; the cashier's session must be open on its branch day and not awaiting
// approval; the preview names change currencies the drawer cannot cover (codes only, never
// blocking); one invoice's allocation follows its lines' positions net of the invoice discount.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { get, post } from '../scheduling/support.ts';
import { commandOf, openOf, parsed } from './invoices-support.ts';
import {
  allocationsOf,
  issued,
  leftOpen,
  money,
  movementsOf,
  openSession,
  type PaymentWorld,
  paid,
  payError,
  paymentWorld,
  payOf,
  previewed,
  previewOf,
  receiptsOf,
} from './payments-support.ts';

let w: PaymentWorld;
beforeAll(async () => {
  w = await paymentWorld(2026_12_82);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('POST /billing/payments: replays and concurrency', () => {
  it('answers a replayed commandId with the first receipt and writes nothing more', async () => {
    const { invoice } = await issued(w, '11:00', [{ serviceId: w.services.visit }]);
    const commandId = randomUUID();
    const body = {
      invoiceIds: [invoice.id],
      tenders: [{ currency: 'SYP', amount: '100000' }],
      commandId,
    };
    const first = paid(await payOf(w, body));
    const count = (await receiptsOf(w.day.clinic.clinicId)).length;
    const replay = paid(await payOf(w, body));
    expect(replay.receipt).toEqual(first.receipt);
    expect(await receiptsOf(w.day.clinic.clinicId)).toHaveLength(count);
    expect(await movementsOf(first.receipt.id)).toHaveLength(1);
    // A command id another kind of write holds is refused.
    const taken = commandOf(w);
    const { patientId } = await issued(w, '11:10', [{ serviceId: w.services.visit }]);
    parsed(await openOf(w, { patientId, ...taken }), 201);
    const res = await payOf(w, { ...body, commandId: taken.commandId });
    expect(res.statusCode).toBe(409);
    expect(payError(res).code).toBe('command_id_taken');
  });

  it('never over-applies two concurrent payments of one invoice', async () => {
    const { invoice } = await issued(w, '11:20', [{ serviceId: w.services.visit }]);
    const body = { invoiceIds: [invoice.id], tenders: [{ currency: 'SYP', amount: '150000' }] };
    const answers = await Promise.all([payOf(w, body), payOf(w, body)]);
    const codes = answers.map((r) => r.statusCode).sort();
    expect(codes).toEqual([201, 409]);
    const refused = answers.find((r) => r.statusCode === 409);
    expect(refused && payError(refused)).toMatchObject({
      code: 'invoice_not_payable',
      state: 'paid',
    });
    const read = parsed(
      await get(w.day.world.app, `/billing/invoices/${invoice.id}`, w.desk.cookie),
    );
    expect(read.totals.paid).toEqual(money('SYP', '150000'));
    expect(read.payments).toHaveLength(1);
  });
});

describe('POST /billing/payments: the cashier’s session (criteria 15, 46, 49)', () => {
  it('answers no_open_session to a cashier without an open session, on preview too', async () => {
    const other = await w.day.member('receptionist');
    const { invoice } = await issued(w, '11:30', [{ serviceId: w.services.visit }]);
    const body = { invoiceIds: [invoice.id], tenders: [{ currency: 'SYP', amount: '150000' }] };
    const res = await payOf(w, body, other.cookie);
    expect(res.statusCode).toBe(409);
    expect(payError(res).code).toBe('no_open_session');
    const pre = await previewOf(w, body, other.cookie);
    expect(pre.statusCode).toBe(409);
    expect(payError(pre).code).toBe('no_open_session');
  });

  it('answers session_awaiting_approval while the count’s difference awaits approval', async () => {
    const other = await w.day.member('receptionist');
    const session = await openSession(w, other);
    const count = await post(
      w.day.world.app,
      `/billing/sessions/${session.id}/count`,
      {
        commandId: randomUUID(),
        counts: [
          { currency: 'SYP', amount: '0' },
          { currency: 'TRY', amount: '100000' },
          { currency: 'USD', amount: '10000' },
        ],
      },
      other.cookie,
    );
    expect(count.json<{ state: string }>().state).toBe('awaiting_approval');
    const { invoice } = await issued(w, '11:40', [{ serviceId: w.services.visit }]);
    const res = await payOf(
      w,
      { invoiceIds: [invoice.id], tenders: [{ currency: 'SYP', amount: '150000' }] },
      other.cookie,
    );
    expect(res.statusCode).toBe(409);
    expect(payError(res).code).toBe('session_awaiting_approval');
  });

  it('answers session_past_day when the own session was opened on an earlier branch day', async () => {
    const other = await w.day.member('receptionist');
    await leftOpen(w, other);
    const { invoice } = await issued(w, '11:50', [{ serviceId: w.services.visit }]);
    const res = await payOf(
      w,
      { invoiceIds: [invoice.id], tenders: [{ currency: 'SYP', amount: '150000' }] },
      other.cookie,
    );
    expect(res.statusCode).toBe(409);
    expect(payError(res).code).toBe('session_past_day');
  });
});

describe('POST /billing/payments/preview: the drawer (criterion 17)', () => {
  it('names a change currency the drawer cannot cover, without amounts, and never blocks', async () => {
    const other = await w.day.member('receptionist');
    await openSession(w, other);
    const { invoice } = await issued(w, '12:00', [{ serviceId: w.services.implant }]);
    // 30,000 SYP = 230.77 USD for a 50 USD implant: 180.77 USD over, 181 USD change (the last
    // change currency rounds to the nearest unit); the drawer holds 100 USD.
    const body = {
      invoiceIds: [invoice.id],
      tenders: [{ currency: 'SYP', amount: '3000000' }],
    };
    const short = previewed(
      await previewOf(w, { ...body, changeCurrencies: ['USD'] }, other.cookie),
    );
    expect(short.drawerShort).toEqual(['USD']);
    expect(JSON.stringify(short)).not.toContain('"10000"');
    // In SYP: 180.77 × 128 = 23,138.56 → 23,140 SYP; the drawer holds 5,000 + the 30,000 taken.
    const fine = previewed(
      await previewOf(w, { ...body, changeCurrencies: ['SYP'] }, other.cookie),
    );
    expect(fine.drawerShort).toEqual([]);
    expect(fine.lines.find((l) => l.direction === 'out')?.amount).toEqual(money('SYP', '2314000'));
    // The payment goes on: the warning never blocks.
    const done = paid(await payOf(w, { ...body, changeCurrencies: ['USD'] }, other.cookie));
    expect(done.receipt.lines.find((l) => l.direction === 'out')?.amount).toEqual(
      money('USD', '18100'),
    );
  });
});

describe('the allocation of one invoice (criterion 30)', () => {
  it('allocates by line position on each line’s net of the invoice discount', async () => {
    // 1,500 SYP + 200 TRY (× 130 ÷ 40 = 650 SYP) = 2,150 SYP; 10% off the invoice: 215 SYP,
    // shared 150 and 65 → nets 1,350 and 585 SYP.
    const { invoice } = await issued(
      w,
      '12:10',
      [{ serviceId: w.services.visit }, { serviceId: w.services.cleaning }],
      { discount: { kind: 'percent', value: '10' } },
    );
    expect(invoice.totals.total).toEqual(money('SYP', '193500'));
    const [visit, cleaning] = invoice.lines;
    const first = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000' }],
      }),
    );
    expect(first.receipt.allocations).toEqual([
      { invoiceId: invoice.id, lineId: visit?.id, amount: money('SYP', '135000') },
      { invoiceId: invoice.id, lineId: cleaning?.id, amount: money('SYP', '15000') },
    ]);
    const rest = paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'SYP', amount: '43500' }] }),
    );
    expect(rest.receipt.allocations).toEqual([
      { invoiceId: invoice.id, lineId: cleaning?.id, amount: money('SYP', '43500') },
    ]);
    const stored = await allocationsOf(rest.receipt.id);
    expect(stored.map((a) => a.amountMinor)).toEqual([43500n]);
  });
});
