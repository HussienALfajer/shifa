// B-02-07 (spec B-02b criteria 2, 8, 9, 17, 20, 21): what the database keeps about charging the work
// done of a mouth, whoever writes, the owner of the tables included.
// * a treatment, a work and a line have one live charge; a record is held by one work;
// * a charge ends once, its line is a treatment's line of its invoice; work and rows are kept;
// * an issued invoice falls only by its reductions, asks for the rest, and is not voided then;
// * a reduction equals its lines, takes no more than was charged, and moves collections to zero.
import { eq, sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  dentalCharge,
  dentalDone,
  dentalDoneRecord,
  dentalReview,
  installmentPlan,
  invoice,
  invoiceLine,
  invoiceLineDoctor,
  invoiceReduction,
  invoiceReductionLine,
  type Tx,
} from '../src/index.ts';
import { createTestTenants, fixtureId, ownerDb, testDb } from '../test-harness/index.ts';
import {
  CHARGE,
  CHARGED_INVOICE,
  CHARGED_LINE,
  chargedInvoiceRow,
  chargedLineRow,
  chargeRow,
  DONE,
  DONE_RECORD,
  doneRow,
  prepareWork,
  reductionLineRow,
  reductionRow,
} from './isolation/cases/dental-charges.ts';
import { TREATMENT } from './isolation/cases/dental-plans.ts';
import { parentsOf } from './isolation/cases/parents.ts';

const TENANT = fixtureId('charge guard tenant');
const OTHER = fixtureId('charge guard other tenant');
const ACTOR = fixtureId('charge guard actor');
const AT = new Date('2026-12-30T09:00:00Z');
const LATER = new Date('2026-12-30T10:00:00Z');
const [DENIED, CHECK, TAKEN, LINKED] = ['42501', '23514', '23505', '23503'];

const inClinic = <T>(fn: (tx: Tx) => Promise<T>) =>
  testDb().withTenant({ tenantId: TENANT, userId: ACTOR }, fn);
async function codeOf(work: Promise<unknown>): Promise<string | undefined> {
  try {
    await work;
  } catch (err) {
    const { code, cause } = err as { code?: string; cause?: { code?: string } };
    return cause?.code ?? code;
  }
  return undefined;
}
const refusal = (fn: (tx: Tx) => Promise<unknown>) => codeOf(inClinic(fn));
const asOwner = (statement: ReturnType<typeof sql>) =>
  codeOf(
    ownerDb().transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.tenant_id', ${TENANT}, true)`);
      await tx.execute(statement);
    }),
  );
const id = (name: string) => fixtureId(`charge guard ${name}`);
const charge = (set: Partial<typeof dentalCharge.$inferInsert>) =>
  refusal((tx) => tx.insert(dentalCharge).values({ ...chargeRow(TENANT), ...set }));
const change = (set: Partial<typeof dentalCharge.$inferInsert>) =>
  refusal((tx) => tx.update(dentalCharge).set(set).where(eq(dentalCharge.id, CHARGE)));
const setInvoice = (tx: Tx, set: Partial<typeof invoice.$inferInsert>) =>
  tx.update(invoice).set(set).where(eq(invoice.id, CHARGED_INVOICE));
const ISSUE = { numberYear: 2026, number: 78, issuedAt: AT, issuedBy: ACTOR };
const issue = () => inClinic((tx) => setInvoice(tx, { state: 'issued', ...ISSUE }));

/** One reduction as the server writes it; `set` breaks one part of it. */
const reduce = (
  set: {
    amount?: bigint;
    units?: number;
    line?: bigint;
    onInvoice?: bigint;
    state?: 'issued' | 'paid';
    lineId?: string;
  } = {},
) =>
  refusal(async (tx) => {
    const { amount = 150000n } = set;
    await tx.insert(invoiceReduction).values({ ...reductionRow(TENANT), amountMinor: amount });
    await tx.insert(invoiceReductionLine).values({
      ...{ ...reductionLineRow(TENANT), invoiceLineId: set.lineId ?? CHARGED_LINE },
      ...{ units: set.units ?? 1, amountMinor: set.line ?? amount },
    });
    const { onInvoice = amount, state = amount === 150000n ? 'paid' : 'issued' } = set;
    if (onInvoice > 0n) await setInvoice(tx, { reducedMinor: onInvoice, state });
  });

