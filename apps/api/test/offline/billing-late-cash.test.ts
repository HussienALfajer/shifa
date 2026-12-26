// Cash that reaches a session after its count (spec A-06 criteria 24, 28; OD-208; security review of
// the offline fixes): only the session the device can prove it held takes it, and only cash of the
// time it was open; accounts see it on the day it arrives and on the session it went to; a count
// it is part of is never closed without an approver. The clinic's log says which command was
// refused, with what amount, and which receipt used a rate replaced meanwhile.
import { type OfflineRateSeen, SessionDay, type SessionLateCash } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { auditOf } from '../billing/credit-support.ts';
import { issued, issuedFor, openSession, setKey } from '../billing/payments-support.ts';
import { activeMember, registered, ZONE } from '../queue/support.ts';
import { get, post } from '../scheduling/support.ts';
import {
  type CashWorld,
  cashWorld,
  type Desk,
  deskAgain,
  deskFor,
  freshId,
  invoiceRow,
  oneFrom,
  payCmd,
  refundCmd,
  seenOf,
  sessionRow,
  signedAgain,
} from './billing-support.ts';
import type { Cmd } from './commands-support.ts';

const HOUR = 3_600_000;
const FLOAT = 500_000n;
const VISIT = 150_000n;

let w: CashWorld;
let accounts: { phone: string; cookie: string };
const phones: string[] = [];
const desks: Desk[] = [];
const invoices: string[] = [];
let number = 0;

beforeAll(async () => {
  w = await cashWorld(2026_12_269);
  accounts = await activeMember(w.day.world, w.day.clinic, [
    { role: 'accountant', branchId: null },
  ]);
  for (let i = 0; i < 3; i += 1) {
    const m = await activeMember(w.day.world, w.day.clinic, [
      { role: 'receptionist', branchId: null },
    ]);
    await setKey(w, m, 'billing.refund', true);
    phones.push(m.phone);
    desks.push(await deskFor(w, m.cookie));
  }
  for (const time of ['09:00', '09:10', '09:20', '09:30', '09:40', '09:50']) {
    invoices.push((await issued(w, time, [{ serviceId: w.services.visit }])).invoice.id);
  }
}, 300_000);

afterAll(async () => {
  await w.day.world.app.app.close();
});

const deskOf = (i: number): Desk => {
  const d = desks[i];
  if (!d) throw new Error('no desk');
  return d;
};
const nextInvoice = (): string => {
  const id = invoices.shift();
  if (id === undefined) throw new Error('no invoice left');
  return id;
};

/** 1,500.00 SYP taken offline on the desk's first session, `ms` before now. */
function pay(desk: Desk, invoiceId: string, ms = 0): Cmd {
  number += 1;
  const command = payCmd(
    w,
    {
      invoiceRefs: [invoiceId],
      tenders: [{ currency: 'SYP', amount: VISIT.toString() }],
      dueSeen: VISIT.toString(),
      provisionalNumber: number,
      sessionId: desk.session.id,
    },
    desk.snap,
  );
  return { ...command, deviceTime: new Date(w.day.clock.now().getTime() - ms).toISOString() };
}

async function count(desk: Desk, syp: bigint) {
  const res = await post(
    w.day.world.app,
    `/billing/sessions/${desk.session.id}/count`,
    {
      commandId: freshId(),
      counts: [
        { currency: 'SYP', amount: syp.toString() },
        { currency: 'TRY', amount: '100000' },
        { currency: 'USD', amount: '10000' },
      ],
    },
    desk.cookie,
  );
  expect(res.statusCode, res.body).toBe(200);
  w.day.clock.advanceBy(1_000);
  return (await sessionRow(desk.session.id)).state;
}

/** Today in the branch's zone, which is not the UTC day at every hour the tests may run. */
const dateNow = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(w.day.clock.now());

/** «الصناديق» of a date as accounts read it: the pound's card and one session's late cash. */
async function dayOf(date: string, sessionId: string) {
  const url = `/billing/sessions?branchId=${w.branchId}&date=${date}`;
  const res = await get(w.day.world.app, url, accounts.cookie);
  expect(res.statusCode, res.body).toBe(200);
  const day = SessionDay.parse(res.json());
  const card = day.day.find((c) => c.currency === 'SYP');
  const session = day.sessions.find((s) => s.id === sessionId);
  const syp = session?.perCurrency.find((c) => c.currency === 'SYP');
  const said = (l: z.infer<typeof SessionLateCash> | undefined) =>
    l && { taken: l.taken.minor, given: l.given.minor };
  return {
    late: card?.late.minor,
    counted: day.sessions.filter((s) => s.id !== sessionId).length === card?.sessionCount,
    session: said(syp?.late),
    inCount: said(syp?.lateCounted),
  };
}

