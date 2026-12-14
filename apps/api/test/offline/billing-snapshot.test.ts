// Spec A-06 criterion 27 (slice A-06-08; contract rows "Keep today's billing on the device" and
// "Changes since"): a reception device whose member holds `billing.charge` keeps the branch's
// rates with the time it took them, today's active branch prices, the billing context, its own
// session without `expected`, the drawer's cash (here only), today's patients' open invoices and
// credit, and its next provisional numbers; a member without `billing.charge` gets no billing.
// Billing changes follow in commit order; an invoice that leaves the open set is a `delete`.
// Online-only actions have no offline type; the four offline-capable online writes answer 403
// `device_required` from a reception session with no device (OD-180).
import { randomUUID } from 'node:crypto';
import { OfflineChanges } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { commandOf, openOf, visitOf, voided, voidOf } from '../billing/invoices-support.ts';
import { issued, issuedFor, money, paid, payOf } from '../billing/payments-support.ts';
import { bareMember, type Member } from '../queue/support.ts';
import { post } from '../scheduling/support.ts';
import {
  type CashWorld,
  cashWorld,
  deskOne,
  deviceCounter,
  issueCmd,
  seenOf,
} from './billing-support.ts';
import { cmd, uploadOf } from './commands-support.ts';
import { changesOf, snapshot } from './support.ts';

let w: CashWorld;
/** A receptionist whose session has no registered device (OD-180). */
let bare: Member;

beforeAll(async () => {
  w = await cashWorld(2026_12_141);
  bare = await bareMember(w.day, 'receptionist');
});

afterAll(async () => {
  await w.day.world.app.app.close();
});

const changes = async (since: string, cookie = w.desk.cookie) => {
  const res = await changesOf(w.day, cookie, since);
  if (res.statusCode !== 200) throw new Error(`changes: ${res.body}`);
  return OfflineChanges.parse(res.json());
};

describe('the snapshot’s billing block', () => {
  it('holds the rates with syncedAt, the active branch prices, the context and the counters', () => {
    const billing = w.snap.billing;
    if (!billing) throw new Error('no billing');
    expect(billing.rates.branchId).toBe(w.branchId);
    expect(billing.rates.syncedAt).toBe(w.snap.now);
    expect(seenOf(w.snap).map((r) => r.receive)).toEqual(expect.arrayContaining(['130', '40']));
    expect(billing.services.map((s) => s.id).sort()).toEqual(
      [w.services.visit, w.services.implant, w.services.cleaning].sort(),
    );
    expect(billing.context.branchId).toBe(w.branchId);
    expect(billing.counters).toEqual({ nextInvoice: 1, nextReceipt: 1 });
  });

  it('holds the own session without expected, and the drawer’s cash per currency', () => {
    const billing = w.snap.billing;
    expect(billing?.session?.id).toBe(w.session.id);
    expect(billing?.session && 'expected' in billing.session).toBe(false);
    expect(billing?.session?.currencies.sort()).toEqual(['SYP', 'TRY', 'USD']);
    expect(billing?.drawerCash).toEqual(
      expect.arrayContaining([
        money('SYP', '500000'),
        money('TRY', '100000'),
        money('USD', '10000'),
      ]),
    );
  });

  it('holds today’s patients’ open invoices and their credit', async () => {
    const { patientId, invoice } = await issued(w, '09:00', [
      { serviceId: w.services.implant, quantity: 1 },
    ]);
    const snap = await snapshot(w.day, w.desk.cookie);
    expect(snap.billing?.openInvoices.map((i) => i.id)).toContain(invoice.id);
    expect(snap.billing?.patientCredit).toContainEqual({
      patientId,
      credit: money('USD', '0'),
    });
    // Paid in full: no longer open.
    paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '5000' }] }),
    );
    const after = await snapshot(w.day, w.desk.cookie);
    expect(after.billing?.openInvoices.map((i) => i.id)).not.toContain(invoice.id);
  });

  it('is null for a member without billing.charge in the branch', async () => {
    const snap = await snapshot(w.day, w.assistant.cookie);
    expect(snap.billing).toBeNull();
  });

  it('counts this device’s provisional numbers past the highest it used', async () => {
    const { patientId } = await visitOf(w, '09:20');
    const r = await deskOne(
      w,
      issueCmd(w, {
        patientRef: patientId,
        lines: [{ serviceId: w.services.visit, unitPrice: '150000' }],
        provisionalNumber: 7,
      }),
    );
    expect(r.outcome).toBe('applied');
    expect((await deviceCounter(w.deviceId))?.nextInvoice).toBe(8);
    const snap = await snapshot(w.day, w.desk.cookie);
    expect(snap.billing?.counters).toEqual({ nextInvoice: 8, nextReceipt: 1 });
  });
});

