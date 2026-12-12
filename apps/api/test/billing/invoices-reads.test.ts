// Spec A-06 criteria 14, 31, 34, 38, 51 (slice A-06-04b; contract rows «بانتظار الدفع اليوم», Print
// A5, Frequent chips, the queue card's «فاتورة» (`QueueEntry.invoice`), and A-06-04a's counts that
// read invoice lines, OD-194): today's drafts and unpaid invoices of a branch with their
// equivalents; the A5 print data; the doctor's four most used services of the last 30 days; a
// service's use count and today's drafts holding it; the queue card's invoice for members who see
// billing, absent for the others.
import { BranchServiceList, InvoicePrint, QueueToday, UnpaidInvoiceList } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { todayOf } from '../queue/support.ts';
import { get } from '../scheduling/support.ts';
import {
  type InvoiceWorld,
  invoiceWorld,
  issueOf,
  openedFor,
  parsed,
  putOf,
  voidOf,
} from './invoices-support.ts';

let w: InvoiceWorld;

beforeAll(async () => {
  w = await invoiceWorld(2026_12_74);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('GET /billing/invoices?state=unpaid_today', () => {
  it('lists today’s drafts and unpaid invoices of the branch, not voided ones', async () => {
    const draft = (await openedFor(w, '09:00')).invoice;
    const issued = parsed(await issueOf(w, (await openedFor(w, '09:10')).invoice));
    const gone = (await openedFor(w, '09:20')).invoice;
    await voidOf(w, gone, {});
    const res = await get(
      w.day.world.app,
      `/billing/invoices?branchId=${w.branchId}&state=unpaid_today`,
      w.desk.cookie,
    );
    expect(res.statusCode).toBe(200);
    const list = UnpaidInvoiceList.parse(res.json());
    const ids = list.items.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining([draft.id, issued.id]));
    expect(ids).not.toContain(gone.id);
    expect(list.items.find((i) => i.id === issued.id)).toMatchObject({
      number: issued.number,
      state: 'issued',
      balance: { currency: 'SYP', minor: '150000' },
      equivalents: { items: [{ currency: 'TRY' }, { currency: 'USD', minor: '1154' }] },
      doctor: { memberId: w.doctor.membershipId },
    });
    // The other doctor sees none of these charts.
    const theirs = await get(
      w.day.world.app,
      `/billing/invoices?branchId=${w.branchId}&state=unpaid_today`,
      w.otherDoctor.cookie,
    );
    expect(UnpaidInvoiceList.parse(theirs.json()).items.map((i) => i.id)).not.toContain(draft.id);
  });
});

describe('GET /billing/invoices/:id/print', () => {
  it('answers the A5 print data, a reprint marked as a copy', async () => {
    const { invoice } = await openedFor(w, '09:30');
    const two = parsed(
      await putOf(w, invoice, {
        lines: [
          { id: invoice.lines[0]?.id, serviceId: w.services.visit, quantity: 1 },
          {
            serviceId: w.services.implant,
            quantity: 1,
            discount: { kind: 'percent', value: '10' },
          },
        ],
      }),
    );
    const issued = parsed(await issueOf(w, two));
    const res = await get(w.day.world.app, `/billing/invoices/${issued.id}/print`, w.desk.cookie);
    expect(res.statusCode).toBe(200);
    const print = InvoicePrint.parse(res.json());
    expect(print).toMatchObject({
      number: issued.number,
      state: 'issued',
      patient: { id: issued.patient.id },
      lines: [
        { name: 'معاينة', quantity: 1, discount: null, total: { minor: '150000' } },
        {
          name: 'زرعة',
          unitPrice: { currency: 'USD', minor: '5000' },
          discount: { currency: 'SYP', minor: '65000' },
          total: { currency: 'SYP', minor: '585000' },
        },
      ],
      totals: { total: { minor: '735000' } },
      plan: null,
      copy: null,
      sypDisplay: false,
    });
    expect(print.clinicName.length).toBeGreaterThan(0);
    expect(print.branchName.length).toBeGreaterThan(0);
    expect(print.ratesFooter.map((r) => [r.currency, r.receive])).toEqual([
      ['SYP', '130'],
      ['TRY', '40'],
    ]);
    const copy = await get(
      w.day.world.app,
      `/billing/invoices/${issued.id}/print?copy=true`,
      w.desk.cookie,
    );
    expect(InvoicePrint.parse(copy.json()).copy?.printedAt).toEqual(expect.any(String));
  });
});

describe('the counts that read invoice lines (OD-194)', () => {
  it('answers the doctor’s most used services, the use count and today’s drafts', async () => {
    const { invoice } = await openedFor(w, '09:40');
    parsed(
      await putOf(w, invoice, {
        lines: [
          { serviceId: w.services.cleaning, quantity: 1 },
          { serviceId: w.services.cleaning, quantity: 1 },
          { serviceId: w.services.cleaning, quantity: 1 },
          { serviceId: w.services.implant, quantity: 1 },
        ],
      }),
    );
    const res = await get(
      w.day.world.app,
      `/billing/services/frequent?doctorMemberId=${w.doctor.membershipId}&branchId=${w.branchId}`,
      w.desk.cookie,
    );
    expect(res.statusCode).toBe(200);
    const items = BranchServiceList.parse(res.json()).items;
    expect(items.length).toBeLessThanOrEqual(4);
    // «معاينة» on every earlier draft of this doctor comes first, then «تنظيف» (three lines) before «زرعة» (two).
    expect(items.map((s) => s.id).slice(0, 2)).toEqual([w.services.visit, w.services.cleaning]);
    const other = await get(
      w.day.world.app,
      `/billing/services/frequent?doctorMemberId=${w.otherDoctor.membershipId}&branchId=${w.branchId}`,
      w.desk.cookie,
    );
    expect(BranchServiceList.parse(other.json()).items).toEqual([]);

    const svc = await get(w.day.world.app, `/billing/services/${w.services.cleaning}`, w.owner);
    expect(svc.json()).toMatchObject({ usedCount: 3, draftsAffected: 1 });
  });
});

describe('the queue card’s invoice (`QueueEntry.invoice`)', () => {
  it('shows the appointment’s invoice to the desk and nothing to the assistant', async () => {
    // The other doctor's card: this file's earlier visits fill the doctor's five shown «لم يصل».
    const { invoice, appointmentId } = await openedFor(w, '09:50', w.otherDoctor);
    const entryOf = async (cookie: string) => {
      const res = await todayOf(w.day.world.app, cookie, w.branchId);
      const body = QueueToday.parse(res.json());
      return body.cards
        .flatMap((c) => [c.inRoom, ...c.waiting, ...c.notArrived, ...c.exits])
        .find((e) => e?.appointmentId === appointmentId);
    };
    expect((await entryOf(w.desk.cookie))?.invoice).toEqual({
      id: invoice.id,
      state: 'draft',
      number: null,
    });
    const seen = await entryOf(w.assistant.cookie);
    expect(seen).toBeDefined();
    expect(seen && 'invoice' in seen).toBe(false);
  });
});
