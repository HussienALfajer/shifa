// Spec B-02b criteria 1–8, 11 (slice B-02-07), the cases the slice's reviews found: the service of the
// visit's own type, drafts left empty, work corrected on the chart, a void after a row was left as it
// is, an answer of something else, a full draft, a write that fails half way, and what came late.
import { ServiceDetail } from '@shifa/contracts';
import { dentalOffer, invoiceLine } from '@shifa/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  invoiceError,
  issueOf,
  parsed,
  putOf,
  voided,
  voidOf,
} from '../billing/invoices-support.ts';
import { okBody } from '../clinical/drugs-support.ts';
import { ask, draftOf, eventRows, writeOf } from '../clinical/teeth-support.ts';
import { put } from '../entitlements/support.ts';
import { get } from '../queue/support.ts';
import { rewritten } from '../reports/reports-support.ts';
import { createType } from '../scheduling/support.ts';
import {
  agreedOne,
  atWork,
  type ChargeWorld,
  chargeWorld,
  db,
  doneRows,
  ended,
  heldRows,
  invoiceNow,
  invoicesOf,
  itemOf,
  linesOf,
  onlyInvoice,
  planOfWork,
  previewStop,
  reviewsFor,
  reviewsOf,
  stopCharged,
  type Working,
  workIn,
} from './charge-support.ts';
import { pickRaw, setBilling, setPrice } from './support.ts';

