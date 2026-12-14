// Spec A-06 criteria 48, 49 and OD-208 (slice A-06-08; the offline billing conflicts): what the
// server learned while a device was offline never drops its money. Two devices paying one invoice
// keep both payments, the excess as the patient's credit (`overpaid_to_credit`); a refund already
// made online saves nothing (`refund_exceeds_paid`); a plan changed online spreads the payment
// oldest first (`allocated_oldest`); a voided invoice keeps the payment as credit
// (`invoice_voided_online`); a session counted meanwhile takes a late row outside the approved
// count, shown in the day's view (`session_closed`); a session left past its day keeps the payment
// and lists it (`session_past_day`); a session the member does not hold is `no_session`.
import { cashSessionCurrency } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { creditSum, dayPlus, planOf, refunded, refundOf } from '../billing/credit-support.ts';
import { voided, voidOf } from '../billing/invoices-support.ts';
import { issued, leftOpen, openSession, paid, payOf } from '../billing/payments-support.ts';
import { DAY } from '../queue/support.ts';
import { get, post } from '../scheduling/support.ts';
import {
  type CashWorld,
  cashWorld,
  type Desk,
  deskFor,
  deskOne,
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
let other: Desk;
let owner: Desk;

beforeAll(async () => {
  w = await cashWorld(2026_12_144);
  other = await deskFor(w, (await w.day.member('receptionist')).cookie);
  owner = await deskFor(w, w.owner);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const visitPaid = (time: string) => issued(w, time, [{ serviceId: w.services.visit }]);

describe('two devices pay one invoice', () => {
  it('keeps both payments and puts the excess to the credit with overpaid_to_credit', async () => {
    const { patientId, invoice } = await visitPaid('11:00');
    const pay = (provisionalNumber: number, desk?: Desk) =>
      payCmd(w, {
        invoiceRefs: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000' }],
        dueSeen: '150000',
        provisionalNumber,
        ...(desk ? { sessionId: desk.session.id } : {}),
      });
    const first = await deskOne(w, pay(21));
    expect(first.outcome).toBe('applied');
    expect(first.notice).toBeNull();
    const second = await oneFrom(w, other, pay(1, other));
    expect(second.outcome).toBe('applied');
    expect(second.notice?.code).toBe('overpaid_to_credit');
    expect(second.notice?.credit?.currency).toBe('USD');
    const credit = BigInt(second.notice?.credit?.minor ?? '0');
    expect(credit).toBeGreaterThan(0n);
    expect(await creditSum(patientId)).toBe(credit);
    expect((await invoiceRow(invoice.id)).state).toBe('paid');
    const late = await receiptRow(second.created?.receiptId ?? '');
    expect(late.sessionId).toBe(other.session.id);
    expect((await movementsOf(late.id)).map((m) => [m.kind, m.amountMinor])).toEqual([
      ['sale', 150000n],
    ]);
  });
});

describe('a refund already made online', () => {
  it('saves nothing and answers refund_exceeds_paid', async () => {
    const { invoice } = await visitPaid('11:20');
    const { receipt } = paid(
      await payOf(w, {
        invoiceIds: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000' }],
      }),
    );
    await openSession(w, w.accountant);
    refunded(
      await refundOf(w, {
        receiptId: receipt.id,
        lines: [{ currency: 'SYP', amount: '140000' }],
      }),
    );
    const before = await sessionRow(owner.session.id);
    const r = await oneFrom(
      w,
      owner,
      refundCmd(
        w,
        {
          receiptRef: receipt.id,
          refundLines: [{ currency: 'SYP', amount: '140000' }],
          sessionId: owner.session.id,
          provisionalNumber: 2,
        },
        owner.snap,
      ),
    );
    expect(r.outcome).toBe('conflict');
    expect(r.conflict?.code).toBe('refund_exceeds_paid');
    expect(r.created).toBeNull();
    expect(r.remaps).toEqual({});
    expect((await sessionRow(owner.session.id)).version).toBe(before.version);
  });
});

describe('a plan changed online', () => {
  it('applies the payment oldest first with allocated_oldest', async () => {
    const { invoice } = await issued(w, '11:40', [{ serviceId: w.services.implant }]);
    const res = await planOf(w, invoice, {
      downPayment: '1000',
      installments: [
        { dueDate: dayPlus(DAY, 30), amount: '2000' },
        { dueDate: dayPlus(DAY, 60), amount: '2000' },
      ],
    });
    expect(res.statusCode).toBe(200);
    const r = await deskOne(
      w,
      payCmd(w, {
        invoiceRefs: [invoice.id],
        tenders: [{ currency: 'USD', amount: '2000' }],
        dueSeen: '5000',
        provisionalNumber: 22,
      }),
    );
    expect(r.outcome).toBe('applied');
    expect(r.notice?.code).toBe('allocated_oldest');
    expect((await invoiceRow(invoice.id)).state).toBe('partly_paid');
  });
});

describe('an invoice voided online', () => {
  it('keeps the payment as the patient credit: invoice_voided_online', async () => {
    const { patientId, invoice } = await visitPaid('12:00');
    voided(await voidOf(w, invoice, {}));
    const r = await deskOne(
      w,
      payCmd(w, {
        invoiceRefs: [invoice.id],
        tenders: [{ currency: 'SYP', amount: '150000' }],
        dueSeen: '150000',
        provisionalNumber: 23,
      }),
    );
    expect(r.outcome).toBe('conflict');
    expect(r.conflict?.code).toBe('invoice_voided_online');
    expect(r.remaps.receiptNumber?.from).toBe(23);
    const rec = await receiptRow(r.created?.receiptId ?? '');
    expect(rec.sessionId).toBe(w.session.id);
    expect(await creditSum(patientId)).toBeGreaterThan(0n);
    expect((await invoiceRow(invoice.id)).state).toBe('voided');
  });
});

describe('a session the member does not hold', () => {
  it('rejects the payment: no_session', async () => {
    const { invoice } = await visitPaid('12:20');
    for (const sessionId of [freshId(), other.session.id]) {
      const r = await deskOne(
        w,
        payCmd(w, {
          invoiceRefs: [invoice.id],
          tenders: [{ currency: 'SYP', amount: '150000' }],
          dueSeen: '150000',
          provisionalNumber: 24,
          sessionId,
        }),
      );
      expect(r.outcome).toBe('rejected');
      expect(r.rejected?.code).toBe('no_session');
      expect(r.created).toBeNull();
    }
  });
});

const countsOf = (sessionId: string) =>
  superuserDb(workerDatabaseName())
    .select()
    .from(cashSessionCurrency)
    .where(eq(cashSessionCurrency.sessionId, sessionId))
    .orderBy(asc(cashSessionCurrency.currency));

describe('a session counted while the device was offline (OD-208)', () => {
  it('writes a late row outside the approved count, shown in the day view: session_closed', async () => {
    const { invoice } = await visitPaid('12:40');
    // The other desk counts its drawer exactly (the float and the first test's 150,000 SYP sale)
    // from another device: the session closes.
    const count = await post(
      w.day.world.app,
      `/billing/sessions/${other.session.id}/count`,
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
    expect(count.statusCode).toBe(200);
    expect((await sessionRow(other.session.id)).state).toBe('closed');
    const counted = await countsOf(other.session.id);

    const r = await oneFrom(
      w,
      other,
      payCmd(
        w,
        {
          invoiceRefs: [invoice.id],
          tenders: [{ currency: 'SYP', amount: '150000' }],
          dueSeen: '150000',
          provisionalNumber: 2,
          sessionId: other.session.id,
        },
        other.snap,
      ),
    );
    expect(r.outcome).toBe('conflict');
    expect(r.conflict?.code).toBe('session_closed');
    expect(r.conflict?.detail.at).not.toBeNull();
    const rec = await receiptRow(r.created?.receiptId ?? '');
    expect(rec.late).toBe(true);
    expect(rec.sessionId).toBe(other.session.id);
    expect((await movementsOf(rec.id)).map((m) => [m.kind, m.amountMinor, m.late])).toEqual([
      ['sale', 150000n, true],
    ]);
    expect((await invoiceRow(invoice.id)).state).toBe('paid');
    // The approved count is unchanged; the day shows the late cash for review.
    expect((await sessionRow(other.session.id)).state).toBe('closed');
    expect(await countsOf(other.session.id)).toEqual(counted);
    const day = await get(
      w.day.world.app,
      `/billing/sessions?branchId=${w.branchId}&date=${DAY}`,
      w.owner,
    );
    expect(day.statusCode).toBe(200);
    const syp = day
      .json<{ day: { currency: string; late: { minor: string } }[] }>()
      .day.find((c) => c.currency === 'SYP');
    expect(syp?.late).toEqual({ currency: 'SYP', minor: '150000' });
  });
});

describe('a session left open past its day', () => {
  it('keeps the payment in that session and lists it: session_past_day', async () => {
    // A member whose session was opened yesterday and never closed; their device took it.
    const member = await w.day.member('receptionist');
    const sessionId = await leftOpen(w, member);
    const snap = await snapshot(w.day, member.cookie);
    expect(snap.billing?.session?.id).toBe(sessionId);
    const desk: Desk = {
      cookie: member.cookie,
      deviceId: snap.deviceId ?? '',
      session: { id: sessionId } as Desk['session'],
      snap,
    };
    const { invoice } = await visitPaid('10:00');
    const r = await oneFrom(
      w,
      desk,
      payCmd(
        w,
        {
          invoiceRefs: [invoice.id],
          tenders: [{ currency: 'SYP', amount: '150000' }],
          dueSeen: '150000',
          provisionalNumber: 1,
          sessionId,
        },
        snap,
      ),
    );
    expect(r.outcome).toBe('conflict');
    expect(r.conflict?.code).toBe('session_past_day');
    const rec = await receiptRow(r.created?.receiptId ?? '');
    expect(rec.sessionId).toBe(sessionId);
    expect(rec.late).toBe(false);
    expect((await invoiceRow(invoice.id)).state).toBe('paid');
  });
});
