// Spec A-06 criteria 12, 33 and 36 (slice A-06-04b, re-review of the review fixes): an invoice
// amount discount at the clinic's limit stays within it when the invoice moves to another
// currency, though the moved amount is rounded to whole minor units of that currency.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  currencyOf,
  type InvoiceWorld,
  invoiceWorld,
  issueOf,
  openedFor,
  parsed,
  putOf,
} from './invoices-support.ts';

let w: InvoiceWorld;

beforeAll(async () => {
  w = await invoiceWorld(2026_12_73);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('an amount discount at the limit and a currency change', () => {
  it('keeps the discount within the limit after the move, and issues', async () => {
    // Two SYP visits (300000 minor) with 30000 off: exactly 10%. In USD (130 per USD) the discount
    // is 230.77… → 231 cents against an exact 2307.69 subtotal: 10.01% if measured again.
    const { invoice } = await openedFor(w, '09:00');
    const syp = parsed(
      await putOf(w, invoice, {
        lines: [{ id: invoice.lines[0]?.id, serviceId: w.services.visit, quantity: 2 }],
        discount: { kind: 'amount', value: '30000' },
      }),
    );
    expect(syp.discountReasonCode).toBeNull();
    const usd = parsed(await currencyOf(w, syp, 'USD'));
    expect(usd.currency).toBe('USD');
    expect(usd.discount).toMatchObject({ kind: 'amount', value: '231' });
    expect((await issueOf(w, usd)).statusCode).toBe(200);
  });
});
