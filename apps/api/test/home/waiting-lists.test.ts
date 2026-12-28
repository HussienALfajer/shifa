// The two lists the home page opens (spec A-13 criterion 22; slice A-13-02): the counted drawers that
// wait for a decision and the doctors' statements of ended months not approved, of any day and month,
// the oldest first; kept by branch, right and clinic.
import { type Session, WaitingSessions } from '@shifa/contracts';
import { branch } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { monthSpan, shiftMonth } from '../../src/modules/reports/periods.ts';
import { depositOf, refunded, refundOf } from '../billing/credit-support.ts';
import { issueOf, openedFor, parsed, putOf, readOf } from '../billing/invoices-support.ts';
import {
  issued,
  openSession,
  type PaymentWorld,
  paid,
  paymentWorld,
  payOf,
} from '../billing/payments-support.ts';
import { registered } from '../queue/support.ts';
import {
  countedOn,
  issuedOn,
  receivedOn,
  homeOf as reportsHomeOf,
} from '../reports/reports-support.ts';
import {
  approve,
  headOf,
  joinedIn,
  LAST,
  PREV,
  ruled,
  worked,
} from '../reports/statements-support.ts';
import { get, post } from '../scheduling/support.ts';
import { activeMember, errorCode } from '../team/support.ts';
import {
  askWaitingSessions,
  askWaitingStatements,
  dayPlus,
  homeOf,
  itemOf,
  ok,
  ownerOf,
  sessionIn,
  short,
  waitingSessions,
  waitingStatements,
  zoned,
} from './support.ts';

let w: PaymentWorld;
let accountant: { cookie: string };
let drawers: Session[];

beforeAll(async () => {
  w = await paymentWorld(2029_01_04);
  const { world, clinic, cookies } = w.day;
  await zoned(world.app, w.owner, w.second);
  const desk = async (branchId: string) => {
    const m = await activeMember(world, clinic, [{ role: 'receptionist', branchId }]);
    cookies.add(m.cookie);
    await registered(world.app, m.cookie, `desk-${m.membershipId.slice(0, 8)}`);
    return m;
  };
  accountant = await activeMember(world, clinic, [{ role: 'accountant', branchId: w.branchId }]);
  cookies.add(accountant.cookie);
  drawers = [
    await short(w, await desk(w.branchId), w.branchId),
    await short(w, await desk(w.second), w.second),
    await short(w, await desk(w.branchId), w.branchId),
  ];
  await sessionIn(await ownerOf(world.app, w.owner), null);
  const [first, second, third] = drawers.map((d) => d.id);
  await countedOn(first ?? '', dayPlus(-2));
  await countedOn(second ?? '', dayPlus(-40));
  await countedOn(third ?? '', dayPlus(-3));
}, 300_000);
afterAll(async () => {
  await w.day.world.app.app.close();
});

const app = () => w.day.world.app;
const everywhere = async (cookie: string) =>
  WaitingSessions.parse(
    ok(await get(app(), '/billing/sessions/waiting?branches=all', cookie)),
  ).sessions.map((s) => s.id);
const idsOf = async (cookie: string, branchId?: string) =>
  (await waitingSessions(app(), cookie, branchId)).map((s) => s.id);

