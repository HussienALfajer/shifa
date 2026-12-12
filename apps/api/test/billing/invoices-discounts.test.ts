// Spec A-06 criteria 12, 33, 36 (slice A-06-04b; contract rows «الفاتورة» Discount above the limit,
// line and invoice discount): discounts per line or per invoice, as an amount or a percentage; up
// to the clinic's limit (10%) anyone charging gives them; above it a member without
// `billing.discount.above_limit` is refused with the limit, one with it names a reason code; the
// audit row carries the code, never an amount; an approved discount is issued by the desk.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type InvoiceWorld,
  invoiceAudit,
  invoiceError,
  invoiceReason,
  invoiceWorld,
  issueOf,
  openedFor,
  openOf,
  parsed,
  putOf,
} from './invoices-support.ts';

let w: InvoiceWorld;

beforeAll(async () => {
  w = await invoiceWorld(2026_12_72);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const visitLine = (discount: Record<string, unknown> | null, quantity = 1) => ({
  serviceId: w.services.visit,
  quantity,
  discount,
});

describe('discounts within the limit', () => {
  it('takes a line percentage and an invoice amount off, measured in minor units', async () => {
    const { invoice } = await openedFor(w, '09:00');
    const saved = parsed(
      await putOf(w, invoice, {
        lines: [visitLine({ kind: 'percent', value: '5' }, 2)],
        discount: { kind: 'amount', value: '10000' },
      }),
    );
    expect(saved.lines[0]).toMatchObject({
      discount: { kind: 'percent', value: '5', amount: { currency: 'SYP', minor: '15000' } },
      total: { currency: 'SYP', minor: '285000' },
    });
    expect(saved.discount).toEqual({
      kind: 'amount',
      value: '10000',
      amount: { currency: 'SYP', minor: '10000' },
    });
    expect(saved.totals).toMatchObject({
      subtotal: { minor: '300000' },
      discount: { minor: '25000' },
      total: { minor: '275000' },
      balance: { minor: '275000' },
    });
    expect(saved.discountReasonCode).toBeNull();
  });

  it('refuses a discount that is not a number or takes off more than it holds', async () => {
    const { invoice } = await openedFor(w, '09:10');
    for (const discount of [
      { kind: 'amount', value: '150001' },
      { kind: 'percent', value: '101' },
      { kind: 'amount', value: '1.5' },
    ]) {
      const res = await putOf(w, invoice, { lines: [visitLine(discount)] });
      expect(res.statusCode).toBe(400);
      expect(invoiceReason(res)).toBe('discount_value');
    }
  });
});

describe('a discount above the limit (gap 10)', () => {
  it('is refused with the limit for a member without the permission', async () => {
    const { invoice } = await openedFor(w, '09:20');
    const res = await putOf(w, invoice, {
      lines: [visitLine(null)],
      discount: { kind: 'percent', value: '15' },
      discountReasonCode: 'humanitarian',
    });
    expect(res.statusCode).toBe(403);
    expect(invoiceError(res)).toMatchObject({ code: 'discount_above_limit', limitPct: '10' });
    // A line's own discount counts too.
    const line = await putOf(w, invoice, { lines: [visitLine({ kind: 'percent', value: '11' })] });
    expect(line.statusCode).toBe(403);
  });

  it('needs a reason code with the permission, kept on the invoice and audited', async () => {
    const { invoice } = await openedFor(w, '09:30');
    const body = { lines: [visitLine(null)], discount: { kind: 'percent', value: '20' } };
    const missing = await putOf(w, invoice, body, w.accountant.cookie);
    expect(missing.statusCode).toBe(400);
    expect(invoiceReason(missing)).toBe('reason_required');
    const saved = parsed(
      await putOf(
        w,
        invoice,
        { ...body, discountReasonCode: 'relative_or_staff' },
        w.accountant.cookie,
      ),
    );
    expect(saved).toMatchObject({
      discountReasonCode: 'relative_or_staff',
      totals: { discount: { minor: '30000' }, total: { minor: '120000' } },
    });
    const rows = (await invoiceAudit(w.day.clinic.clinicId)).filter(
      (r) => r.event === 'billing.discount_above_limit' && r.targetId === invoice.id,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.data).toEqual({ reasonCode: 'relative_or_staff', currency: 'SYP' });

    // The desk issues it: the discount was given by a member who may.
    const issued = parsed(await issueOf(w, saved));
    expect(issued.state).toBe('issued');
  });

  it('takes a discount exactly at the limit from the desk, with no reason', async () => {
    const { invoice } = await openedFor(w, '09:40');
    const within = parsed(
      await putOf(w, invoice, {
        lines: [visitLine(null)],
        discount: { kind: 'percent', value: '10' },
      }),
    );
    expect(within.discountReasonCode).toBeNull();
    expect((await issueOf(w, within)).statusCode).toBe(200);
  });

  it('keeps a discount at the limit within it through rounding and conversion (review B1)', async () => {
    // A USD draft (its first line's currency) with the SYP visit at 10% off: 1153.85 → 1154 and
    // 1038.46 → 1038 in minor units, 10.05% if measured after rounding.
    const { patientId } = await openedFor(w, '09:50');
    const empty = parsed(await openOf(w, { patientId }), 201);
    const usd = parsed(
      await putOf(w, empty, { lines: [{ serviceId: w.services.implant, quantity: 1 }] }),
    );
    const converted = parsed(
      await putOf(w, usd, { lines: [visitLine({ kind: 'percent', value: '10' })] }),
    );
    expect(converted.currency).toBe('USD');
    expect(converted.discountReasonCode).toBeNull();
    expect((await issueOf(w, converted)).statusCode).toBe(200);
  });
});