/** The branch's rates in force, as a device would name them. */
async function ratesInForce(): Promise<OfflineRateSeen[]> {
  const url = `/billing/rates/now?branchId=${w.branchId}`;
  const { rates } = (await get(w.day.world.app, url, accounts.cookie)).json<{
    rates: { current: { id: string; receive: string; give: string } | null }[];
  }>();
  return rates.flatMap(({ current }) =>
    current ? [{ rateId: current.id, receive: current.receive, give: current.give }] : [],
  );
}

/** An invoice of 1,500.00 SYP opened online now, for a chart of the day. */
async function invoiceNow(): Promise<string> {
  const { patientId } = await invoiceRow(invoices[0] ?? '');
  const issue = { serviceId: w.services.visit };
  const again = { ...w, desk: { ...w.desk, cookie: accounts.cookie } };
  return (await issuedFor(again, patientId, [issue])).id;
}

/** A pound rate entered now, as a device that was given it would name it. */
async function rateEnteredNow(): Promise<OfflineRateSeen[]> {
  const rate = { currency: 'SYP', scope: 'clinic', receive: '132', give: '130' };
  const made = await post(w.day.world.app, '/billing/rates', rate, accounts.cookie);
  expect(made.statusCode, made.body).toBe(201);
  return ratesInForce();
}

const refusals = () => auditOf(w.day.clinic.clinicId, 'billing.offline_refused');

describe('a rate replaced during the outage', () => {
  it('is named in the log with the receipt and the rate in its place', async () => {
    const desk = deskOf(2);
    const app = w.day.world.app;
    const rate = { currency: 'SYP', scope: 'clinic', receive: '131', give: '129' };
    const made = await post(app, '/billing/rates', rate, w.owner);
    expect(made.statusCode).toBe(201);
    const command = pay(desk, nextInvoice());
    const r = await oneFrom(w, desk, command);
    expect(r.notice?.code).toBe('rate_superseded');
    const [row, ...more] = await auditOf(w.day.clinic.clinicId, 'billing.rate_superseded');
    expect(more).toHaveLength(0);
    expect(row?.targetId).toBe(r.created?.receiptId);
    const syp = desk.snap.billing?.rates.rates.find((x) => x.currency === 'SYP')?.current?.id;
    const now = (await ratesInForce()).find((x) => x.receive.startsWith('131'));
    expect(row?.data).toEqual({ type: 'pay', seen: [syp], current: [now?.rateId] });
    // Its drawer closes even: the device is lost after that.
    expect(await count(desk, FLOAT + VISIT)).toBe('closed');
  });
});

describe('a count that includes late cash', () => {
  it('waits for an approver whatever its difference, and keeps saying what was late', async () => {
    const desk = deskOf(0);
    const app = w.day.world.app;
    const invoiceId = nextInvoice();
    expect((await oneFrom(w, desk, pay(desk, invoiceId))).outcome).toBe('applied');
    // 1,500.00 short; then a refund "given offline" for exactly that.
    expect(await count(desk, FLOAT)).toBe('awaiting_approval');
    number += 1;
    const refund = refundCmd(
      w,
      {
        invoiceRef: invoiceId,
        refundLines: [{ currency: 'SYP', amount: VISIT.toString() }],
        provisionalNumber: number,
        sessionId: desk.session.id,
      },
      desk.snap,
    );
    expect((await oneFrom(w, desk, refund)).conflict?.code).toBe('session_closed');
    const late = { taken: '0', given: VISIT.toString() };
    expect(await dayOf(dateNow(), desk.session.id)).toMatchObject({
      late: `-${VISIT.toString()}`,
      session: late,
      inCount: undefined,
    });
    const url = (what: string) => `/billing/sessions/${desk.session.id}/${what}`;
    const note = { note: 'راجع العدّ' };
    expect((await post(app, url('recount'), note, accounts.cookie)).statusCode).toBe(200);
    expect(await count(desk, FLOAT)).toBe('awaiting_approval');
    // Now inside the new count: said there, and no more as outside it.
    const inside = { late: '0', session: undefined, inCount: late };
    expect(await dayOf(dateNow(), desk.session.id)).toMatchObject(inside);
    expect((await post(app, url('approve'), note, accounts.cookie)).statusCode).toBe(200);
    expect((await sessionRow(desk.session.id)).state).toBe('closed');
    expect(await dayOf(dateNow(), desk.session.id)).toMatchObject(inside);
  });
});

