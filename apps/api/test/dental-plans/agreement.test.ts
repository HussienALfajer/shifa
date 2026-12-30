// Spec B-02b criteria 9, 12–15 (slice B-02-07): «اتفاق تقسيط», what it refuses, and the work done, or
// not possible any more, on what it charged.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { allocationsOfInvoice, auditOf, refunded, refundOf } from '../billing/credit-support.ts';
import { voided, voidOf } from '../billing/invoices-support.ts';
import { openSession } from '../billing/payments-support.ts';
import { add, dentalAudit, dentalPack } from '../clinical/teeth-support.ts';
import { markVerified } from '../public-page/support.ts';
import { bareMember, DAY } from '../queue/support.ts';
import { activeMember } from '../team/support.ts';
import {
  agreed,
  agreedOne,
  agreeRaw,
  atWork,
  bridgeOf,
  type ChargeWorld,
  chargeRows,
  chargeWorld,
  doneRows,
  invoiceNow,
  invoicesOf,
  itemOf,
  itemReviews,
  linesOf,
  payIn,
  planOfWork,
  reviewsOf,
  scheduleOf,
  WEEK,
} from './charge-support.ts';
import {
  answerRaw,
  figures,
  made,
  mouthWith,
  newChart,
  offered,
  planNow,
  planned,
  refusal,
  said,
  saved,
  setBilling,
  stopRaw,
} from './support.ts';