beforeEach(async () => {
  await createTestTenants(TENANT, OTHER);
  await prepareWork({
    tenants: [TENANT, OTHER],
    inTenant: (tenantId, fn) => testDb().withTenant({ tenantId, userId: ACTOR }, fn),
  });
  await inClinic(async (tx) => {
    await tx.insert(dentalDone).values(doneRow(TENANT));
    await tx
      .insert(dentalDoneRecord)
      .values({ tenantId: TENANT, doneId: DONE, recordId: DONE_RECORD, planned: false });
  });
});

describe('charged once (criterion 2)', () => {
  const second = { ...{ id: id('second work'), commandId: id('second command') } };
  const secondLine = { id: id('second line'), position: 1 };
  beforeEach(async () => {
    await inClinic(async (tx) => {
      await tx.insert(dentalDone).values({ ...doneRow(TENANT), ...second });
      await tx.insert(invoiceLine).values({ ...chargedLineRow(TENANT), ...secondLine });
      await tx.insert(dentalCharge).values(chargeRow(TENANT));
    });
  });
  it('refuses a second live charge of a treatment, of a work and by a line', async () => {
    const other = { id: id('second charge'), doneId: second.id, lineId: secondLine.id };
    expect(await charge(other)).toBe(TAKEN);
    expect(await charge({ ...other, planItemId: null, doneId: DONE })).toBe(TAKEN);
    expect(await charge({ ...other, planItemId: null, lineId: CHARGED_LINE })).toBe(TAKEN);
    // Units above an agreement's are a charge of their own (criterion 7).
    expect(await charge({ ...other, by: 'extra' })).toBeUndefined();
  });
  it('charges it again once the first has ended', async () => {
    expect(await change({ endedAt: LATER, endedHow: 'undone', lineId: null })).toBeUndefined();
    const again = { id: id('again'), lineId: secondLine.id };
    expect(await charge(again)).toBeUndefined();
  });
  it('never holds a record in two works', async () => {
    const held = { tenantId: TENANT, doneId: second.id, recordId: DONE_RECORD, planned: false };
    const hold = () => refusal((tx) => tx.insert(dentalDoneRecord).values(held));
    expect(await hold()).toBe(TAKEN);
    const release = { done: false, held: false };
    await inClinic((tx) =>
      tx.update(dentalDoneRecord).set(release).where(eq(dentalDoneRecord.doneId, DONE)),
    );
    expect(await hold()).toBeUndefined();
  });
  it('keeps a line that charges something on its draft', async () => {
    const remove = () =>
      refusal((tx) => tx.delete(invoiceLine).where(eq(invoiceLine.id, CHARGED_LINE)));
    expect(await remove()).toBe(LINKED);
    await change({ endedAt: LATER, endedHow: 'undone', lineId: null });
    expect(await remove()).toBeUndefined();
  });
  it('lets a charge only fall and end once', async () => {
    expect(await change({ units: 2 })).toBe(DENIED);
    expect(await asOwner(sql`update dental_charge set plan_item_id = null`)).toBe(DENIED);
    expect(await change({ endedAt: LATER, endedHow: 'voided', lineId: null })).toBe(CHECK);
    expect(await change({ endedAt: LATER, endedHow: 'voided' })).toBeUndefined();
    expect(await change({ endedAt: null, endedHow: null })).toBe(DENIED);
    expect(await asOwner(sql`delete from dental_charge`)).toBe(DENIED);
  });
  it('takes only a treatment’s line of its own invoice', async () => {
    const plain = { id: id('plain line'), position: 2, treatment: null };
    const elsewhere = { ...chargedInvoiceRow(TENANT), id: id('elsewhere'), visitId: null };
    await inClinic(async (tx) => {
      await tx.insert(invoiceLine).values({ ...chargedLineRow(TENANT), ...plain });
      await tx.insert(invoice).values(elsewhere);
    });
    const other = { id: id('third charge'), doneId: second.id, planItemId: null };
    expect(await charge({ ...other, lineId: plain.id })).toBe(CHECK);
    expect(await charge({ ...other, lineId: secondLine.id, invoiceId: elsewhere.id })).toBe(CHECK);
    expect(await charge({ ...other, lineId: secondLine.id })).toBeUndefined();
  });
});