describe('the drawers', () => {
  it('of any day, the oldest count first, as the drawers’ page shows them', async () => {
    const [a, b, c] = drawers.map((d) => d.id);
    expect(await idsOf(w.owner)).toEqual([b, c, a]);
    expect(await idsOf(w.owner, w.branchId)).toEqual([c, a]);
    const [row] = await waitingSessions(app(), w.owner, w.second);
    expect(row).toMatchObject({ id: b, state: 'awaiting_approval', branchId: w.second });
    expect(row?.perCurrency.every((p) => p.counted?.minor === '0')).toBe(true);
    // «التقارير» counts the same ones.
    const strip = await reportsHomeOf({ app: app(), cookie: w.owner });
    expect(strip.attention.find((i) => i.key === 'session_difference')?.count).toBe(3);
  });

  it('only where the reader approves; an own drawer as well', async () => {
    const [a, , c] = drawers.map((d) => d.id);
    expect(await idsOf(accountant.cookie)).toEqual([c, a]);
    for (const [cookie, branchId] of [
      [accountant.cookie, w.second],
      [w.owner, w.foreign.branchId],
      [w.owner, '01960000-0000-4000-8000-00000000dead'],
    ] as const) {
      expect((await askWaitingSessions(app(), cookie, branchId)).statusCode).toBe(404);
    }
    for (const cookie of [w.desk.cookie, w.doctor.cookie, w.assistant.cookie]) {
      const res = await askWaitingSessions(app(), cookie);
      expect([res.statusCode, errorCode(res)]).toEqual([403, 'forbidden']);
    }
    expect(await idsOf(w.foreign.owner.cookie)).toEqual([]);
  });

  it('of every branch from a session in one, only where the reader approves', async () => {
    const [a, b, c] = drawers.map((d) => d.id);
    const owner = await ownerOf(app(), w.owner);
    await sessionIn(owner, w.branchId);
    expect(await idsOf(w.owner)).toEqual([c, a]);
    expect(await everywhere(w.owner)).toEqual([b, c, a]);
    expect(await everywhere(accountant.cookie)).toEqual([c, a]);
    expect(await everywhere(w.foreign.owner.cookie)).toEqual([]);
    const desk = await get(app(), '/billing/sessions/waiting?branches=all', w.desk.cookie);
    expect([desk.statusCode, errorCode(desk)]).toEqual([403, 'forbidden']);
    const odd = await get(app(), '/billing/sessions/waiting?branches=some', w.owner);
    expect(odd.statusCode).toBe(400);
    // The branch has its own count while another is open too.
    expect(itemOf(await homeOf(app(), w.owner), 'drawers')?.count).toBe(2);
    await sessionIn(owner, null);
  });

  it('leaves out what was decided, and keeps an archived branch’s', async () => {
    const [a, b, c] = drawers.map((d) => d.id);
    ok(
      await post(app(), `/billing/sessions/${a ?? ''}/approve`, { note: 'تمت المراجعة' }, w.owner),
    );
    expect(await idsOf(w.owner)).toEqual([b, c]);
    await superuserDb(workerDatabaseName())
      .update(branch)
      .set({ archivedAt: w.day.clock.now() })
      .where(eq(branch.id, w.second));
    expect(await idsOf(w.owner)).toEqual([b, c]);
    const item = itemOf(await homeOf(app(), w.owner), 'drawers');
    // The archived branch has no line, so the sum of the lines says less than the count.
    expect(item).toMatchObject({ count: 2, branches: [{ branchId: w.branchId, count: 1 }] });
    // One branch is left, so its people never see «كل الفروع»: the page of that branch says both.
    const owner = await ownerOf(app(), w.owner);
    await sessionIn(owner, w.branchId);
    expect(itemOf(await homeOf(app(), w.owner), 'drawers')?.count).toBe(2);
    expect(await idsOf(w.owner)).toEqual([c]);
    expect(await everywhere(w.owner)).toEqual([b, c]);
    await sessionIn(owner, null);
  });
});

