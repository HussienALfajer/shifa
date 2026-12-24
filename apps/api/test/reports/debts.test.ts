// «الذمم» and «الأقساط» (spec A-12 criteria 11, 12, 51, 52, 56; slice A-12-02): ages at their edges
// (30/31, 60/61, 90/91 days), a planned invoice by its due dates, credit apart and never netted,
// each figure its rows; reception without the clinic's totals, a doctor held to their patients; the
// call log, refused on a paid installment; the home's overdue line. Rates: SYP 130, TRY 40 per USD.
import { randomUUID } from 'node:crypto';
import type { Invoice } from '@shifa/contracts';
import { installmentCall } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dayPlus, depositOf, planOf, shiftPlanBack } from '../billing/credit-support.ts';
import { parsed } from '../billing/invoices-support.ts';
import {
  issued,
  issuedFor,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
} from '../billing/payments-support.ts';
import { setMyPatientsOnly, viewRows } from '../patients/reads-support.ts';
import { activeMember, DAY } from '../queue/support.ts';
import {
  type Asked,
  allRows,
  callAbout,
  called,
  cellText,
  figure,
  figures,
  homeOf,
  issuedOn,
  rateFrom,
  reportOf,
  rowsOf,
  statusCode,
  sumOf,
  table,
} from './reports-support.ts';

let w: PaymentWorld;
let owner: Asked;
let desk: Asked;
let doctor: Asked;
/** Six invoices of 50 USD for one patient of doctor A, by their age in days. */
let aged: string;
/** Doctor B's patient: 300 USD in a plan, 5 weeks late; and 1,500 SYP with credit beside it. */
let planned: { patientId: string; invoice: Invoice };
let plan: { id: string }[];
const db = () => superuserDb(workerDatabaseName());

