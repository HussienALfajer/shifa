// Spec A-09 criteria 8 and 3 (slice A-09-03; contract rows «تذكير الأقساط»): the day before an
// installment, from 10:00 to noon on the branch's clock, one reminder for a chart however many
// installments fall on that day and without any amount; paid, voided or «لا تذكّر»: nothing goes; a
// clinic without WhatsApp gets it as a member's task; the invoice's plan says how each one stands.
import { randomUUID } from 'node:crypto';
import { type Invoice, ORIGINAL_WORDINGS } from '@shifa/contracts';
import { message, messageTask } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MessageEngine } from '../../src/modules/messaging/index.ts';
import { auditOf, dayPlus, planOf } from '../billing/credit-support.ts';
import { parsed, readOf, voided, voidOf } from '../billing/invoices-support.ts';
import {
  issuedFor,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
} from '../billing/payments-support.ts';
import { registered } from '../patients/support.ts';
import { DAY, moveTo } from '../queue/support.ts';
import { put } from '../scheduling/support.ts';
import { errorCode } from '../team/support.ts';

let w: PaymentWorld;

beforeAll(async () => {
  w = await paymentWorld(2026_12_9303);
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const TOMORROW = dayPlus(DAY, 1);
const LATER = dayPlus(DAY, 2);
const db = () => superuserDb(workerDatabaseName());

const round = async () => {
  await w.day.world.app.app.get(MessageEngine).run();
};

const chart = async () => (await registered(w.day.world, w.owner)).id;
const implant = (patientId: string) => issuedFor(w, patientId, [{ serviceId: w.services.implant }]);

/** An issued invoice of 50 USD with 20 due on `first` and 30 on `second`. */
async function planned(first = TOMORROW, second = LATER) {
  const patientId = await chart();
  const invoice = await split(await implant(patientId), first, second);
  return { patientId, invoice };
}

const split = async (invoice: Invoice, first: string, second: string) =>
  parsed(
    await planOf(w, invoice, {
      downPayment: '0',
      installments: [
        { dueDate: first, amount: '2000' },
        { dueDate: second, amount: '3000' },
      ],
    }),
  );

const now = async (id: string) => parsed(await readOf(w, id));

const rowsOf = (patientId: string) =>
  db().select().from(message).where(eq(message.patientId, patientId));

const remind = (invoice: Invoice, on: boolean, cookie = w.desk.cookie, version = 1) =>
  put(
    w.day.world.app,
    `/billing/invoices/${invoice.id}/plan/reminders`,
    { commandId: randomUUID(), on, expectVersion: version },
    cookie,
  );

const pay = async (invoice: Invoice, amount: string) =>
  paid(await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount }] }));

describe("an installment's reminder", () => {
  it('goes once for a chart and a day, and only for what is still owed', async () => {
    const twice = await planned();
    await split(await implant(twice.patientId), TOMORROW, LATER);
    const settled = await planned();
    const voidedOne = await planned();
    const partly = await planned();
    const silent = await planned();
    const paidBefore = await planned();
    const moved = await planned();
    await pay(paidBefore.invoice, '2000');
    const quiet = parsed(await remind(silent.invoice, false));
    expect(quiet.plan?.reminders).toEqual({ on: false, clinicOn: true });
    expect(quiet.version).toBe(silent.invoice.version);

    await round();
    expect((await rowsOf(twice.patientId)).map((m) => [m.event, m.state, m.dueDay])).toEqual([
      ['installment', 'waiting', TOMORROW],
    ]);
    expect(await rowsOf(silent.patientId)).toEqual([]);
    expect(await rowsOf(paidBefore.patientId)).toEqual([]);
    const waiting = (await now(twice.invoice.id)).plan;
    expect(waiting?.installments.map((i) => i.reminder)).toEqual([
      { dueOn: DAY, state: 'waiting', at: null },
      { dueOn: TOMORROW, state: 'waiting', at: null },
    ]);
    const still = (await now(silent.invoice.id)).plan;
    expect(still?.installments.map((i) => i.reminder)).toEqual([null, null]);

    // Between the plan and the send: paid, voided, moved to another day, part of it paid.
    await pay(settled.invoice, '2000');
    voided(await voidOf(w, await now(voidedOne.invoice.id), {}));
    await pay(partly.invoice, '1999');
    await split(moved.invoice, LATER, dayPlus(DAY, 3));
    await moveTo(w.day, '09:55');
    await round();
    expect((await rowsOf(twice.patientId))[0]?.state).toBe('waiting');
    await moveTo(w.day, '12:01');
    await round();
    for (const one of [settled, voidedOne, moved]) {
      expect((await rowsOf(one.patientId)).map((m) => [m.state, m.reason])).toEqual([
        ['dropped', 'settled'],
      ]);
    }
    // No WhatsApp here: whoever still owes is on the members' list, once.
    for (const one of [twice, partly]) {
      const [row, ...more] = await rowsOf(one.patientId);
      expect(more).toEqual([]);
      expect(row?.state).toBe('manual');
      const tasks = await db()
        .select()
        .from(messageTask)
        .where(eq(messageTask.messageId, row?.id ?? ''));
      expect(tasks.map((t) => t.reason)).toEqual(['whatsapp_stopped']);
      expect((await now(one.invoice.id)).plan?.installments[0]?.reminder).toMatchObject({
        dueOn: DAY,
        state: 'manual',
      });
    }
  });

  it('holds no amount in its original wordings', () => {
    const texts = ORIGINAL_WORDINGS.installment;
    expect(texts.length).toBeGreaterThan(0);
    for (const text of texts) expect(text).not.toMatch(/amount|مبلغ|\d/i);
  });
});

describe('PUT /billing/invoices/:id/plan/reminders', () => {
  it('needs the plan as it stands, a plan, and someone who may change it; audited', async () => {
    const { invoice } = await planned(dayPlus(DAY, 5), dayPlus(DAY, 6));
    expect(errorCode(await remind(invoice, false, w.desk.cookie, 7))).toBe('stale');
    expect((await remind(invoice, false, w.assistant.cookie)).statusCode).toBe(403);
    expect((await remind(invoice, false, w.foreign.owner.cookie)).statusCode).toBe(404);
    const bare = await implant(await chart());
    expect((await remind(bare, false)).statusCode).toBe(404);
    const off = parsed(await remind(invoice, false));
    expect(off.plan?.version).toBe(invoice.plan?.version);
    // Asked again, or late: it already stands.
    expect(parsed(await remind(invoice, false, w.desk.cookie, 9)).plan?.reminders.on).toBe(false);
    const on = parsed(await remind(invoice, true));
    expect(on.plan?.installments[0]?.reminder).toEqual({
      dueOn: dayPlus(DAY, 4),
      state: 'waiting',
      at: null,
    });
    const audited = (await auditOf(w.day.clinic.clinicId, 'billing.plan_reminders_changed')).filter(
      (a) => a.targetId === invoice.id,
    );
    expect(audited.map((a) => (a.data as { on: boolean }).on)).toEqual([false, true]);
  });
});

// Last: it takes the clock past noon. That nothing goes in the evening quiet: timing.test.ts.
describe('a plan made on the day before', () => {
  it('is reminded of the same day', async () => {
    const late = await planned();
    await moveTo(w.day, '12:40');
    await round();
    expect((await rowsOf(late.patientId))[0]?.state).toBe('manual');
  });
});