let w: ChargeWorld;
/** «قلع سن», whose own service is the extraction. */
let extractionType: string;
beforeAll(async () => {
  w = await chargeWorld(2030_04_08);
  extractionType = (await createType(w.world.app, w.owner, { name: 'قلع سن' })).id;
  const path = `/billing/services/${w.service.extraction}`;
  const { version } = ServiceDetail.parse(okBody(await get(w.world.app, path, w.owner)));
  const body = { expectVersion: version, appointmentTypeIds: [extractionType] };
  okBody(await put(w.world.app, path, body, w.owner));
}, 300_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const ROOT = ['root_canal', 36, 'root_molar'] as const;
const OUT = ['extracted', 38, 'extraction'] as const;
const OUT_TOO = ['extracted', 48, 'extraction'] as const;
const CROWN = ['crown', 17, 'crown_zirconia'] as const;
const LEFT = { how: 'leave', reason: 'هدية للمريض' };
const linesIn = async (work: Working) => (await invoicesOf(w, work.visitId)).map(linesOf);
const issueNow = async (id: string) =>
  parsed(await issueOf(w.money, await invoiceNow(w, id), w.accountant.cookie));
const reopened = async (id: string) =>
  voided(await voidOf(w.money, await invoiceNow(w, id), { reopenWithLines: true })).replacement;

describe('the service of the visit’s own type (criterion 2)', () => {
  const visitOf = async (patientId: string) => {
    const typed = { ...w, typeId: extractionType };
    const { visitId } = await draftOf(typed, w.dentist, patientId);
    return workIn(w, { visitId, patientId }, w.dentist);
  };

  it('is the treatment that was done, whether its line was there before or not', async () => {
    const { patientId, records } = await planOfWork(w, [OUT, ROOT]);
    const [out = '', root = ''] = records;
    const first = await visitOf(patientId);
    await first.done(out, 38);
    const { extraction, root_molar: molar } = w.service;
    expect(await linesIn(first)).toEqual([[[extraction, 1, '80000', 'plan']]]);

    const other = await planOfWork(w, [OUT, ROOT]);
    const second = await visitOf(other.patientId);
    await second.done(other.records[1] ?? '', 36);
    expect(await linesIn(second)).toEqual([
      [
        [extraction, 1, '80000', null],
        [molar, 1, '300000', 'plan'],
      ],
    ]);
    await second.done(other.records[0] ?? '', 38);
    expect(await linesIn(second)).toEqual([
      [
        [molar, 1, '300000', 'plan'],
        [extraction, 1, '80000', 'plan'],
      ],
    ]);
    expect(root).not.toBe('');
  });

  it('issued before the work, waits for reception to say so; another one is charged', async () => {
    const { patientId, records } = await planOfWork(w, [ROOT, OUT, OUT_TOO]);
    const work = await visitOf(patientId);
    await work.done(records[0] ?? '', 36);
    await issueNow((await onlyInvoice(w, work.visitId)).id);
    expect(await work.done(records[1] ?? '', 38)).toMatchObject([{ how: 'waits_for_review' }]);
    expect(await reviewsOf(work.visitId)).toEqual([['not_charged', 1, null]]);
    expect(await work.done(records[2] ?? '', 48)).toMatchObject([{ how: 'added' }]);
    const all = await linesIn(work);
    expect(all.at(-1)).toEqual([[w.service.extraction, 1, '80000', 'plan']]);
  });
});

describe('drafts left empty (criteria 3, 8)', () => {
  it('take the work done again, each in the currency it has', async () => {
    const { patientId, records } = await planOfWork(w, [ROOT, CROWN]);
    const [root = '', crown = ''] = records;
    const work = await atWork(w, patientId, w.dentist);
    await work.done(root, 36);
    await work.done(crown, 17);
    await work.undo(root, 36);
    await work.undo(crown, 17);
    expect(await work.done(crown, 17)).toMatchObject([{ how: 'added' }]);
    await work.done(root, 36);
    const all = await invoicesOf(w, work.visitId);
    expect(all.map((i) => [i.currency, i.totals.total.minor])).toEqual([
      ['SYP', '300000'],
      ['USD', '15000'],
    ]);
  });
});

describe('an invoice voided to a draft after its row was left as it is (criterion 8)', () => {
  it('does not charge what was not done, and the tooth is done again', async () => {
    const { patientId, records } = await planOfWork(w, [ROOT, OUT]);
    const [root = '', out = ''] = records;
    const work = await atWork(w, patientId, w.dentist);
    await work.done(root, 36);
    await work.done(out, 38);
    const inv = await issueNow((await onlyInvoice(w, work.visitId)).id);
    await work.undo(root, 36);
    const [row] = await reviewsFor(w, patientId);
    await ended(w, row?.id ?? '', LEFT);
    const next = await reopened(inv.id);
    expect(linesOf(next ?? undefined)).toEqual([[w.service.extraction, 1, '80000', 'plan']]);
    expect(await heldRows(root)).toEqual([]);
    expect(await work.done(root, 36)).toMatchObject([{ how: 'added', invoiceId: next?.id }]);
  });

  it('asks again for the approval of a discount that is a larger share now', async () => {
    expect((await setBilling(w, { discountLimitPct: '20' })).statusCode).toBe(200);
    try {
      const { patientId, records } = await planOfWork(w, [ROOT]);
      const work = await atWork(w, patientId, w.dentist);
      await work.done(records[0] ?? '', 36);
      const said = { surfaces: ['O', 'D'], ask: true };
      const filled = { ...said, charges: [{ serviceId: w.service.filling_two }] };
      const [one] = [
        await work.chair('filling', 24, filled),
        await work.chair('filling', 25, filled),
      ];
      const draft = await onlyInvoice(w, work.visitId);
      const lines = draft.lines.map(({ id, serviceId, quantity }) => ({ id, serviceId, quantity }));
      const off = { discount: { kind: 'amount', value: '110000' }, discountReasonCode: 'other' };
      parsed(await putOf(w.money, draft, { lines, ...off }, w.owner));
      const inv = await issueNow(draft.id);
      await work.undo(one.recordId, 24);
      const next = await reopened(inv.id);
      // 22% of what it was, and a quarter of what is left.
      expect(next?.totals.discount.minor).toBe('100000');
      const res = await issueOf(w.money, next ?? inv);
      expect([res.statusCode, invoiceError(res).code]).toEqual([403, 'discount_above_limit']);
    } finally {
      await setBilling(w, { discountLimitPct: '100' });
    }
  });
});

describe('work corrected on the chart (criteria 6, 8)', () => {
  const as = (serviceId: string) => ({ ask: true, charges: [{ serviceId }] });
  const crowned = async () => {
    const { patientId } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    const { crown_zirconia: zirconia, crown_metal: metal } = w.service;
    const crown = await work.chair('crown', 25, { detail: 'zirconia', ...as(zirconia) });
    const change = async (body: Record<string, unknown>) =>
      ask('change', crown.recordId, 25, await work.versionOf(25), body);
    return { work, crown, change, zirconia, metal, patientId };
  };

  it('is charged as what it is now, when the dentist says so', async () => {
    const { work, crown, change, metal } = await crowned();
    const told = await work.charged(await change({ detail: 'metal', ...as(metal) }));
    expect(told.map((c) => c.how)).toEqual(['line_removed', 'added']);
    expect((await linesIn(work)).at(-1)).toEqual([[metal, 1, '6000', 'chair']]);
    // And taken back like any other.
    await work.charged(ask('remove', crown.recordId, 25, await work.versionOf(25)));
    expect((await linesIn(work)).flat()).toEqual([]);
  });

  it('asks when it is not what it was charged as; today’s screens leave it to be reviewed', async () => {
    const { work, change, metal } = await crowned();
    const { code, treatments } = await work.asked(await change({ detail: 'metal', ask: true }));
    expect([code, treatments.map((t) => t.serviceId)]).toEqual(['needs_charge', [metal]]);
    const told = await work.charged(await change({ detail: 'metal' }));
    expect(told.map((c) => c.how)).toEqual(['line_removed', 'waits_for_review']);
    expect((await reviewsOf(work.visitId)).map(([cause]) => cause)).toEqual(['not_charged']);
  });

  it('keeps its line while nothing else fits, and is asked about when something does', async () => {
    const { patientId } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    const { filling_two: two } = w.service;
    const filling = await work.chair('filling', 24, { surfaces: ['O', 'D'], ...as(two) });
    const change = async (body: Record<string, unknown>) =>
      ask('change', filling.recordId, 24, await work.versionOf(24), { ask: true, ...body });
    expect(await work.charged(await change({ surfaces: ['O', 'M'] }))).toEqual([]);
    expect(await linesIn(work)).toEqual([[[two, 1, '100000', 'chair']]]);
    // With two fillings on the list only the dentist knows which it is now.
    const picks = [{ readyKey: 'filling_large', price: '150000', currency: 'SYP' }];
    expect((await pickRaw(w, picks)).statusCode).toBeLessThan(300);
    const { code, treatments } = await work.asked(await change({ surfaces: ['O', 'M', 'D'] }));
    expect([code, treatments.length]).toEqual(['needs_charge', 2]);
    expect(await linesIn(work)).toEqual([[[two, 1, '100000', 'chair']]]);
  });

  it('after the invoice was issued, that one waits and the new one is charged', async () => {
    const { work, crown, change, metal } = await crowned();
    const [inv] = await invoicesOf(w, work.visitId);
    await issueNow(inv?.id ?? '');
    const told = await work.charged(await change({ detail: 'metal', ...as(metal) }));
    expect(told.map((c) => c.how)).toEqual(['waits_for_review', 'added']);
    expect(await reviewsOf(work.visitId)).toEqual([['not_done', 1, null]]);
    expect((await linesIn(work)).at(-1)).toEqual([[metal, 1, '6000', 'chair']]);
    expect((await doneRows(work.visitId)).map((d) => d.undoneAt === null)).toEqual([false, true]);
    // Taken back and done again it is one line of the draft still.
    await work.charged(ask('undo', crown.recordId, 25, await work.versionOf(25)));
    const lines = (await linesIn(work)).at(-1) ?? [];
    expect(lines.length).toBeLessThanOrEqual(1);
  });
});

describe('an answer of something else (criterion 6)', () => {
  it('is asked back with the treatment the work belongs to', async () => {
    const { plan, patientId, records } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    const free = await work.doneSent(records[0] ?? '', 36, {
      ask: true,
      charges: [{ free: true }],
    });
    const { code, treatments } = await work.asked(free);
    expect([code, treatments.map((t) => t.planItemId)]).toEqual(['needs_charge', [itemOf(plan)]]);
    const own = { ask: true, charges: [{ planItemId: itemOf(plan) }] };
    expect(await work.done(records[0] ?? '', 36, own)).toMatchObject([{ how: 'added' }]);
  });
});

describe('work is never refused for its charge (criteria 1, 11)', () => {
  it('with a full draft it is kept and waits to be charged', async () => {
    const { patientId, records } = await planOfWork(w, [ROOT, OUT]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 36);
    const { id } = await onlyInvoice(w, work.visitId);
    const [line] = await db().select().from(invoiceLine).where(eq(invoiceLine.invoiceId, id));
    if (!line) throw new Error('no line');
    const { id: _, ...like } = line;
    await db()
      .insert(invoiceLine)
      .values(
        Array.from({ length: 49 }, (__, i) => ({ ...like, position: i + 1, treatment: null })),
      );
    expect(await work.done(records[1] ?? '', 38)).toMatchObject([{ how: 'waits_for_review' }]);
    expect((await reviewsOf(work.visitId)).map((r) => r[0])).toEqual(['not_charged']);
    expect((await invoiceNow(w, id)).lines).toHaveLength(50);
  });

  it('a failure half way leaves neither the record nor a line; sent again, both', async () => {
    const { patientId, records } = await planOfWork(w, [ROOT]);
    const work = await atWork(w, patientId, w.dentist);
    const sent = await work.doneSent(records[0] ?? '', 36);
    await db().execute(sql`create function test_no_charge() returns trigger language plpgsql
      as $$ begin raise exception 'no charge now'; end $$`);
    await db().execute(sql`create trigger test_no_charge before insert on dental_charge
      for each row execute function test_no_charge()`);
    try {
      const res = await writeOf(w, w.dentist.cookie, work.visitId, [sent]);
      expect(res.statusCode).toBe(500);
      expect(await eventRows(work.visitId)).toEqual([]);
      expect(await invoicesOf(w, work.visitId)).toEqual([]);
      expect(await doneRows(work.visitId)).toEqual([]);
    } finally {
      await db().execute(sql`drop trigger test_no_charge on dental_charge`);
      await db().execute(sql`drop function test_no_charge()`);
    }
    expect(await work.charged(sent)).toMatchObject([{ how: 'added' }]);
  });

  it('sent late by a device that was offline: stopped since it waits, agreed on since it is charged', async () => {
    const stopped = await planOfWork(w, [ROOT]);
    const work = await atWork(w, stopped.patientId, w.dentist);
    const sent = await work.doneSent(stopped.records[0] ?? '', 36);
    await stopCharged(w, stopped.plan.id, await previewStop(w, stopped.plan.id));
    expect(await work.charged(sent)).toMatchObject([{ how: 'waits_for_review' }]);

    const agreed = await agreedOne(w, ROOT, { currency: 'SYP', total: '300000' });
    const then = await atWork(w, agreed.patientId, w.dentist);
    const late = await then.doneSent(agreed.record, 36);
    expect(await then.charged(late)).toMatchObject([
      { how: 'in_agreement', invoiceId: agreed.inv.id },
    ]);
  });
});

describe('a service of another currency added in the drawer (criterion 3)', () => {
  /** A crown’s draft in dollars, saved with a consultation in pounds beside it. */
  const besideCrown = async (line: Record<string, unknown>, body = {}, cookie = w.desk.cookie) => {
    const { patientId, records } = await planOfWork(w, [CROWN]);
    const work = await atWork(w, patientId, w.dentist);
    await work.done(records[0] ?? '', 17);
    const draft = await onlyInvoice(w, work.visitId);
    const kept = draft.lines.map(({ id, serviceId, quantity }) => ({ id, serviceId, quantity }));
    const added = { serviceId: w.money.services.visit, quantity: 1, ...line };
    const res = await putOf(w.money, draft, { lines: [...kept, added], ...body }, cookie);
    const all = await invoicesOf(w, work.visitId);
    return { res, pounds: all.find((i) => i.currency === 'SYP') };
  };
  const ALL_OFF = { discount: { kind: 'percent', value: '100' } };

  it('takes its discount under the same limit, with a reason and who approved it', async () => {
    expect((await setBilling(w, { discountLimitPct: '10' })).statusCode).toBe(200);
    try {
      const { res, pounds } = await besideCrown(ALL_OFF);
      expect([res.statusCode, invoiceError(res).code]).toEqual([403, 'discount_above_limit']);
      expect(pounds).toBeUndefined();
      const small = await besideCrown({ discount: { kind: 'percent', value: '10' } });
      expect([small.res.statusCode, small.pounds?.totals.total.minor]).toEqual([200, '135000']);
      const bare = await besideCrown(ALL_OFF, {}, w.owner);
      expect(bare.res.statusCode).toBe(400);
      const given = await besideCrown(ALL_OFF, { discountReasonCode: 'humanitarian' }, w.owner);
      expect(given.pounds).toMatchObject({
        ...{ totals: { total: { minor: '0' } }, discountReasonCode: 'humanitarian' },
      });
      expect((await issueOf(w.money, given.pounds ?? { id: '', version: 0 })).statusCode).toBe(200);
    } finally {
      await setBilling(w, { discountLimitPct: '100' });
    }
  });

  it('keeps the lab cost that was typed, in its own currency', async () => {
    // 1.30 dollars at 130.
    const { res, pounds } = await besideCrown({ labCost: '130' });
    expect(res.statusCode).toBe(200);
    expect(pounds?.lines.map((l) => l.labCost?.minor)).toEqual(['16900']);
  });
});

describe('an offer that ended before the work (criterion 5)', () => {
  it('costs what the list says now', async () => {
    const { plan, patientId, records } = await planOfWork(w, [ROOT], { yes: 0 });
    const over = { validUntil: '2020-01-01' };
    await rewritten((tx) =>
      tx.update(dentalOffer).set(over).where(eq(dentalOffer.planId, plan.id)),
    );
    expect((await setPrice(w, 'root_molar', '350000')).statusCode).toBe(200);
    try {
      const work = await atWork(w, patientId, w.dentist);
      expect(await work.done(records[0] ?? '', 36)).toMatchObject([
        { how: 'added', amount: { currency: 'SYP', minor: '350000' } },
      ]);
    } finally {
      await setPrice(w, 'root_molar', '300000');
    }
  });
});
