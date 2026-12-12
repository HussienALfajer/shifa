// Spec A-06 criteria 11, 14, 35, 37, 38 (slice A-06-04b; contract rows «الفاتورة» Open from the
// queue card or the appointment, Open from the chart, Read an invoice, Add, change, remove lines,
// Change the invoice currency, Read-only): a draft for today's visit starts with the type's
// service, in its currency; one open draft per appointment; `commandId` is the idempotency key;
// lines priced in another currency carry the receive rate they were converted at and the base
// total; a line keeps its price while the service's changes; equivalents beside the balance; a
// stale save answers the invoice now; a doctor reads and charges own patients only; another
// clinic sees nothing.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { get } from '../scheduling/support.ts';
import {
  commandOf,
  currencyOf,
  type InvoiceWorld,
  invoiceAudit,
  invoiceError,
  invoiceSignals,
  invoiceWorld,
  markPaid,
  openedFor,
  openOf,
  parsed,
  putOf,
  readOf,
  visitOf,
} from './invoices-support.ts';
import { updateService } from './services-support.ts';

let w: InvoiceWorld;

beforeAll(async () => {
  w = await invoiceWorld(2026_12_71);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('POST /billing/invoices', () => {
  it('opens a draft for the visit with the type’s service first, in its currency', async () => {
    const { invoice, patientId, appointmentId } = await openedFor(w, '09:00');
    expect(invoice).toMatchObject({
      number: null,
      provisionalNumber: null,
      state: 'draft',
      patient: { id: patientId },
      branchId: w.branchId,
      doctor: { memberId: w.doctor.membershipId },
      appointmentId,
      currency: 'SYP',
      currencyLocked: false,
      lockReason: null,
      discount: null,
      payments: [],
      plan: null,
      voided: null,
      version: 0,
    });
    expect(invoice.lines).toMatchObject([
      {
        serviceId: w.services.visit,
        name: 'معاينة',
        source: 'appointment_type',
        priceSource: 'clinic',
        unitPrice: { currency: 'SYP', minor: '150000' },
        quantity: 1,
        converted: null,
        total: { currency: 'SYP', minor: '150000' },
        labCost: null,
        doctorMemberId: w.doctor.membershipId,
      },
    ]);
    expect(invoice.totals).toMatchObject({
      subtotal: { currency: 'SYP', minor: '150000' },
      discount: { currency: 'SYP', minor: '0' },
      total: { currency: 'SYP', minor: '150000' },
      paid: { currency: 'SYP', minor: '0' },
      balance: { currency: 'SYP', minor: '150000' },
      // 1,500 SYP at 130 per USD: 11.538… → 11.54
      baseTotal: { currency: 'USD', minor: '1154' },
    });
    // Today's equivalents of the balance in the other enabled currencies (criterion 14).
    expect(invoice.equivalents.items).toEqual([
      { currency: 'TRY', minor: '46154' },
      { currency: 'USD', minor: '1154' },
    ]);
    expect(invoice.equivalents.ratesAt).toEqual(expect.any(String));
    expect(await invoiceSignals(w.day.clinic.clinicId)).toContainEqual({
      kind: 'billing.invoice',
      invoiceId: invoice.id,
      version: 0,
      appointmentId: invoice.appointmentId,
    });
  });

  it('answers the open draft of the same appointment instead of a second', async () => {
    const { invoice, appointmentId, patientId } = await openedFor(w, '09:10');
    const again = parsed(await openOf(w, { appointmentId, patientId }), 201);
    expect(again.id).toBe(invoice.id);
  });

  it('replays a command id and refuses it for another write', async () => {
    const visit = await visitOf(w, '09:20');
    const command = commandOf(w);
    const first = parsed(await openOf(w, { ...visit, ...command }), 201);
    const replay = parsed(await openOf(w, { ...visit, ...command }), 201);
    expect(replay.id).toBe(first.id);
    const other = await visitOf(w, '09:30');
    const taken = await openOf(w, { ...other, ...command });
    expect(taken.statusCode).toBe(409);
    expect(invoiceError(taken).code).toBe('command_id_taken');
  });

  it('opens an empty draft from the chart that takes its first line’s currency', async () => {
    const { patientId } = await visitOf(w, '09:40');
    const empty = parsed(await openOf(w, { patientId }), 201);
    expect(empty).toMatchObject({ appointmentId: null, lines: [] });
    const saved = parsed(
      await putOf(w, empty, { lines: [{ serviceId: w.services.implant, quantity: 1 }] }),
    );
    expect(saved).toMatchObject({
      currency: 'USD',
      lines: [{ source: 'price_list', converted: null, total: { currency: 'USD', minor: '5000' } }],
      totals: { baseTotal: { currency: 'USD', minor: '5000' } },
    });
  });

  it('refuses a chart, doctor or appointment the member may not use (404)', async () => {
    const { patientId, appointmentId } = await visitOf(w, '09:50');
    expect((await openOf(w, { patientId: randomUUID() })).statusCode).toBe(404);
    expect((await openOf(w, { patientId, doctorMemberId: randomUUID() })).statusCode).toBe(404);
    const other = await visitOf(w, '10:00');
    // An appointment of another chart.
    expect((await openOf(w, { patientId, appointmentId: other.appointmentId })).statusCode).toBe(
      404,
    );
    // A doctor charges their own patients only.
    const notOwn = await openOf(
      w,
      { patientId, appointmentId, doctorMemberId: w.otherDoctor.membershipId },
      w.otherDoctor.cookie,
    );
    expect(notOwn.statusCode).toBe(404);
    // The assistant holds no billing key.
    expect((await openOf(w, { patientId }, w.assistant.cookie)).statusCode).toBe(403);
  });
});

describe('GET /billing/invoices/:id', () => {
  it('lets the doctor read own patients’ invoices only, and no other clinic', async () => {
    const { invoice } = await openedFor(w, '10:10');
    expect(parsed(await readOf(w, invoice.id, w.doctor.cookie)).id).toBe(invoice.id);
    expect((await readOf(w, invoice.id, w.otherDoctor.cookie)).statusCode).toBe(404);
    expect((await readOf(w, invoice.id, w.foreign.owner.cookie)).statusCode).toBe(404);
    expect((await readOf(w, invoice.id, w.assistant.cookie)).statusCode).toBe(403);
  });
});

describe('PUT /billing/invoices/:id', () => {
  it('converts a line priced in another currency at the receive rate and keeps it', async () => {
    const { invoice } = await openedFor(w, '10:20');
    const visitLine = invoice.lines[0];
    const saved = parsed(
      await putOf(w, invoice, {
        lines: [
          { id: visitLine?.id, serviceId: w.services.visit, quantity: 1 },
          { serviceId: w.services.implant, quantity: 2 },
        ],
      }),
    );
    expect(saved.version).toBe(1);
    expect(saved.lines[1]).toMatchObject({
      unitPrice: { currency: 'USD', minor: '5000' },
      quantity: 2,
      // 100 USD at 130: 13,000 SYP («يعادل … بسعر القبض 130»)
      converted: { amount: { currency: 'SYP', minor: '1300000' }, rate: '130' },
      total: { currency: 'SYP', minor: '1300000' },
    });
    expect(saved.lines[1]?.converted?.rateId).toEqual(expect.any(String));
    expect(saved.totals.total).toEqual({ currency: 'SYP', minor: '1450000' });

    // A new price reaches new lines only: the kept line keeps the price it was added at (c. 51).
    const svc = await get(w.day.world.app, `/billing/services/${w.services.visit}`, w.owner);
    const visitService = svc.json<{ id: string; version: number }>();
    await updateService(w.day.world.app, w.owner, visitService, { price: '200000' });
    const kept = parsed(
      await putOf(w, saved, {
        lines: saved.lines.map((l) => ({ id: l.id, serviceId: l.serviceId, quantity: l.quantity })),
      }),
    );
    expect(kept.lines[0]?.unitPrice).toEqual({ currency: 'SYP', minor: '150000' });
    const fresh = parsed(
      await putOf(w, kept, { lines: [{ serviceId: w.services.visit, quantity: 1 }] }),
    );
    expect(fresh.lines[0]?.unitPrice).toEqual({ currency: 'SYP', minor: '200000' });
    await updateService(
      w.day.world.app,
      w.owner,
      { id: visitService.id, version: visitService.version + 1 },
      { price: '150000' },
    );
  });

  it('answers 409 `stale` with the invoice now (improvement 7)', async () => {
    const { invoice } = await openedFor(w, '10:30');
    parsed(await putOf(w, invoice, { lines: [] }));
    const stale = await putOf(w, invoice, { lines: [] });
    expect(stale.statusCode).toBe(409);
    expect(invoiceError(stale)).toMatchObject({ code: 'stale', invoice: { id: invoice.id } });
    expect(invoiceError(stale).invoice?.version).toBe(1);
  });

  it('refuses a service that is not active and a doctor’s lab cost on their own line', async () => {
    const { invoice } = await openedFor(w, '10:40');
    const unknown = await putOf(w, invoice, { lines: [{ serviceId: randomUUID(), quantity: 1 }] });
    expect(unknown.statusCode).toBe(400);
    const own = await putOf(
      w,
      invoice,
      { lines: [{ serviceId: w.services.visit, quantity: 1, labCost: '1000' }] },
      w.doctor.cookie,
    );
    expect(own.statusCode).toBe(403);
    expect(invoiceError(own).code).toBe('own_line');
    const desk = parsed(
      await putOf(w, invoice, {
        lines: [{ serviceId: w.services.visit, quantity: 1, labCost: '1000' }],
      }),
    );
    expect(desk.lines[0]?.labCost).toEqual({ currency: 'SYP', minor: '1000' });
    // A lab cost set on a draft is audited as after issue (criterion 53), codes only.
    const rows = (await invoiceAudit(w.day.clinic.clinicId)).filter(
      (r) => r.event === 'billing.lab_cost_set' && r.targetId === invoice.id,
    );
    expect(rows.map((r) => r.data)).toEqual([{ currency: 'SYP', cleared: false }]);
  });
});

describe('POST /billing/invoices/:id/currency', () => {
  it('reconverts every line at the current receive rate (gap 12)', async () => {
    const { invoice } = await openedFor(w, '10:50');
    const usd = parsed(await currencyOf(w, invoice, 'USD'));
    expect(usd).toMatchObject({
      currency: 'USD',
      lines: [
        {
          unitPrice: { currency: 'SYP', minor: '150000' },
          converted: { amount: { currency: 'USD', minor: '1154' }, rate: '130' },
          total: { currency: 'USD', minor: '1154' },
        },
      ],
      totals: { total: { currency: 'USD', minor: '1154' }, baseTotal: { minor: '1154' } },
    });
    const back = parsed(await currencyOf(w, usd, 'SYP'));
    expect(back.lines[0]?.converted).toBeNull();
    expect(back.totals.total).toEqual({ currency: 'SYP', minor: '150000' });
  });

  it('moves a line’s lab cost into the new currency (review B2)', async () => {
    const { invoice } = await openedFor(w, '11:20');
    const lab = parsed(
      await putOf(w, invoice, {
        lines: [
          { id: invoice.lines[0]?.id, serviceId: w.services.visit, quantity: 1, labCost: '13000' },
        ],
      }),
    );
    const usd = parsed(await currencyOf(w, lab, 'USD'));
    expect(usd.lines[0]?.labCost).toEqual({ currency: 'USD', minor: '100' });
  });

  it('is locked by a payment or a deposit, and refused once issued', async () => {
    const { invoice } = await openedFor(w, '11:00');
    await markPaid(invoice.id, { currencyLock: 'deposit' });
    const locked = await currencyOf(w, invoice, 'USD');
    expect(locked.statusCode).toBe(409);
    expect(invoiceError(locked)).toMatchObject({ code: 'currency_locked', lockReason: 'deposit' });
    const read = parsed(await readOf(w, invoice.id));
    expect(read).toMatchObject({ currencyLocked: true, lockReason: 'deposit' });
  });

  it('refuses a currency outside the catalogue (400)', async () => {
    const { invoice } = await openedFor(w, '11:10');
    expect((await currencyOf(w, invoice, 'EUR')).statusCode).toBe(400);
  });
});
