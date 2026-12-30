// Spec B-02b criteria 1–3, 5–7, 10, 11 (slice B-02-07): what «تم اليوم» charges, what it asks first,
// and today's screens, which never ask and lose nothing.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { putOf } from '../billing/invoices-support.ts';
import { inRoom, queueOf } from '../clinical/support.ts';
import { add, chartAssistant, dentalAudit, dentalPack } from '../clinical/teeth-support.ts';
import {
  atWork,
  bridgeOf,
  type ChargeWorld,
  chargeRows,
  chargeWorld,
  doneRows,
  invoiceNow,
  invoicesOf,
  itemOf,
  linesOf,
  onlyInvoice,
  planOfWork,
  reviewsOf,
  WEEK,
  workIn,
} from './charge-support.ts';
import { item, made, offered, planNow, refusal, said, setPrice } from './support.ts';

let w: ChargeWorld;
let me: string;
const tenantId = () => w.clinic.clinicId;
beforeAll(async () => {
  w = await chargeWorld(2030_04_01);
  me = w.dentist.cookie;
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

describe('a treatment of a plan (criteria 1, 2)', () => {
  it('goes on the visit’s draft at the plan’s price for the dentist who did it', async () => {
    const { plan, patientId, records } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
    const work = await atWork(w, patientId, w.other);
    const charges = await work.done(records[0] ?? '', 36, { ask: true });
    const inv = await onlyInvoice(w, work.visitId);
    expect(charges).toEqual([
      {
        ...{ how: 'added', planItemId: itemOf(plan) },
        ...{ invoiceId: inv.id, lineId: inv.lines[0]?.id },
        amount: { currency: 'SYP', minor: '300000' },
      },
    ]);
    expect(inv).toMatchObject({
      ...{ state: 'draft', currency: 'SYP', planName: 'خطة العلاج', reductions: [] },
      totals: { total: { minor: '300000' } },
      lines: [{ doctorMemberId: w.other.membershipId }],
    });
    expect(linesOf(inv)).toEqual([[w.service.root_molar, 1, '300000', 'plan']]);
    const after = await planNow(w, me, patientId, plan.id);
    expect(item(after)).toMatchObject({
      state: 'done',
      unaccepted: false,
      charged: { invoiceId: inv.id, by: 'visit' },
    });
  });

  it('keeps the price the patient said yes to and its part of the discounts', async () => {
    const { plan, patientId, records } = await planOfWork(w, [['crown', 16, 'crown_zirconia']]);
    expect((await setPrice(w, 'crown_zirconia', '20000', 'USD')).statusCode).toBe(200);
    const work = await atWork(w, patientId, w.dentist);
    const [charge] = await work.done(records[0] ?? '', 16, { ask: true });
    expect(charge).toMatchObject({
      planItemId: itemOf(plan),
      amount: { currency: 'USD', minor: '15000' },
    });
    expect((await setPrice(w, 'crown_zirconia', '15000', 'USD')).statusCode).toBe(200);
  });

  it('is written once when the same command comes again, whatever it says of `ask`', async () => {
    const { plan, patientId, records } = await planOfWork(w, [['root_canal', 46, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    const sent = await work.doneSent(records[0] ?? '', 46, { ask: true });
    const first = await work.charged(sent);
    const { ask, ...old } = sent;
    expect(ask).toBe(true);
    // What the dentist said of the consent (B-02-09) is a part of the command.
    expect(await work.charged({ ...old, consentAnswer: 'went_on' })).toEqual(first);
    expect(await chargeRows(tenantId(), itemOf(plan))).toHaveLength(1);
    expect((await onlyInvoice(w, work.visitId)).lines).toHaveLength(1);
  });

  it('is charged once when two devices send it at the same moment', async () => {
    const { plan, patientId, records } = await planOfWork(w, [['root_canal', 37, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    const [a, b] = [
      await work.doneSent(records[0] ?? '', 37),
      await work.doneSent(records[0] ?? '', 37),
    ];
    const all = await Promise.all([work.send(a), work.send(b)]);
    expect(all.flatMap((r) => r.applied)).toHaveLength(1);
    expect(all.flatMap((r) => r.refused.map((x) => x.code))).toEqual(['stale_tooth']);
    expect(await chargeRows(tenantId(), itemOf(plan))).toHaveLength(1);
    expect((await onlyInvoice(w, work.visitId)).lines).toHaveLength(1);
  });
});

describe('two currencies in one visit (criterion 3)', () => {
  it('are two drafts, and nothing is converted', async () => {
    const { patientId, records } = await planOfWork(w, [
      ['root_canal', 26, 'root_molar'],
      ['crown', 17, 'crown_zirconia'],
      ['extracted', 38, 'extraction'],
    ]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 26);
    await work.done(records[1] ?? '', 17);
    await work.done(records[2] ?? '', 38);
    const all = await invoicesOf(w, work.visitId);
    expect(all.map((i) => [i.currency, i.totals.total.minor, i.lines.length])).toEqual([
      ['SYP', '380000', 2],
      ['USD', '15000', 1],
    ]);
  });

  it('beside the type’s service, which goes once and in its own currency', async () => {
    const booked = await inRoom(w, w.dentist, '10:00');
    const { patientId } = booked;
    const crown = add('crown', 14, 0, { status: 'planned' });
    const work = workIn(w, booked, w.dentist);
    await work.send(crown.sent);
    const draft = await made(w, me, patientId, [[crown.recordId, 'crown_zirconia']]);
    const plan = await offered(w, me, draft, WEEK);
    await said(w, me, plan, [[itemOf(plan), 'yes']]);
    await work.done(crown.recordId, 14);
    const all = await invoicesOf(w, work.visitId);
    expect(all.map((i) => [i.currency, i.lines.map((l) => l.serviceId)]).toSorted()).toEqual([
      ['SYP', [w.money.services.visit]],
      ['USD', [w.service.crown_zirconia]],
    ]);
    // Reception's card has both; the one it always had is the newest.
    const { inRoom: card } = await queueOf(w, w.dentist);
    expect(card?.invoices?.map((i) => i.id).toSorted()).toEqual(all.map((i) => i.id).toSorted());
    expect(card?.invoice?.id).toBe(card?.invoices?.at(-1)?.id);
  });
});

describe('done before the patient said yes (criterion 5)', () => {
  it('costs what the offer says while it is valid, and the plan says so', async () => {
    const { plan, patientId, records } = await planOfWork(w, [['root_canal', 36, 'root_molar']], {
      yes: 0,
    });
    expect((await setPrice(w, 'root_molar', '350000')).statusCode).toBe(200);
    const work = await atWork(w, patientId, w.dentist);
    const [charge] = await work.done(records[0] ?? '', 36, { ask: true });
    expect(charge?.amount?.minor).toBe('300000');
    expect(item(await planNow(w, me, patientId, plan.id))).toMatchObject({
      state: 'done',
      unaccepted: true,
    });
    expect((await setPrice(w, 'root_molar', '300000')).statusCode).toBe(200);
  });
});

describe('work of no plan (criterion 6)', () => {
  it('asks what it is charged as, with the price of each, and writes nothing yet', async () => {
    const { patientId } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    const filling = add('filling', 24, 0, { status: 'done_here', surfaces: ['O', 'D'], ask: true });
    const { code, treatments } = await work.asked(filling.sent);
    expect(code).toBe('needs_charge');
    expect(treatments).toEqual([
      {
        ...{ planItemId: null, planName: null, serviceId: w.service.filling_two },
        ...{
          name: expect.any(String) as unknown,
          teeth: [24],
          count: 1,
          planned: null,
          accepted: null,
        },
        inAgreement: false,
        unitPrice: { currency: 'SYP', minor: '100000' },
        amount: { currency: 'SYP', minor: '100000' },
      },
    ]);
    expect(await doneRows(work.visitId)).toEqual([]);
    expect(await invoicesOf(w, work.visitId)).toEqual([]);

    const answer = { charges: [{ serviceId: w.service.filling_two }] };
    const [charge] = await work.charged({ ...filling.sent, ...answer });
    expect(charge).toMatchObject({ how: 'added', planItemId: null, amount: { minor: '100000' } });
    const inv = await onlyInvoice(w, work.visitId);
    expect(linesOf(inv)).toEqual([[w.service.filling_two, 1, '100000', 'chair']]);
    expect(inv.planName).toBeNull();
  });

  it('«دون حساب» charges nothing and is in the audit log with no tooth and no price', async () => {
    const { patientId } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    const { charges } = await work.chair('filling', 24, {
      ...{ surfaces: ['O'], ask: true, charges: [{ free: true }] },
    });
    expect(charges).toEqual([
      { how: 'free', planItemId: null, invoiceId: null, lineId: null, amount: null },
    ]);
    expect(await invoicesOf(w, work.visitId)).toEqual([]);
    expect(await reviewsOf(work.visitId)).toEqual([]);
    const [row] = (await dentalAudit(tenantId(), 'dental.work_free')).slice(-1);
    const [work1] = await doneRows(work.visitId);
    expect(row?.data).toEqual({ patientId, doneId: work1?.id });
  });

  it('waits for a price without a question when nothing priced fits', async () => {
    const { patientId } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    const { charges } = await work.chair('veneer', 21, { ask: true });
    expect(charges).toMatchObject([{ how: 'waits_for_price', invoiceId: null }]);
    expect(await reviewsOf(work.visitId)).toEqual([['no_price', 1, null]]);
  });
});

describe('another count than the planned one (criterion 7)', () => {
  /** Three units planned and accepted; the chart gets `teeth` of them done. */
  async function planned3() {
    const { patientId } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    const gap = add('missing', 25, 0);
    await work.send(gap.sent);
    const three = [
      [24, 'abutment'],
      [25, 'pontic'],
      [26, 'abutment'],
    ] as const;
    const bridge = await bridgeOf(work, three);
    await work.send(bridge.sent);
    const plan = await offered(
      w,
      me,
      await made(w, me, patientId, [], {
        records: [{ recordIds: bridge.recordIds, serviceId: w.bridge }],
      }),
      WEEK,
    );
    await said(w, me, plan, [[itemOf(plan), 'yes']]);
    const longer = await bridgeOf(
      work,
      [...three.slice(0, 2), [26, 'abutment'], [27, 'abutment']],
      {
        ...{ status: 'done_here', ends: bridge.recordIds },
      },
    );
    return { work, plan, longer };
  }

  it('is shown first, and the accepted price of a unit holds for them all', async () => {
    const { work, plan, longer } = await planned3();
    const sent = { ...longer.sent, ask: true };
    const { code, treatments } = await work.asked(sent);
    expect(code).toBe('needs_charge');
    expect(treatments).toMatchObject([
      {
        planItemId: itemOf(plan),
        ...{ teeth: [24, 25, 26, 27], count: 4, planned: 3, accepted: true, inAgreement: false },
        unitPrice: { minor: '10000' },
        amount: { minor: '40000' },
      },
    ]);
    const charges = [{ planItemId: itemOf(plan), count: 4 }];
    const [charge] = await work.charged({ ...sent, charges });
    expect(charge).toMatchObject({ how: 'added', amount: { currency: 'USD', minor: '40000' } });
    const [row] = (await dentalAudit(tenantId(), 'dental.work_recounted')).slice(-1);
    expect(row?.data).toMatchObject({ itemId: itemOf(plan), count: 4, planned: 3 });
  });

  it('is charged as counted when nobody can be asked', async () => {
    const { work, longer } = await planned3();
    const [charge] = await work.charged(longer.sent);
    expect(charge).toMatchObject({ how: 'added', amount: { minor: '40000' } });
  });
});

describe('today’s screen and a queue made offline (criterion 11)', () => {
  it('record everything and leave what is not clear to be reviewed', async () => {
    const { patientId, records } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    const filling = add('filling', 24, 0, { status: 'done_here', surfaces: ['O'] });
    const veneer = add('veneer', 21, 0, { status: 'done_here' });
    const { applied, refused } = await work.send(
      await work.doneSent(records[0] ?? '', 36),
      filling.sent,
      veneer.sent,
    );
    expect(refused).toEqual([]);
    expect(applied.map((a) => a.charges.map((c) => c.how))).toEqual([
      ['added'],
      ['waits_for_review'],
      ['waits_for_price'],
    ]);
    expect(await reviewsOf(work.visitId)).toEqual([
      ['not_charged', 1, null],
      ['no_price', 1, null],
    ]);
  });
});

describe('who sees prices (criterion 10), and a clinic without the pack', () => {
  it('no amount reaches one without the right, in the answer nor in the question', async () => {
    const { patientId, records } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    const helper = await chartAssistant(w);
    const theirs = workIn(w, work, helper);
    const filling = add('filling', 24, 0, { status: 'done_here', surfaces: ['O'], ask: true });
    const { treatments } = await theirs.asked(filling.sent);
    expect(treatments).toHaveLength(1);
    expect(JSON.stringify(treatments)).not.toMatch(/minor/);
    const [charge] = await theirs.done(records[0] ?? '', 36, { ask: true });
    expect(charge).toMatchObject({ how: 'added' });
    expect(charge).not.toHaveProperty('amount');
    // The line is the dentist's, whoever recorded it.
    const inv = await onlyInvoice(w, work.visitId);
    expect(inv.lines[0]?.doctorMemberId).toBe(w.dentist.membershipId);
  });

  it('the chart of a clinic whose pack ended is closed; its drafts stay reception’s', async () => {
    const { patientId, records } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 36);
    const inv = await onlyInvoice(w, work.visitId);
    await dentalPack(w, false);
    expect((await invoiceNow(w, inv.id)).totals.total.minor).toBe('300000');
    await dentalPack(w, true);
  });
});

describe('reception’s draft with a treatment on it (criterion 3)', () => {
  it('keeps the line: it is the doctor’s to take back', async () => {
    const { patientId, records } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 36);
    const inv = await onlyInvoice(w, work.visitId);
    const visit = { serviceId: w.money.services.visit, quantity: 1 };
    const res = await putOf(w.money, inv, { lines: [visit] }, w.accountant.cookie);
    expect(refusal(res)).toEqual([409, 'line_of_plan']);
    const [line] = inv.lines;
    const more = await putOf(
      w.money,
      inv,
      { lines: [{ id: line?.id, serviceId: line?.serviceId, quantity: 1 }, visit] },
      w.accountant.cookie,
    );
    expect(more.statusCode).toBe(200);
  });
});

it('a command id of another command is refused, and nothing is charged', async () => {
  const { patientId, records } = await planOfWork(w, [['root_canal', 36, 'root_molar']]);
  const work = await atWork(w, patientId, w.dentist);
  const commandId = randomUUID();
  await work.send({ ...add('watch', 11, 0).sent, commandId });
  const sent = await work.doneSent(records[0] ?? '', 36);
  expect(await work.asked({ ...sent, commandId })).toMatchObject({ code: 'command_id_taken' });
  expect(await doneRows(work.visitId)).toEqual([]);
});
