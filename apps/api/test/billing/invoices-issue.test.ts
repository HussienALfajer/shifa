// Spec A-06 criteria 3, 13, 33, 36, 53 (slice A-06-04b; contract rows «إصدار ودفع» (`issued`), Void
// (`voidUnpaid`, `voidPaid`), Lab cost on a line): an issue takes the clinic's next number of the
// year, never reused, also under concurrent issues; an issued invoice changes only by a void with
// a reason code (`billing.void`), which refuses an invoice with payments and opens a new draft with
// the same lines when asked; the lab cost of an issued line is set by anyone but its doctor; the
// first issue locks the base currency; audit rows carry codes only.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DAY } from '../queue/support.ts';
import { get } from '../scheduling/support.ts';
import {
  commandOf,
  type InvoiceWorld,
  invoiceAudit,
  invoiceError,
  invoiceWorld,
  issueOf,
  labCostOf,
  markPaid,
  openedFor,
  openOf,
  parsed,
  putOf,
  voided,
  voidOf,
} from './invoices-support.ts';

let w: InvoiceWorld;
// The branch's year: on 31 December from 18:00 UTC it is already the next one.
const YEAR = DAY.slice(0, 4);

beforeAll(async () => {
  w = await invoiceWorld(2026_12_73);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const numberOf = (n: number) => `${YEAR}-${String(n).padStart(6, '0')}`;

describe('POST /billing/invoices/:id/issue', () => {
  it('numbers the clinic’s invoices of the year from 1, locks the base and replays', async () => {
    const { invoice } = await openedFor(w, '09:00');
    const command = commandOf(w);
    const issued = parsed(await issueOf(w, invoice, w.desk.cookie, command));
    expect(issued).toMatchObject({ state: 'issued', number: numberOf(1), version: 1 });
    expect(issued.issuedAt).toEqual(expect.any(String));
    expect(issued.issuedByName).toEqual(expect.any(String));
    // The same command again answers the same invoice.
    const replay = parsed(await issueOf(w, invoice, w.desk.cookie, command));
    expect(replay).toMatchObject({ number: numberOf(1), version: 1 });
    // An issued invoice is changed only by a void.
    const put = await putOf(w, issued, { lines: [] });
    expect(put.statusCode).toBe(409);
    expect(invoiceError(put).code).toBe('not_draft');
    // The first posting locks the base currency (criterion 3).
    const settings = await get(w.day.world.app, '/billing/settings', w.owner);
    expect(settings.json<{ base: { locked: boolean } }>().base.locked).toBe(true);
    const rows = (await invoiceAudit(w.day.clinic.clinicId)).filter(
      (r) => r.event === 'billing.invoice_issued',
    );
    expect(rows.at(-1)?.data).toEqual({ currency: 'SYP', lines: 1, discounted: false });
  });

  it('refuses an empty draft', async () => {
    const { invoice } = await openedFor(w, '09:10');
    const empty = parsed(await putOf(w, invoice, { lines: [] }));
    const res = await issueOf(w, empty);
    expect(res.statusCode).toBe(409);
    expect(invoiceError(res).code).toBe('empty_invoice');
  });

  it('gives concurrent issues distinct numbers in sequence, never reused after a void', async () => {
    const drafts = [];
    for (const time of ['09:20', '09:30', '09:40', '09:50', '10:00']) {
      drafts.push((await openedFor(w, time)).invoice);
    }
    const answers = await Promise.all(drafts.map((d) => issueOf(w, d)));
    const issued = answers.map((r) => parsed(r));
    const numbers = issued.map((i) => i.number).sort();
    expect(new Set(numbers).size).toBe(5);
    expect(numbers).toEqual([2, 3, 4, 5, 6].map(numberOf));
    // A voided invoice keeps its number; the next issue takes a new one.
    const last = issued.find((i) => i.number === numberOf(6));
    if (!last) throw new Error('no sixth invoice');
    const gone = voided(await voidOf(w, last, { reasonCode: 'duplicate' }));
    expect(gone.invoice).toMatchObject({ state: 'voided', number: last.number });
    const next = (await openedFor(w, '10:10')).invoice;
    expect(parsed(await issueOf(w, next)).number).toBe(numberOf(7));
  });
});

describe('POST /billing/invoices/:id/void', () => {
  it('needs `billing.void` and a reason, keeps the note off the audit row', async () => {
    const { invoice } = await openedFor(w, '10:20');
    const issued = parsed(await issueOf(w, invoice));
    const desk = await voidOf(w, issued, {}, w.desk.cookie);
    expect(desk.statusCode).toBe(403);
    const result = voided(
      await voidOf(w, issued, { reasonCode: 'wrong_patient', note: 'سجّلت على ملف أخيها' }),
    );
    expect(result.replacement).toBeNull();
    expect(result.invoice).toMatchObject({
      state: 'voided',
      totals: { balance: { minor: '0' } },
      voided: { reasonCode: 'wrong_patient', note: 'سجّلت على ملف أخيها', replacedById: null },
    });
    const again = await voidOf(w, result.invoice, {});
    expect(again.statusCode).toBe(409);
    expect(invoiceError(again).code).toBe('voided');
    const rows = (await invoiceAudit(w.day.clinic.clinicId)).filter(
      (r) => r.event === 'billing.invoice_voided' && r.targetId === invoice.id,
    );
    expect(rows.map((r) => r.data)).toEqual([{ reasonCode: 'wrong_patient', replaced: false }]);
    expect(JSON.stringify(rows)).not.toContain('أخيها');
  });

  it('opens a new draft with the same lines when asked (improvement 12)', async () => {
    const { invoice } = await openedFor(w, '10:30');
    const two = parsed(
      await putOf(w, invoice, {
        lines: [
          { id: invoice.lines[0]?.id, serviceId: w.services.visit, quantity: 1 },
          { serviceId: w.services.implant, quantity: 1 },
        ],
      }),
    );
    const issued = parsed(await issueOf(w, two));
    const result = voided(await voidOf(w, issued, { reopenWithLines: true }));
    const replacement = result.replacement;
    expect(replacement).toMatchObject({
      state: 'draft',
      number: null,
      replacesId: invoice.id,
      appointmentId: invoice.appointmentId,
      currency: 'SYP',
    });
    expect(replacement?.lines.map((l) => [l.serviceId, l.unitPrice])).toEqual(
      issued.lines.map((l) => [l.serviceId, l.unitPrice]),
    );
    expect(result.invoice.voided?.replacedById).toBe(replacement?.id);
  });

  it('refuses an invoice with payments until they are refunded or credited (gap 25)', async () => {
    const { invoice } = await openedFor(w, '10:40');
    const issued = parsed(await issueOf(w, invoice));
    await markPaid(invoice.id, { paidMinor: 50000n, currencyLock: 'payment' });
    const res = await voidOf(w, issued, {});
    expect(res.statusCode).toBe(409);
    expect(invoiceError(res)).toMatchObject({
      code: 'has_payments',
      paid: { currency: 'SYP', minor: '50000' },
    });
  });

  it('voids a draft too, and a voided draft frees its appointment for a new one', async () => {
    const { invoice, appointmentId, patientId } = await openedFor(w, '10:50');
    voided(await voidOf(w, invoice, { reasonCode: 'other' }));
    const fresh = parsed(await openOf(w, { appointmentId, patientId }), 201);
    expect(fresh.id).not.toBe(invoice.id);
  });

  it('answers an appointment’s issued or paid invoice instead of a second draft', async () => {
    const { invoice, appointmentId, patientId } = await openedFor(w, '11:10');
    const issued = parsed(await issueOf(w, invoice));
    const again = parsed(await openOf(w, { appointmentId, patientId }), 201);
    expect(again).toMatchObject({ id: invoice.id, state: 'issued', version: issued.version });
    await markPaid(invoice.id, { paidMinor: 50_000n });
    const paid = parsed(await openOf(w, { appointmentId, patientId }), 201);
    expect(paid).toMatchObject({ id: invoice.id, state: 'partly_paid' });
    // Without the appointment (from the chart) another charge still gets its own draft.
    const other = parsed(await openOf(w, { patientId }), 201);
    expect(other).toMatchObject({ state: 'draft', appointmentId: null });
  });
});

describe('PUT /billing/invoices/:id/lines/:lineId/lab-cost (gap 61)', () => {
  it('sets an issued line’s lab cost, never by its own doctor, never on a void', async () => {
    const { invoice } = await openedFor(w, '11:00');
    const issued = parsed(await issueOf(w, invoice));
    const lineId = issued.lines[0]?.id ?? '';
    const own = await labCostOf(w, issued, lineId, '5000', w.doctor.cookie);
    expect(own.statusCode).toBe(403);
    expect(invoiceError(own).code).toBe('own_line');
    const set = parsed(await labCostOf(w, issued, lineId, '5000'));
    expect(set.lines[0]?.labCost).toEqual({ currency: 'SYP', minor: '5000' });
    expect(set.version).toBe(issued.version + 1);
    const stale = await labCostOf(w, issued, lineId, '6000');
    expect(stale.statusCode).toBe(409);
    expect(invoiceError(stale).code).toBe('stale');
    const audit = (await invoiceAudit(w.day.clinic.clinicId)).filter(
      (r) => r.event === 'billing.lab_cost_set' && r.targetId === invoice.id,
    );
    expect(audit.map((r) => r.data)).toEqual([{ currency: 'SYP', cleared: false }]);
    const gone = voided(await voidOf(w, set, {}));
    const late = await labCostOf(w, gone.invoice, lineId, null);
    expect(late.statusCode).toBe(409);
    expect(invoiceError(late).code).toBe('voided');
  });
});