describe('the statements', () => {
  const heads = async () =>
    (await waitingStatements(app(), w.owner)).map((h) => [h.memberId, h.month, h.state]);
  const strip = async () => (await reportsHomeOf({ app: app(), cookie: w.owner })).statements;

  it('of any month, the oldest first, until each is approved', async () => {
    expect(await heads()).toEqual([]);
    const [a, b] = [w.doctor, w.otherDoctor];
    for (const m of [a, b]) {
      await joinedIn(m, PREV);
      await ruled(w, m, { from: `${PREV}-01`, pct: '40' });
    }
    const lines = [{ serviceId: w.services.implant }];
    const on = (month: string) => [{ on: `${month}-10`, currency: 'USD', amount: '5000' }];
    await worked(w, '09:00', { doctor: a, lines, paid: on(LAST) });
    await worked(w, '09:10', { doctor: a, lines, paid: on(PREV) });
    await worked(w, '09:20', { doctor: b, lines, paid: on(LAST) });
    // Of this month: open still, and not waiting.
    const { invoice } = await issued(w, '09:30', lines, { doctor: b });
    paid(
      await payOf(w, { invoiceIds: [invoice.id], tenders: [{ currency: 'USD', amount: '5000' }] }),
    );
    await issuedOn(invoice.id, dayPlus(0), '06:00');

    const found = await heads();
    expect(found[0]).toEqual([a.membershipId, PREV, 'ready']);
    expect(new Set(found.slice(1).map(([id, month]) => `${String(id)} ${String(month)}`))).toEqual(
      new Set([a, b].map((m) => `${m.membershipId} ${LAST}`)),
    );
    expect(await strip()).toEqual({ waiting: 3 });
    expect(await waitingStatements(app(), w.accountant.cookie)).toHaveLength(3);
    // As the doctors' page of the month shows them.
    const [first] = await waitingStatements(app(), w.owner);
    expect(first).toEqual(await headOf(w, a, PREV));

    const res = await approve(w, a, PREV, first?.share.minor ?? '');
    expect(res.statusCode).toBe(200);
    expect((await heads()).map(([, month]) => month)).toEqual([LAST, LAST]);
    expect(await strip()).toEqual({ waiting: 2 });
  });

  it('of many months, read together, are each what the doctors’ page shows', async () => {
    const [a, b, c] = [w.doctor, w.otherDoctor, await w.day.doctor()];
    const monthsAgo = (n: number) => shiftMonth(LAST, -n);
    const lines = [{ serviceId: w.services.implant }, { serviceId: w.services.visit }];
    await joinedIn(c, monthsAgo(6));
    for (const m of [b, c]) {
      await ruled(w, m, { from: `${monthsAgo(11)}-01`, pct: '35', labMode: 'full' });
    }
    const work = (time: string, doctor: typeof a, days: string[]) =>
      worked(w, time, {
        doctor,
        lines,
        discount: { kind: 'amount', value: '333' },
        lab: '1500',
        paid: days.map((on) => ({ on, currency: 'USD', amount: '1111' })),
      });
    // Seven months in a row, one more than are read at once, and one apart from them; the last read
    // with the others holds only what came in the last minutes of its last day.
    const edge = await work('10:00', b, [`${monthsAgo(4)}-01`, `${monthsAgo(3)}-28`]);
    await receivedOn(edge.receipts[1] ?? '', monthSpan(monthsAgo(3)).to, '23:50');
    const early = await work(
      '10:10',
      b,
      [8, 7, 6].map((n) => `${monthsAgo(n)}-28`),
    );
    await work('10:20', b, [`${monthsAgo(2)}-01`]);
    await work('10:30', b, [`${monthsAgo(11)}-15`]);
    // Given back two months after the last of it was collected.
    await openSession(w, w.accountant);
    const back = refunded(
      await refundOf(w, {
        invoiceId: early.invoice.id,
        lines: [{ currency: 'USD', amount: '1500' }],
      }),
    );
    await receivedOn(back.receipt.id, `${monthsAgo(4)}-20`);
    // A deposit of one month whose invoice was issued in the next.
    const { invoice: draft } = await openedFor(w, '10:40', b);
    const filled = parsed(
      await putOf(w, draft, { lines: lines.map((l) => ({ ...l, quantity: 1 })) }),
    );
    const { receipt } = paid(
      await depositOf(w, {
        invoiceIds: [draft.id],
        tenders: [{ currency: 'USD', amount: '2000' }],
      }),
    );
    parsed(await issueOf(w, parsed(await readOf(w, filled.id))));
    await receivedOn(receipt.id, `${monthsAgo(6)}-20`);
    await issuedOn(draft.id, `${monthsAgo(5)}-10`);
    // Another doctor in the same months, the first of them approved.
    await work(
      '10:50',
      c,
      [6, 5, 4].map((n) => `${monthsAgo(n)}-12`),
    );
    const first = await headOf(w, c, monthsAgo(6));
    expect((await approve(w, c, monthsAgo(6), first.share.minor)).statusCode).toBe(200);
    // Behind the approved month of a third, and in the open one.
    await work('11:00', a, [`${PREV}-20`, `${LAST}-20`]);

    const items = await waitingStatements(app(), w.owner);
    const monthsOf = (m: typeof a) =>
      items.filter((h) => h.memberId === m.membershipId).map((h) => h.month);
    expect(monthsOf(a)).toEqual([LAST]);
    expect(monthsOf(b)).toEqual([11, 8, 7, 6, 5, 4, 3, 2, 0].map(monthsAgo));
    expect(monthsOf(c)).toEqual([5, 4].map(monthsAgo));
    for (const head of items) {
      const doctor = [a, b, c].find((m) => m.membershipId === head.memberId) ?? a;
      expect(head).toEqual(await headOf(w, doctor, head.month));
    }
    expect(items.every((h) => h.share.minor !== '0')).toBe(true);
  });

  it('are nobody else’s, and never another clinic’s', async () => {
    for (const cookie of [w.desk.cookie, w.doctor.cookie, w.assistant.cookie]) {
      expect((await askWaitingStatements(app(), cookie)).statusCode).toBe(403);
    }
    expect(await waitingStatements(app(), w.foreign.owner.cookie)).toEqual([]);
  });
});