describe('cash named to a session that ended before', () => {
  it('is refused when it was taken long after the end, and the log keeps the amount', async () => {
    const held = deskOf(1);
    // Open for five minutes after the invoices were, so cash can be taken in between.
    w.day.clock.advanceBy(5 * 60_000);
    expect(await count(held, FLOAT)).toBe('closed');
    const first = dateNow();
    w.day.cookies.clear();
    w.day.clock.advanceBy(60 * HOUR);
    const desk = await deskAgain(w, phones[1] ?? '', held);
    accounts = { ...accounts, cookie: await signedAgain(w, accounts.phone) };

    const command = pay(desk, nextInvoice());
    const r = await oneFrom(w, desk, command);
    expect(r.outcome).toBe('rejected');
    expect(r.rejected?.code).toBe('no_session');
    const logged = async () => (await refusals()).filter((x) => x.targetId === command.commandId);
    const [row] = await logged();
    expect(row?.data).toEqual({
      type: 'pay',
      outcome: 'rejected',
      code: 'no_session',
      amounts: [`SYP ${VISIT.toString()}`],
      deviceId: desk.deviceId,
    });
    // Sent again after a lost answer: said once.
    expect((await oneFrom(w, desk, command)).rejected?.code).toBe('no_session');
    expect(await logged()).toHaveLength(1);

    // Said to be taken while the drawer was open, but before the invoice it pays was opened online,
    // or before the rate it names was entered: not the true time, so not that drawer's cash.
    const early = pay(desk, nextInvoice(), 60 * HOUR + 60_000);
    const later = { invoiceRefs: [await invoiceNow()], dueSeen: VISIT.toString() };
    const wrong = await oneFrom(w, desk, { ...early, payload: { ...early.payload, ...later } });
    expect(wrong.rejected?.code).toBe('no_session');
    const seen = { ratesSeen: await rateEnteredNow() };
    const dear = await oneFrom(w, desk, {
      ...early,
      commandId: freshId(),
      payload: { ...early.payload, ...seen },
    });
    expect(dear.rejected?.code).toBe('no_session');

    // Taken while the drawer was open, on a device offline over the weekend: kept, and shown to
    // accounts on the day it arrived as well as on the drawer's own day.
    const honest = await oneFrom(w, desk, pay(desk, nextInvoice(), 60 * HOUR + 60_000));
    expect(honest.outcome).toBe('conflict');
    expect(honest.conflict?.code).toBe('session_closed');
    const shown = { late: VISIT.toString(), session: { taken: VISIT.toString(), given: '0' } };
    // Today's figures count today's sessions and those left open; the old one adds its late cash only.
    expect(await dayOf(dateNow(), desk.session.id)).toEqual({ ...shown, counted: true });
    expect(await dayOf(first, desk.session.id)).toMatchObject({ session: shown.session });
  });

  it('is refused from a device that never took a snapshot, as is a rate replaced since', async () => {
    const held = deskOf(2);
    // A device registered now, on the same member's new sign-in.
    const cookie = await signedAgain(w, phones[2] ?? '');
    const { deviceId } = await registered(w.day.world.app, cookie, 'جهاز جديد');
    const fresh = { ...held, cookie, deviceId };
    const invoiceId = nextInvoice();
    // It says the cash was taken while last week's drawer was still open, at the rates in force.
    const old = pay(fresh, invoiceId, 61 * HOUR);
    const named = await oneFrom(w, fresh, {
      ...old,
      payload: { ...old.payload, ratesSeen: await ratesInForce() },
    });
    expect(named.rejected?.code).toBe('no_session');
    const session = await openSession(w, { cookie: fresh.cookie, userId: '', membershipId: '' });
    const today = { ...fresh, session };
    expect(seenOf(held.snap)).not.toHaveLength(0);
    const rate = await oneFrom(w, today, pay(today, invoiceId));
    expect(rate.rejected?.code).toBe('rate_unknown');
  });
});