describe('work and the rows to review', () => {
  const row = { tenantId: TENANT, id: id('review'), cause: 'not_charged' as const, units: 1 };
  const open = (set: Partial<typeof dentalReview.$inferInsert> = {}) =>
    refusal((tx) =>
      tx.insert(dentalReview).values({
        ...{ ...row, branchId: parentsOf(TENANT).branch, doneId: DONE },
        ...{ day: '2026-12-30', openedAt: AT, ...set },
      }),
    );
  const end = (set: Partial<typeof dentalReview.$inferInsert>) =>
    refusal((tx) => tx.update(dentalReview).set(set).where(eq(dentalReview.id, row.id)));
  it('keeps work, its visit, its day and its dentist', async () => {
    expect(await asOwner(sql`update dental_done set done_on = '2026-12-01'`)).toBe(DENIED);
    expect(await asOwner(sql`delete from dental_done`)).toBe(DENIED);
    expect(await asOwner(sql`update dental_done_record set planned = true`)).toBe(DENIED);
    expect(await asOwner(sql`delete from dental_done_record`)).toBe(DENIED);
    const undone = { undoneAt: LATER };
    expect(await refusal((tx) => tx.update(dentalDone).set(undone))).toBeUndefined();
    // Which lines gave way to it: so many of one service, or none.
    expect(await refusal((tx) => tx.update(dentalDone).set({ typedUnits: 1 }))).toBe(CHECK);
  });
  it('has one open row for each work, ended once', async () => {
    expect(await open()).toBeUndefined();
    expect(await open({ id: id('review again') })).toBe(TAKEN);
    expect(await open({ id: id('of nothing'), doneId: null })).toBe(CHECK);
    const ended = { endedAt: LATER, endedBy: ACTOR };
    expect(await end({ ...ended, endedHow: 'leave' })).toBe(CHECK);
    expect(await end({ ...ended, endedHow: 'leave', reason: 'سبب تجريبي' })).toBeUndefined();
    expect(await end({ endedAt: null, endedBy: null, endedHow: null, reason: null })).toBe(DENIED);
    expect(await asOwner(sql`delete from dental_review`)).toBe(DENIED);
    expect(await open({ id: id('review again') })).toBeUndefined();
  });
});