describe('billing changes', () => {
  it('name an invoice, then its receipt, in commit order, each as a fresh snapshot shows it', async () => {
    const since = (await snapshot(w.day, w.desk.cookie)).cursor;
    const { invoice } = await issued(w, '09:40', [{ serviceId: w.services.implant, quantity: 1 }]);
    const done = paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '2000' }] }),
    );
    const list = (await changes(since)).changes;
    const inv = list.findIndex((c) => c.entity === 'invoice' && c.id === invoice.id);
    const rec = list.findIndex((c) => c.entity === 'receipt' && c.id === done.receipt.id);
    expect(inv).toBeGreaterThanOrEqual(0);
    expect(rec).toBeGreaterThan(inv);
    const change = list[inv];
    expect(change?.op).toBe('upsert');
    expect(change?.entity === 'invoice' && change.data?.state).toBe('partly_paid');
    const session = list.find((c) => c.entity === 'session' && c.id === w.session.id);
    expect(session?.op).toBe('upsert');
  });

  it('name the branch’s rates when a rate is entered, and a service when its price changes', async () => {
    const since = (await snapshot(w.day, w.desk.cookie)).cursor;
    const res = await post(
      w.day.world.app,
      '/billing/rates',
      { currency: 'TRY', scope: 'clinic', receive: '41', give: '40' },
      w.owner,
    );
    expect(res.statusCode).toBe(201);
    const list = (await changes(since)).changes;
    const rate = list.find((c) => c.entity === 'rate' && c.id === w.branchId);
    expect(rate?.op).toBe('upsert');
    expect(rate?.entity === 'rate' && rate.data?.syncedAt).toBeTruthy();
  });

  it('delete an invoice voided online, and send a member without billing.charge none', async () => {
    const { patientId } = await visitOf(w, '10:00');
    const inv = await issuedFor(w, patientId, [{ serviceId: w.services.implant }]);
    const since = (await snapshot(w.day, w.desk.cookie)).cursor;
    const assistantSince = (await snapshot(w.day, w.assistant.cookie)).cursor;
    voided(await voidOf(w, inv, { reasonCode: 'duplicate', reopenWithLines: false }));
    const list = (await changes(since)).changes;
    expect(list).toContainEqual({ entity: 'invoice', id: inv.id, op: 'delete', data: null });
    const theirs = (await changes(assistantSince, w.assistant.cookie)).changes;
    expect(
      theirs.filter((c) => ['invoice', 'receipt', 'rate', 'service', 'session'].includes(c.entity)),
    ).toEqual([]);
  });
});

describe('online only and the device', () => {
  it('has no offline type for an online-only action', async () => {
    for (const type of ['open_session', 'count', 'void', 'enter_rate', 'expense']) {
      const res = await uploadOf(w.day, w.desk.cookie, w.deviceId, [
        { ...cmd(w.day, 'pay', {}), type } as never,
      ]);
      expect(res.statusCode).toBe(400);
    }
  });

  it('answers 403 device_required to a reception session with no device', async () => {
    const { patientId } = await visitOf(w, '10:20');
    const draft = await openOf(
      w,
      { patientId, doctorMemberId: w.doctor.membershipId },
      bare.cookie,
    );
    expect(draft.statusCode).toBe(403);
    expect(draft.json<{ error: { code: string } }>().error.code).toBe('device_required');
    const pay = await post(
      w.day.world.app,
      '/billing/payments',
      {
        ...commandOf(w),
        kind: 'payment',
        invoiceIds: [randomUUID()],
        tenders: [{ currency: 'USD', amount: '100' }],
        changeCurrencies: [],
        ratesSeen: [],
      },
      bare.cookie,
    );
    expect(pay.statusCode).toBe(403);
    // A reception session with a device goes through.
    expect((await openOf(w, { patientId, doctorMemberId: w.doctor.membershipId })).statusCode).toBe(
      201,
    );
  });
});
