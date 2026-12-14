// Spec A-06 criteria 27, 28 (slice A-06-08; the offline billing command table rows `issue_invoice`
// and `pay`): an invoice issued offline and a payment referring to it by its command id are applied
// at sync in upload order by their online cores: final numbers, remaps of the provisional ones,
// the invoice and receipt ids for the reprint; a repeat answers the same result. A payment whose
// invoice command failed is `depends_on_failed`; a service made inactive since is applied at the
// stored price with a notice; a price the service never had is refused; a discount above the
// clinic's limit without the permission is `discount_above_limit`.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { visitOf } from '../billing/invoices-support.ts';
import { updateService } from '../billing/services-support.ts';
import { get } from '../scheduling/support.ts';
import {
  type CashWorld,
  cashWorld,
  deskOne,
  deskSync,
  invoiceRow,
  issueCmd,
  movementsOf,
  payCmd,
  receiptLinesOf,
  receiptRow,
} from './billing-support.ts';
import { sameAs, storedOf } from './commands-support.ts';

let w: CashWorld;

beforeAll(async () => {
  w = await cashWorld(2026_12_142);
});

afterAll(async () => {
  await w.day.world.app.app.close();
});

const FINAL = /^\d{4}-\d{6}$/;

describe('issue_invoice then pay', () => {
  it('applies both in order with final numbers, remaps and the ids for the reprint', async () => {
    const { patientId, appointmentId } = await visitOf(w, '09:00');
    const issue = issueCmd(w, {
      patientRef: patientId,
      appointmentId,
      lines: [{ serviceId: w.services.visit, unitPrice: '150000' }],
      provisionalNumber: 3,
    });
    const pay = payCmd(w, {
      invoiceRefs: [issue.commandId],
      tenders: [{ currency: 'SYP', amount: '150000' }],
      dueSeen: '150000',
      provisionalNumber: 5,
    });
    const [a, b] = await deskSync(w, [issue, pay]);
    expect(a?.commandId).toBe(issue.commandId);
    expect(a?.outcome).toBe('applied');
    expect(a?.remaps.invoiceNumber?.from).toBe(3);
    expect(a?.remaps.invoiceNumber?.to).toMatch(FINAL);
    const invoiceId = a?.created?.invoiceId ?? '';
    const inv = await invoiceRow(invoiceId);
    expect(inv.state).toBe('paid');
    expect(inv.provisionalNumber).toBe(3);
    expect(inv.provisionalDeviceId).toBe(w.deviceId);
    expect(inv.appointmentId).toBe(appointmentId);

    expect(b?.outcome).toBe('applied');
    expect(b?.remaps.receiptNumber?.from).toBe(5);
    expect(b?.remaps.receiptNumber?.to).toMatch(FINAL);
    expect(b?.created?.invoiceId).toBe(invoiceId);
    const rec = await receiptRow(b?.created?.receiptId ?? '');
    expect(rec.offline).toBe(true);
    expect(rec.provisionalNumber).toBe(5);
    expect(rec.provisionalDeviceId).toBe(w.deviceId);
    expect(rec.sessionId).toBe(w.session.id);
    expect(rec.late).toBe(false);
    const moves = await movementsOf(rec.id);
    expect(moves.map((m) => [m.kind, m.currency, m.amountMinor])).toEqual([
      ['sale', 'SYP', 150000n],
    ]);

    // A repeat answers the same results; nothing is written twice.
    const again = await deskSync(w, [issue, pay]);
    expect(again.map((r) => r.outcome)).toEqual(['replayed', 'replayed']);
    expect(again.map(sameAs)).toEqual([a, b].map((r) => r && sameAs(r)));
    expect(again[1]?.created).toEqual(b?.created);
    expect(await movementsOf(rec.id)).toHaveLength(1);
  });

  it('keeps the change the device gave, worked out against what it saw due', async () => {
    const { patientId } = await visitOf(w, '09:20');
    const issue = issueCmd(w, {
      patientRef: patientId,
      lines: [{ serviceId: w.services.implant, unitPrice: '5000' }],
      currency: 'USD',
      provisionalNumber: 4,
    });
    // 60 USD for 50: 10 USD back.
    const pay = payCmd(w, {
      invoiceRefs: [issue.commandId],
      tenders: [{ currency: 'USD', amount: '6000' }],
      changeCurrencies: ['USD'],
      dueSeen: '5000',
      provisionalNumber: 6,
    });
    const [, b] = await deskSync(w, [issue, pay]);
    expect(b?.outcome).toBe('applied');
    const lines = await receiptLinesOf(b?.created?.receiptId ?? '');
    expect(lines.map((l) => [l.direction, l.currency, l.amountMinor])).toEqual([
      ['in', 'USD', 6000n],
      ['out', 'USD', 1000n],
    ]);
  });

  it('rejects a payment whose invoice command did not apply: depends_on_failed', async () => {
    const { patientId } = await visitOf(w, '09:40');
    const issue = issueCmd(w, {
      patientRef: patientId,
      lines: [{ serviceId: w.services.visit, unitPrice: '150000' }],
      discount: { kind: 'percent', value: '90' },
      discountReasonCode: 'humanitarian',
      provisionalNumber: 8,
    });
    const pay = payCmd(w, {
      invoiceRefs: [issue.commandId],
      tenders: [{ currency: 'SYP', amount: '15000' }],
      dueSeen: '15000',
      provisionalNumber: 9,
    });
    const [a, b] = await deskSync(w, [issue, pay]);
    expect(a?.outcome).toBe('rejected');
    expect(a?.rejected?.code).toBe('discount_above_limit');
    expect(a?.created).toBeNull();
    expect(b?.outcome).toBe('rejected');
    expect(b?.rejected?.code).toBe('depends_on_failed');
  });

  it('applies a service made inactive since at the stored price, with service_inactive', async () => {
    const res = await get(w.day.world.app, `/billing/services/${w.services.cleaning}`, w.owner);
    const service = res.json<{ id: string; version: number }>();
    await updateService(w.day.world.app, w.owner, service, { active: false });
    const { patientId } = await visitOf(w, '10:00');
    const r = await deskOne(
      w,
      issueCmd(w, {
        patientRef: patientId,
        lines: [{ serviceId: w.services.cleaning, unitPrice: '20000' }],
        currency: 'TRY',
        provisionalNumber: 10,
      }),
    );
    expect(r.outcome).toBe('applied');
    expect(r.notice?.code).toBe('service_inactive');
    const inv = await invoiceRow(r.created?.invoiceId ?? '');
    expect(inv.totalMinor).toBe(20000n);
    expect(inv.state).toBe('issued');
  });

  it('refuses a unit price the service never had', async () => {
    const { patientId } = await visitOf(w, '10:20');
    const r = await deskOne(
      w,
      issueCmd(w, {
        patientRef: patientId,
        lines: [{ serviceId: w.services.visit, unitPrice: '100' }],
        provisionalNumber: 11,
      }),
    );
    expect(r.outcome).toBe('rejected');
    expect(r.rejected?.code).toBe('validation_failed');
  });

  it('stores each result with the command, ids and keys only', async () => {
    const rows = await storedOf(w.day.clinic.clinicId);
    const billing = rows.filter((r) => r.type === 'issue_invoice' || r.type === 'pay');
    expect(billing.length).toBeGreaterThan(0);
    for (const row of billing) expect(JSON.stringify(row.result)).not.toMatch(/[؀-ۿ]/);
  });
});