beforeAll(async () => {
  w = await paymentWorld(2027_12_03);
  const { app } = w.day.world;
  owner = { app, cookie: w.owner };
  desk = { app, cookie: w.desk.cookie };
  doctor = { app, cookie: w.doctor.cookie };
  await rateFrom(w.day.clinic.clinicId, 'SYP', '100', dayPlus(DAY, -400));
  const implant = [{ serviceId: w.services.implant }];
  const first = await issued(w, '09:00', implant);
  aged = first.patientId;
  await issuedOn(first.invoice.id, dayPlus(DAY, -30));
  for (const days of [31, 60, 61, 90, 91]) {
    await issuedOn((await issuedFor(w, aged, implant)).id, dayPlus(DAY, -days));
  }

  const big = await issued(w, '09:00', [{ serviceId: w.services.implant, quantity: 6 }], {
    doctor: w.otherDoctor,
  });
  const saved = parsed(
    await planOf(w, big.invoice, {
      downPayment: '5000',
      installments: [
        { dueDate: dayPlus(DAY, 1), amount: '8000' },
        { dueDate: dayPlus(DAY, 31), amount: '8000' },
        { dueDate: dayPlus(DAY, 71), amount: '9000' },
      ],
    }),
  );
  plan = saved.plan?.installments ?? [];
  // The down payment, the first installment, and 10 USD of the second.
  paid(await payOf(w, { invoiceIds: [saved.id], tenders: [{ currency: 'USD', amount: '14000' }] }));
  await shiftPlanBack(saved.id, 66);
  await issuedOn(saved.id, dayPlus(DAY, -100));
  planned = { patientId: big.patientId, invoice: saved };
  await issuedFor(w, big.patientId, [{ serviceId: w.services.visit }], { doctor: w.otherDoctor });
  paid(
    await depositOf(w, { patientId: big.patientId, tenders: [{ currency: 'USD', amount: '700' }] }),
  );
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

describe('«الذمم»: what is owed now', () => {
  it('ages each debt from its issue, and an installment from its date', async () => {
    const r = await reportOf(owner, 'receivables', { currency: 'USD' });
    expect(r.filters).toMatchObject({ from: null, to: null, groupBy: null });
    expect(r.comparedTo).toBeNull();
    // Installments: the second fell due 35 days ago with 70 USD left, the third is not due yet.
    expect(table(r)).toEqual({
      [`${aged}:USD`]: {
        d0_30: '5000',
        d31_60: '10000',
        d61_90: '10000',
        d91_more: '5000',
        total: '30000',
        credit: '',
      },
      [`${planned.patientId}:USD`]: {
        d0_30: '9000',
        d31_60: '7000',
        d61_90: '0',
        d91_more: '0',
        total: '16000',
        credit: '700',
      },
      [`${planned.patientId}:SYP`]: {
        d0_30: '150000',
        d31_60: '0',
        d61_90: '0',
        d91_more: '0',
        total: '150000',
        credit: '',
      },
    });
    // 150,000 ÷ 130 = 1,154 cents.
    expect(figures(r)).toEqual({
      total: '47154',
      d0_30: '15154',
      d31_60: '17000',
      d61_90: '10000',
      d91_more: '5000',
      credit: '700',
    });
    expect(figure(r, 'total')).toMatchObject({ previous: null, changePct: null });
    expect(figure(r, 'total').own).toEqual([
      { currency: 'SYP', minor: '150000' },
      { currency: 'USD', minor: '46000' },
    ]);
  });

  it('converts by the rate of each invoice’s issue', async () => {
    const r = await reportOf(owner, 'receivables', { currency: 'SYP' });
    // 460 USD × 100 (their days) + 1,154 × 130 (today).
    expect(figures(r)['total']).toBe('4750020');
    expect(figure(r, 'credit').value).toEqual({ money: { currency: 'USD', minor: '700' } });
  });

  it.each(['total', 'd0_30', 'd31_60', 'd61_90', 'd91_more'])('%s is its rows', async (key) => {
    const r = await reportOf(owner, 'receivables', { currency: 'USD' });
    const rows = await allRows(owner, 'receivables', { currency: 'USD', rowsKey: key });
    expect(sumOf(rows, 'amount').toString()).toBe(figures(r)[key]);
    expect(rows.items.every((x) => x.link?.kind === 'invoice')).toBe(true);
  });

  it('opens a patient’s debts and their credit', async () => {
    const mine = await allRows(owner, 'receivables', {
      currency: 'USD',
      rowsKey: `total:${planned.patientId}:USD`,
    });
    expect(
      mine.items.map((x) => [cellText(x.cells[2]), cellText(x.cells[3]), x.own?.minor]),
    ).toEqual([
      [dayPlus(DAY, -35), '35', '7000'],
      [dayPlus(DAY, 5), '0', '9000'],
    ]);
    const credit = await allRows(owner, 'receivables', { currency: 'SYP', rowsKey: 'credit' });
    expect(credit.items.map((x) => [x.id, x.own])).toEqual([
      [planned.patientId, { currency: 'USD', minor: '700' }],
    ]);
  });

  it('reception sees who owes, without the clinic’s totals', async () => {
    const r = await reportOf(desk, 'receivables', { currency: 'USD' });
    expect(r.rowCount).toBe(3);
    expect([r.figures, r.unconverted]).toEqual([[], []]);
    const rows = await rowsOf(desk, 'receivables', { currency: 'USD', rowsKey: 'total' });
    expect(rows.total).toBeNull();
  });

  it('a doctor sees the debts of the patients they treat, whoever is asked for', async () => {
    const query = { currency: 'USD', memberIds: w.otherDoctor.membershipId };
    const r = await reportOf(doctor, 'receivables', query);
    expect(Object.keys(table(r))).toEqual([`${aged}:USD`]);
    expect(r.figures).toEqual([]);
    expect(r.filters.memberIds).toEqual([w.doctor.membershipId]);
    const rows = await allRows(doctor, 'receivables', { ...query, rowsKey: 'total' });
    expect(rows.count).toBe(6);
  });
});

describe('«الأقساط»', () => {
  it('overdue now: what is left, how late, and the phone to call', async () => {
    const r = await reportOf(owner, 'installments', { currency: 'USD' });
    expect(r.filters).toMatchObject({ basis: 'overdue', from: null });
    expect(figures(r)).toEqual({ remaining: '7000', due: '8000', paid: '1000', count: '1' });
    expect(r.groups).toEqual([
      expect.objectContaining({
        key: plan[1]?.id,
        label: expect.any(String) as unknown,
        installment: {
          id: plan[1]?.id,
          phone: expect.stringMatching(/^\+\d+$/) as unknown,
          overdueDays: 35,
          lastCall: null,
        },
      }),
    ]);
    expect(r.allowed).toEqual(['export', 'call']);
  });

  it('due in a period, the paid ones too, beside the period before', async () => {
    const r = await reportOf(owner, 'installments', {
      currency: 'USD',
      basis: 'due',
      from: dayPlus(DAY, -40),
      to: dayPlus(DAY, 5),
    });
    expect(figures(r)).toEqual({ remaining: '16000', due: '17000', paid: '1000', count: '2' });
    // The 46 days before hold the first installment, paid whole.
    expect(figure(r, 'due').previous).toEqual({ money: { currency: 'USD', minor: '8000' } });
    expect(r.groups.map((g) => g.installment?.overdueDays)).toEqual([35, 0]);
    const rows = await allRows(owner, 'installments', {
      currency: 'USD',
      basis: 'due',
      from: dayPlus(DAY, -40),
      to: dayPlus(DAY, 5),
      rowsKey: 'due',
    });
    expect(sumOf(rows, 'amount')).toBe(17000n);
  });

  it('reception has the list and the phones without totals; another doctor nothing', async () => {
    const r = await reportOf(desk, 'installments');
    expect([r.rowCount, r.figures.length, r.allowed]).toEqual([1, 0, ['call']]);
    expect((await reportOf(doctor, 'installments')).groups).toEqual([]);
  });

  it('names and phones follow «مرضاي فقط» (A-03 criterion 11)', async () => {
    const { world, clinic } = w.day;
    const m = await activeMember(world, clinic, [
      { role: 'doctor', branchId: null },
      { role: 'accountant', branchId: null },
    ]);
    const both = { app: world.app, cookie: m.cookie };
    // As an accountant they read what everyone owes; as a doctor of none of them, no names.
    const seen = async () => {
      const list = await reportOf(both, 'installments', { currency: 'USD' });
      const owed = await reportOf(both, 'receivables', { currency: 'USD' });
      const rows = await rowsOf(both, 'receivables', { rowsKey: 'total', currency: 'USD' });
      const credit = await rowsOf(both, 'receivables', { rowsKey: 'credit', currency: 'USD' });
      return [
        ...list.groups.flatMap((g) => [g.label, g.installment?.phone]),
        ...owed.groups.map((g) => g.label),
        ...[...rows.items, ...credit.items].map((r) => cellText(r.cells[0])),
      ].map((text) => Boolean(text));
    };
    const open = await seen();
    expect([open.length > 10, open.every((shown) => shown)]).toEqual([true, true]);
    await setMyPatientsOnly(world, clinic, true);
    const hidden = await seen();
    expect([hidden.length, hidden.some((shown) => shown)]).toEqual([open.length, false]);
    await setMyPatientsOnly(world, clinic, false);
  });

  it('the home counts it, with its amount only for who sees the totals', async () => {
    const overdue = async (who: Asked) =>
      (await homeOf(who, { currency: 'USD' })).attention.find((a) => a.key === 'overdue');
    expect(await overdue(owner)).toEqual({
      key: 'overdue',
      count: 1,
      amount: { currency: 'USD', minor: '7000' },
      report: 'installments',
    });
    expect(await overdue(desk)).toMatchObject({ count: 1, amount: null });
    expect(await overdue(doctor)).toBeUndefined();
  });

  it('opening them writes no chart read (criterion 42)', async () => {
    const reads = () => viewRows(w.day.clinic);
    const before = (await reads()).length;
    await allRows(owner, 'receivables', { rowsKey: 'total' });
    await allRows(owner, 'installments', { rowsKey: 'remaining' });
    expect(await reads()).toHaveLength(before);
  });
});

describe('POST /reports/installments/:id/calls', () => {
  const late = () => plan[1]?.id ?? '';
  const promised = { result: 'promised', promisedOn: dayPlus(DAY, 3) };

  it('keeps each call with who and when; the last one shows', async () => {
    expect(called(await callAbout(desk, late(), { result: 'no_answer' }))).toMatchObject({
      installmentId: late(),
      lastCall: {
        result: 'no_answer',
        promisedOn: null,
        byName: expect.any(String) as unknown,
      },
    });
    w.day.clock.advanceBy(60_000);
    const commandId = randomUUID();
    const first = called(await callAbout(desk, late(), { ...promised, commandId }));
    // The same request again answers the same row.
    expect(called(await callAbout(desk, late(), { ...promised, commandId }))).toEqual(first);
    const rows = await db()
      .select()
      .from(installmentCall)
      .where(
        and(
          eq(installmentCall.tenantId, w.day.clinic.clinicId),
          eq(installmentCall.installmentId, late()),
        ),
      );
    expect(rows.map((r) => r.result).sort()).toEqual(['no_answer', 'promised']);
    const r = await reportOf(owner, 'installments');
    expect(r.groups[0]?.installment?.lastCall).toEqual(first.lastCall);
    expect(first.lastCall).toMatchObject(promised);
  });

  it('refuses a paid installment, a past promise, and one without its date', async () => {
    const no = { result: 'no_answer' };
    expect(statusCode(await callAbout(desk, plan[0]?.id ?? '', no))).toEqual([
      409,
      'installment_paid',
    ]);
    const past = await callAbout(desk, late(), { ...promised, promisedOn: dayPlus(DAY, -1) });
    expect(past.statusCode).toBe(400);
    expect(past.body).toContain('promise_in_past');
    expect((await callAbout(desk, late(), { result: 'promised' })).statusCode).toBe(400);
    expect((await callAbout(desk, late(), { ...promised, ...no })).statusCode).toBe(400);
  });

  it('refuses a command used for another installment', async () => {
    const commandId = randomUUID();
    called(await callAbout(desk, late(), { result: 'wrong_number', commandId }));
    const res = await callAbout(desk, plan[2]?.id ?? '', { result: 'no_answer', commandId });
    expect(statusCode(res)).toEqual([409, 'command_id_taken']);
  });

  it('is not there for a doctor who does not treat the patient, or another clinic', async () => {
    const foreign = { app: owner.app, cookie: w.foreign.owner.cookie };
    for (const who of [doctor, foreign]) {
      expect((await callAbout(who, late(), { result: 'no_answer' })).statusCode).toBe(404);
    }
    const own = { app: owner.app, cookie: w.otherDoctor.cookie };
    expect((await callAbout(own, late(), { result: 'no_answer' })).statusCode).toBe(201);
    const helper = { app: owner.app, cookie: w.assistant.cookie };
    expect((await callAbout(helper, late(), { result: 'no_answer' })).statusCode).toBe(403);
  });
});