describe('an issued invoice falls by its reductions alone (criterion 17)', () => {
  it('refuses a figure without its reduction, on a draft or after', async () => {
    const lower = (state: 'draft' | 'issued') =>
      refusal((tx) => setInvoice(tx, { reducedMinor: 50000n, state }));
    expect(await lower('draft')).toBe(DENIED);
    await issue();
    expect(await lower('issued')).toBe(DENIED);
  });
  it('takes one that adds up, and is paid once nothing is left to ask', async () => {
    await issue();
    expect(await reduce({ state: 'issued' })).toBeUndefined();
    const paid = await refusal((tx) => setInvoice(tx, { state: 'paid' }));
    expect(paid).toBeUndefined();
    expect(await refusal((tx) => setInvoice(tx, { reducedMinor: 0n }))).toBe(DENIED);
    const voided = { state: 'voided' as const, voidReason: 'سبب تجريبي', voidedAt: LATER };
    expect(await refusal((tx) => setInvoice(tx, { ...voided, voidedBy: ACTOR }))).toBe(CHECK);
  });
  it('asks a payment for no more than what is left', async () => {
    await issue();
    expect(await reduce({ amount: 50000n })).toBeUndefined();
    const pay = (paidMinor: bigint, state: 'paid' | 'partly_paid') =>
      refusal((tx) => setInvoice(tx, { paidMinor, state }));
    expect(await pay(150000n, 'paid')).toBe(DENIED);
    expect(await pay(100000n, 'partly_paid')).toBe(DENIED);
    expect(await pay(100000n, 'paid')).toBeUndefined();
  });
  it('refuses at the end one that does not add up', async () => {
    await issue();
    expect(await reduce({ line: 140000n })).toBe(CHECK);
    expect(await reduce({ amount: 100000n, onInvoice: 0n })).toBe(CHECK);
    expect(await reduce({ units: 2 })).toBe(CHECK);
    const bare = (tx: Tx) => tx.insert(invoiceReduction).values(reductionRow(TENANT));
    expect(await refusal(bare)).toBe(CHECK);
  });
  it('takes only treatments off', async () => {
    const plain = { ...chargedLineRow(TENANT), id: id('plain'), position: 1, treatment: null };
    await inClinic((tx) => tx.insert(invoiceLine).values(plain));
    await issue();
    expect(await reduce({ lineId: plain.id })).toBe(CHECK);
  });
  it('takes no more off a line than it was charged', async () => {
    const beside = { ...chargedLineRow(TENANT), id: id('beside'), position: 1 };
    await inClinic(async (tx) => {
      await tx.insert(invoiceLine).values(beside);
      await setInvoice(tx, { subtotalMinor: 300000n, totalMinor: 300000n });
    });
    await issue();
    expect(await reduce({ amount: 150001n, state: 'issued' })).toBe(CHECK);
    expect(await reduce({ amount: 150000n, state: 'issued' })).toBeUndefined();
  });
  it('lowers what was paid before its plan, and nothing else does', async () => {
    await issue();
    const planId = id('plan');
    const plan = { id: planId, invoiceId: CHARGED_INVOICE, paidBeforeMinor: 90000n };
    await inClinic((tx) =>
      tx.insert(installmentPlan).values({
        ...{ tenantId: TENANT, ...plan, downPaymentMinor: 0n },
        ...{ createdBy: ACTOR, updatedBy: ACTOR },
      }),
    );
    const set = (tx: Tx, paidBeforeMinor: bigint) =>
      tx.update(installmentPlan).set({ paidBeforeMinor }).where(eq(installmentPlan.id, planId));
    expect(await refusal((tx) => set(tx, 40000n))).toBe(DENIED);
    const withReduction = (to: bigint) =>
      refusal(async (tx) => {
        await tx.insert(invoiceReduction).values({ ...reductionRow(TENANT), amountMinor: 50000n });
        await tx
          .insert(invoiceReductionLine)
          .values({ ...reductionLineRow(TENANT), amountMinor: 50000n });
        await setInvoice(tx, { reducedMinor: 50000n });
        await set(tx, to);
      });
    expect(await withReduction(90001n)).toBe(DENIED);
    expect(await withReduction(40000n)).toBeUndefined();
    // Another transaction's reduction opens nothing.
    expect(await refusal((tx) => set(tx, 30000n))).toBe(DENIED);
  });
  it('is never changed or deleted, as whose a line is', async () => {
    await issue();
    await reduce();
    const whose = { invoiceLineId: CHARGED_LINE, since: AT, createdBy: ACTOR };
    await inClinic((tx) =>
      tx
        .insert(invoiceLineDoctor)
        .values({ tenantId: TENANT, ...whose, doctorMemberId: parentsOf(TENANT).membership }),
    );
    for (const table of ['invoice_reduction', 'invoice_reduction_line', 'invoice_line_doctor']) {
      const name = sql.identifier(table);
      expect(await asOwner(sql`update ${name} set tenant_id = tenant_id`)).toBe(DENIED);
      expect(await asOwner(sql`delete from ${name}`)).toBe(DENIED);
    }
  });
});

describe('a treatment’s line', () => {
  it('has no rate: a plan’s price is never converted (criterion 3)', async () => {
    const rate = { ...chargedLineRow(TENANT), id: id('rated'), position: 1 };
    const rated = await refusal((tx) =>
      tx.insert(invoiceLine).values({ ...rate, rateId: id('a rate') }),
    );
    expect(rated).toBe(CHECK);
  });
  it('and its visit has a draft in each currency, one of each', async () => {
    const draft = (set: Partial<typeof invoice.$inferInsert>) =>
      refusal((tx) => tx.insert(invoice).values({ ...chargedInvoiceRow(TENANT), ...set }));
    expect(await draft({ id: id('same currency') })).toBe(TAKEN);
    expect(await draft({ id: id('other currency'), currency: 'USD' })).toBeUndefined();
  });
  it('is done without an answer that was written (criterion 5)', async () => {
    const done = sql`update dental_plan_item set done_on = '2026-12-30', answer = 'open' where id = ${TREATMENT}`;
    expect(await refusal((tx) => tx.execute(done))).toBeUndefined();
  });
});