let w: ChargeWorld;
let me: string;
const tenantId = () => w.clinic.clinicId;
beforeAll(async () => {
  w = await chargeWorld(2030_04_03);
  me = w.dentist.cookie;
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const ROOT = ['root_canal', 36, 'root_molar'] as const;
const CROWN = ['crown', 16, 'crown_zirconia'] as const;
const SYP = { currency: 'SYP', total: '300000' };

describe('charging accepted treatments before they are done (criteria 12, 13)', () => {
  it('issues one invoice for each currency, each with its own installments', async () => {
    const { plan, patientId } = await planOfWork(w, [ROOT, CROWN, ['extracted', 38, 'extraction']]);
    const ids = plan.items.slice(0, 2).map((i) => i.id);
    expect(plan.allowed).toContain('agree');
    const [syp, usd] = await agreed(w, plan, ids, [
      scheduleOf('SYP', '300000', '100000'),
      scheduleOf('USD', '15000'),
    ]);
    expect([syp, usd].map((i) => [i?.state, i?.currency, i?.totals.total.minor])).toEqual([
      ['issued', 'SYP', '300000'],
      ['issued', 'USD', '15000'],
    ]);
    expect(syp).toMatchObject({
      ...{ planName: plan.name, appointmentId: null, branchId: plan.branchId },
      doctor: { memberId: w.dentist.membershipId },
      plan: {
        downPayment: { amount: { minor: '100000' }, paidReceiptId: null },
        installments: [
          { dueDate: addDays(DAY, 30), amount: { minor: '100000' }, state: 'upcoming' },
          { dueDate: addDays(DAY, 60), amount: { minor: '100000' } },
        ],
      },
    });
    expect(usd?.plan?.installments.map((i) => i.amount.minor)).toEqual(['7500', '7500']);
    expect(linesOf(syp)).toEqual([[w.service.root_molar, 1, '300000', 'plan']]);
    const numbers = [syp, usd].map((i) => Number(i?.number?.split('-')[1]));
    expect(numbers[1]).toBe((numbers[0] ?? 0) + 1);

    const after = await planNow(w, me, patientId, plan.id);
    expect(after.version).toBe(plan.version + 1);
    expect(after.items.map((i) => [i.state, i.charged])).toEqual([
      ['accepted', { invoiceId: syp?.id, by: 'agreement' }],
      ['accepted', { invoiceId: usd?.id, by: 'agreement' }],
      ['accepted', null],
    ]);
    const [row] = (await dentalAudit(tenantId(), 'dental.plan_agreed')).slice(-1);
    expect(row).toMatchObject({
      targetId: plan.id,
      data: { patientId, version: plan.version + 1, items: 2, invoiceIds: [syp?.id, usd?.id] },
    });
  });

  it('a later one is agreed apart, and its invoice is another (criterion 15)', async () => {
    const { plan, patientId, inv } = await agreedOne(w, ROOT, SYP);
    expect(plan.items).toHaveLength(1);
    const res = await agreeRaw(
      w,
      await planNow(w, me, patientId, plan.id),
      [itemOf(plan)],
      [scheduleOf('SYP', '300000')],
    );
    expect(refusal(res)).toEqual([409, 'item_charged']);
    expect(figures(res)['itemIds']).toEqual([itemOf(plan)]);
    expect((await invoiceNow(w, inv.id)).lines).toHaveLength(1);
  });

  it('the same command answers the same invoices, and is of one member alone', async () => {
    const { plan } = await planOfWork(w, [ROOT]);
    const command = { commandId: randomUUID() };
    const send = (cookie?: string, down = '0') =>
      agreeRaw(w, plan, [itemOf(plan)], [scheduleOf('SYP', '300000', down)], command, cookie);
    const [first] = (await send()).json<{ invoices: { id: string }[] }>().invoices;
    const again = (await send()).json<{ invoices: { id: string }[] }>().invoices;
    expect(again.map((i) => i.id)).toEqual([first?.id]);
    expect(await chargeRows(tenantId(), itemOf(plan))).toHaveLength(1);
    expect(refusal(await send(w.accountant.cookie))).toEqual([409, 'command_id_taken']);
    expect(refusal(await send(undefined, '1000'))).toEqual([409, 'command_id_taken']);
  });

  it('installments sent in another order are kept by their day', async () => {
    const { plan } = await planOfWork(w, [ROOT]);
    const part = scheduleOf('SYP', '300000', '50000');
    const [inv] = await agreed(
      w,
      plan,
      [itemOf(plan)],
      [{ ...part, installments: part.installments.toReversed() }],
    );
    expect(inv?.plan?.installments.map((i) => i.dueDate)).toEqual(
      part.installments.map((i) => i.dueDate),
    );
  });

  it('a discount that was approved with the offer is not asked for again', async () => {
    const patientId = await newChart(w);
    const scaling = {
      ...{ id: randomUUID(), serviceId: w.service.scaling, recordIds: [], phase: 0 },
      ...{ choice: null, discount: { kind: 'percent', value: '10' } },
    };
    const draft = await saved(w, me, await made(w, me, patientId, []), { items: [scaling] });
    const plan = await offered(w, me, draft, WEEK);
    const yes = await said(w, me, plan, [[itemOf(plan), 'yes']]);
    expect((await setBilling(w, { discountLimitPct: '0' })).statusCode).toBe(200);
    try {
      const [inv] = await agreed(w, yes, [itemOf(yes)], [scheduleOf('SYP', '45000')]);
      expect(inv?.totals).toMatchObject({
        subtotal: { minor: '50000' },
        discount: { minor: '5000' },
        total: { minor: '45000' },
      });
    } finally {
      await setBilling(w, { discountLimitPct: '10' });
    }
  });
});

describe('what is refused', () => {
  it('sums that do not add up, with what is missing, and a day that is over', async () => {
    const { plan } = await planOfWork(w, [ROOT, CROWN]);
    const ids = plan.items.map((i) => i.id);
    const [syp, usd] = [scheduleOf('SYP', '300000'), scheduleOf('USD', '15000')];
    const gap = async (itemIds: string[], parts: Parameters<typeof agreeRaw>[3]) => {
      const res = await agreeRaw(w, plan, itemIds, parts);
      expect(refusal(res)).toEqual([400, 'does_not_add_up']);
      return figures(res)['difference'];
    };
    expect(await gap(ids, [{ ...syp, downPayment: '1000' }, usd])).toEqual({
      currency: 'SYP',
      minor: '-1000',
    });
    expect(await gap(ids, [syp])).toEqual({ currency: 'USD', minor: '15000' });
    expect(await gap(ids.slice(0, 1), [syp, usd])).toEqual({ currency: 'USD', minor: '-15000' });
    const late = {
      ...syp,
      installments: [{ dueDate: addDays(DAY, -1), amount: '300000' }],
    };
    expect(refusal(await agreeRaw(w, plan, ids.slice(0, 1), [late]))).toEqual([
      ...[400, 'validation_failed', 'past_due_date'],
    ]);
    expect(await chargeRows(tenantId(), ids[0])).toEqual([]);
  });

  it('a treatment nobody said yes to, a plan that changed, one that is stopped', async () => {
    const { plan, patientId } = await planOfWork(w, [ROOT, ['extracted', 38, 'extraction']], {
      yes: 1,
    });
    const [yes = '', open = ''] = plan.items.map((i) => i.id);
    const both = await agreeRaw(w, plan, [yes, open], [scheduleOf('SYP', '380000')]);
    expect(refusal(both)).toEqual([409, 'item_not_accepted']);
    expect(figures(both)['itemIds']).toEqual([open]);
    const one = [scheduleOf('SYP', '300000')];
    const old = { ...plan, version: plan.version - 1 };
    expect(refusal(await agreeRaw(w, old, [yes], one))).toEqual([409, 'stale']);
    const now = await planNow(w, me, patientId, plan.id);
    await stopRaw(w, me, now, { reason: 'سافر المريض' });
    const over = { id: plan.id, version: now.version + 1 };
    expect(refusal(await agreeRaw(w, over, [yes], one))).toEqual([409, 'plan_stopped']);
  });

  it('one who may not charge, a plan nobody offered, a clinic without the pack', async () => {
    const { plan, patientId } = await planOfWork(w, [ROOT]);
    const one = [scheduleOf('SYP', '300000')];
    const as = (cookie: string) => agreeRaw(w, plan, [itemOf(plan)], one, {}, cookie);
    const assistant = await w.member('assistant');
    expect(refusal(await as(assistant.cookie))).toEqual([403, 'forbidden']);
    // A receptionist on a computer nobody registered, as for any invoice (OD-180).
    const away = await bareMember(w, 'receptionist');
    expect(refusal(await as(away.cookie))).toEqual([403, 'device_required']);
    const draft = await made(w, me, patientId, []);
    const asked = agreeRaw(w, draft, [itemOf(plan)], one);
    expect(refusal(await asked)).toEqual([404, 'not_found']);
    await dentalPack(w, false);
    try {
      expect(refusal(await as(w.desk.cookie))).toEqual([403, 'feature_unavailable']);
    } finally {
      await dentalPack(w, true);
    }
  });

  it('the answer to what is on an invoice is over, and it is not stopped alone', async () => {
    const { plan, patientId, itemId } = await agreedOne(w, ROOT, SYP);
    const now = await planNow(w, me, patientId, plan.id);
    const no = await answerRaw(w, me, now, [[itemId, 'no']]);
    expect(refusal(no)).toEqual([409, 'item_charged']);
    const stop = await stopRaw(w, me, now, { reason: 'غيّر رأيه' });
    expect(refusal(stop)).toEqual([409, 'item_charged']);
  });

  it('a currency its invoice waits to be paid in stays on', async () => {
    // In a branch with no cash session, whose own currencies are not looked at first.
    const branchId = w.money.second;
    const crown = planned('crown', 16);
    const patientId = await mouthWith(w, [crown]);
    const theirs = await activeMember(w.world, w.clinic, [{ role: 'doctor', branchId }]);
    await markVerified(w, theirs);
    const { cookie } = theirs;
    const draft = await made(w, cookie, patientId, [[crown.recordId, 'crown_zirconia']], {
      branchId,
    });
    const offer = await offered(w, cookie, draft, WEEK);
    const plan = await said(w, cookie, offer, [[itemOf(offer), 'yes']]);
    await agreed(w, plan, [itemOf(plan)], [scheduleOf('USD', '15000')], {}, w.owner);
    await (await atWork(w, patientId, w.dentist)).done(crown.recordId, 16);
    const off = await setBilling(w, { branches: [{ branchId, enabled: ['SYP', 'TRY'] }] });
    expect(refusal(off)).toEqual([409, 'currency_in_use']);
    expect(figures(off)['plans']).toContainEqual(
      expect.objectContaining({ planId: plan.id, branchId, currency: 'USD' }),
    );
  });
});

describe('the work, once it is done (criterion 14)', () => {
  it('charges nothing more, and undone it is agreed on as before', async () => {
    const { patientId, record, inv, itemId, now } = await agreedOne(w, ROOT, SYP);
    const work = await atWork(w, patientId, w.dentist);
    expect(await work.done(record, 36)).toEqual([
      {
        ...{ how: 'in_agreement', planItemId: itemId, invoiceId: inv.id },
        ...{ lineId: inv.lines[0]?.id, amount: { currency: 'SYP', minor: '300000' } },
      },
    ]);
    expect((await invoicesOf(w, work.visitId)).flatMap((i) => i.lines)).toEqual([]);
    expect(await now()).toMatchObject({ state: 'done', charged: { invoiceId: inv.id } });
    expect((await doneRows(work.visitId)).map((d) => d.how)).toEqual(['in_agreement']);
    await work.undo(record, 36);
    expect(await now()).toMatchObject({ state: 'accepted', charged: { by: 'agreement' } });
    expect(await itemReviews(itemId)).toEqual([]);
    expect(await invoiceNow(w, inv.id)).toMatchObject({ state: 'issued', totals: inv.totals });
  });

  it('by another dentist: what is collected from then on counts for them', async () => {
    const { patientId, record, inv } = await agreedOne(w, ROOT, SYP);
    await payIn(w, inv.id, 'SYP', '100000');
    const work = await atWork(w, patientId, w.other);
    await work.done(record, 36);
    await payIn(w, inv.id, 'SYP', '120000');
    // Money back leaves the last one it was collected for first.
    await openSession(w.money, w.money.accountant);
    refunded(
      await refundOf(w.money, {
        invoiceId: inv.id,
        lines: [{ currency: 'SYP', amount: '150000' }],
      }),
    );
    const held = (await allocationsOfInvoice(inv.id)).reduce((sum, r) => sum + r.amountMinor, 0n);
    await work.undo(record, 36);
    w.clock.advanceBy(1000);
    await payIn(w, inv.id, 'SYP', '50000');
    const rows = await allocationsOfInvoice(inv.id);
    const of = (r: (typeof rows)[number]) => [r.doctorMemberId, r.amountMinor] as const;
    expect(rows.map(of)).toEqual([
      [null, 100000n],
      [w.other.membershipId, 120000n],
      [w.other.membershipId, -120000n],
      // What was given back is worth a little more at the giving rate.
      [null, held - 100000n],
      [null, 50000n],
    ]);
    expect((await invoiceNow(w, inv.id)).lines[0]?.doctorMemberId).toBe(w.dentist.membershipId);
  });

  it('units above those agreed are a line of the visit', async () => {
    const chart = await planOfWork(w, [ROOT], { yes: 0 });
    const first = await atWork(w, chart.patientId, w.dentist);
    const three = [
      ...([
        [24, 'abutment'],
        [25, 'pontic'],
        [26, 'abutment'],
      ] as const),
    ];
    await first.send(add('missing', 25, 0).sent);
    const bridge = await bridgeOf(first, three);
    await first.send(bridge.sent);
    const records = [{ recordIds: bridge.recordIds, serviceId: w.bridge }];
    const offer = await offered(w, me, await made(w, me, chart.patientId, [], { records }), WEEK);
    const plan = await said(w, me, offer, [[itemOf(offer), 'yes']]);
    const [inv] = await agreed(w, plan, [itemOf(plan)], [scheduleOf('USD', '30000')]);
    const work = await atWork(w, chart.patientId, w.dentist);
    const longer = await bridgeOf(
      work,
      [...three.slice(0, 2), [26, 'abutment'], [27, 'abutment']],
      { status: 'done_here', ends: bridge.recordIds },
    );
    const charges = await work.charged({
      ...{ ...longer.sent, ask: true },
      charges: [{ planItemId: itemOf(plan), count: 4 }],
    });
    expect(charges.map((c) => [c.how, c.invoiceId === inv?.id, c.amount?.minor])).toEqual([
      ['in_agreement', true, '30000'],
      ['added', false, '10000'],
    ]);
    const [extra] = await invoicesOf(w, work.visitId);
    expect(linesOf(extra)).toEqual([[w.bridge, 1, '10000', 'plan']]);
  });

  it('a tooth that was taken out leaves its line to be reviewed; put back it waits no more', async () => {
    const { patientId, record, itemId, inv, now } = await agreedOne(w, CROWN, {
      ...{ currency: 'USD', total: '15000' },
    });
    const work = await atWork(w, patientId, w.dentist);
    const out = await work.chair('extracted', 16, { reasonText: 'كسر عمودي', ends: [record] });
    expect(await now()).toMatchObject({ state: 'impossible', charged: { invoiceId: inv.id } });
    expect(await itemReviews(itemId)).toEqual([['impossible', 1, null]]);
    await work.undo(out.recordId, 16);
    expect(await itemReviews(itemId)).toEqual([['impossible', 1, 'gone']]);
  });

  it('its invoice voided, what was done waits and what was not is only accepted', async () => {
    const { plan, patientId, records } = await planOfWork(w, [
      ROOT,
      ['extracted', 38, 'extraction'],
    ]);
    const [root = '', out = ''] = plan.items.map((i) => i.id);
    const [inv] = await agreed(w, plan, [root, out], [scheduleOf('SYP', '380000')]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 36);
    if (!inv) throw new Error('no invoice');
    voided(await voidOf(w.money, await invoiceNow(w, inv.id), { reopenWithLines: false }));
    const after = await planNow(w, me, patientId, plan.id);
    expect(after.items.map((i) => [i.state, i.charged])).toEqual([
      ['done', null],
      ['accepted', null],
    ]);
    expect(await reviewsOf(work.visitId)).toEqual([['not_charged', 1, null]]);
    expect(await auditOf(tenantId(), 'billing.invoice_voided')).not.toEqual([]);
  });
});

describe('at one moment (criterion 2)', () => {
  it('two agreements on one treatment: one invoice', async () => {
    const { plan } = await planOfWork(w, [ROOT]);
    const one = () => agreeRaw(w, plan, [itemOf(plan)], [scheduleOf('SYP', '300000')]);
    const codes = (await Promise.all([one(), one()])).map((r) => r.statusCode).toSorted();
    expect(codes).toEqual([200, 409]);
    expect(await chargeRows(tenantId(), itemOf(plan))).toHaveLength(1);
  });

  it('an agreement while it is being done: it is charged once', async () => {
    for (let round = 0; round < 3; round += 1) {
      const { plan, patientId, records } = await planOfWork(w, [ROOT]);
      const work = await atWork(w, patientId, w.dentist);
      const sent = await work.doneSent(records[0] ?? '', 36);
      const [res] = await Promise.all([
        agreeRaw(w, plan, [itemOf(plan)], [scheduleOf('SYP', '300000')]),
        work.charged(sent),
      ]);
      const rows = await chargeRows(tenantId(), itemOf(plan));
      expect(rows.map((r) => r.by)).toEqual([res.statusCode === 200 ? 'agreement' : 'visit']);
    }
  }, 60_000);
});
