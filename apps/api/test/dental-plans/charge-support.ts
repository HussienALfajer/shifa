// Helpers of the charging tests (slice B-02-07): the clinic of the plans' tests with rates, an open
// drawer and an accountant, work done on the chart with what it was charged as, and the invoices and
// the rows behind it.
import { randomUUID } from 'node:crypto';
import {
  type AppliedToothCharge,
  type DentalPlan,
  type Invoice,
  PlanAccount,
  PlanAgreed,
  PlanStoppedCharged,
  ReviewDone,
  ReviewPrices,
  Reviews,
  StopPreview,
  type ToothRefusalCode,
} from '@shifa/contracts';
import { dentalCharge, dentalDone, dentalDoneRecord, dentalReview, invoice } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, ne } from 'drizzle-orm';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { parsed, readOf } from '../billing/invoices-support.ts';
import { type PaymentWorld, paid, paymentWorld, payOf } from '../billing/payments-support.ts';
import { okBody } from '../clinical/drugs-support.ts';
import {
  add,
  ask,
  at,
  draftOf,
  mouth,
  mouthOf,
  type Sent,
  writeOf,
  written,
} from '../clinical/teeth-support.ts';
import { DAY, get, type Member, post } from '../queue/support.ts';
import { createType } from '../scheduling/support.ts';
import {
  type Body,
  item,
  type Listed,
  made,
  mouthWith,
  offered,
  type PlanWorld,
  pickRaw,
  planNow,
  planned,
  rowsOf,
  said,
  withPlans,
} from './support.ts';

export const db = () => superuserDb(workerDatabaseName());
export interface ChargeWorld extends PlanWorld {
  money: PaymentWorld;
  /** A bridge of zirconia, 100 USD a unit. */
  bridge: string;
  /** A visit type with no service of its own: nothing but the work is on its invoice. */
  plainType: string;
}
export async function chargeWorld(
  seed: number,
  options: Parameters<typeof paymentWorld>[1] = {},
): Promise<ChargeWorld> {
  const money = await paymentWorld(seed, options);
  const w = await withPlans(money.day);
  const picks = [{ readyKey: 'bridge_zirconia', price: '10000', currency: 'USD' }];
  const [bridge] = rowsOf(await pickRaw(w, picks)).filter(
    (s) => s.dental?.readyKey === 'bridge_zirconia',
  );
  if (!bridge) throw new Error('no bridge in the list');
  const plainType = (await createType(w.world.app, w.owner, { name: 'معالجة سنية' })).id;
  return { ...w, money, bridge: bridge.id, plainType };
}

/** An offer’s last day, which a jump to tomorrow does not reach. */
export const WEEK = addDays(DAY, 7);
type Planned = readonly [chartItem: string, tooth: number, key: Listed];
/** An offered plan of these; `yes`: how many of them the patient said yes to, all without it. */
export async function planOfWork(
  w: ChargeWorld,
  asked: readonly Planned[],
  { yes = asked.length, patientId }: { yes?: number; patientId?: string } = {},
): Promise<{ plan: DentalPlan; patientId: string; records: string[] }> {
  const records = asked.map(([chartItem, tooth]) => planned(chartItem, tooth));
  const chart = await mouthWith(w, records, patientId);
  const me = w.dentist.cookie;
  const ids = records.map((r) => r.recordId);
  const draft = await made(
    w,
    me,
    chart,
    asked.map(([, , key], i) => [ids[i] ?? '', key] as const),
  );
  const plan = await offered(w, me, draft, WEEK);
  const answers = plan.items.slice(0, yes).map((i) => [i.id, 'yes'] as const);
  if (answers.length === 0) return { plan, patientId: chart, records: ids };
  return { plan: await said(w, me, plan, answers), patientId: chart, records: ids };
}
export const itemOf = (plan: DentalPlan, i = 0) => item(plan, i).id;

/** A visit in which `m` works on a chart, with the versions of its teeth read before each command. */
export async function atWork(w: ChargeWorld, patientId: string, m: Pick<Member, 'cookie'>) {
  const { visitId } = await draftOf({ ...w, typeId: w.plainType }, m, patientId);
  return workIn(w, { visitId, patientId }, m);
}
export type Working = ReturnType<typeof workIn>;
export function workIn(
  w: ChargeWorld,
  { visitId, patientId }: { visitId: string; patientId: string },
  { cookie }: Pick<Member, 'cookie'>,
) {
  const versions = async () =>
    new Map(
      mouth(await mouthOf(w, cookie, patientId)).versions.map((v) => [v.tooth, v.version] as const),
    );
  const versionOf = async (tooth: number) => (await versions()).get(tooth) ?? 0;
  const send = async (...commands: Body[]) => written(await writeOf(w, cookie, visitId, commands));
  /**
   * The charges of one command that is applied. Asked about a consent (B-02-09), the dentist goes on:
   * consent-work.test.ts has that question.
   */
  const charged = async (command: Body): Promise<AppliedToothCharge[]> => {
    const wentOn = command['ask'] === true ? { consentAnswer: 'went_on' } : {};
    const { applied, refused } = await send({ ...wentOn, ...command });
    const [one] = applied;
    if (!one || refused.length > 0) throw new Error(JSON.stringify(refused));
    return one.charges;
  };
  const doneSent = async (recordId: string, tooth: number, body: Body = {}): Promise<Sent> =>
    ask('mark_done', recordId, tooth, await versionOf(tooth), body);
  return {
    ...{ visitId, patientId, versions, versionOf, send, charged, doneSent },
    /** «تم اليوم» on a planned record. */
    done: async (recordId: string, tooth: number, body: Body = {}) =>
      charged(await doneSent(recordId, tooth, body)),
    undo: async (recordId: string, tooth: number) =>
      charged(ask('undo', recordId, tooth, await versionOf(tooth))),
    /** Work of no plan. */
    chair: async (chartItem: string, tooth: number, body: Body = {}) => {
      const one = add(chartItem, tooth, await versionOf(tooth), { status: 'done_here', ...body });
      return { ...one, charges: await charged(one.sent) };
    },
    /** What a command is asked back, when it is. */
    asked: async (command: Body) => {
      const { applied, refused } = await send(command);
      const [one] = refused;
      if (!one || applied.length > 0) throw new Error('not refused');
      const code: ToothRefusalCode = one.code;
      return { code, treatments: one.treatments ?? [] };
    },
  };
}
/** A bridge of zirconia over these teeth, planned or done here over the `ends`. */
export async function bridgeOf(
  work: Working,
  teeth: readonly (readonly [tooth: number, role: 'abutment' | 'pontic'])[],
  body: Body = {},
) {
  const now = await work.versions();
  const parts = teeth.map(([tooth, role]) => ({ recordId: randomUUID(), tooth, role }));
  const sent = {
    ...{ commandId: randomUUID(), deviceTime: new Date().toISOString(), kind: 'add' },
    ...{ item: 'bridge', groupId: randomUUID(), detail: 'zirconia', status: 'planned', parts },
    baseVersions: at(...teeth.map(([tooth]) => [tooth, now.get(tooth) ?? 0] as const)),
    ...body,
  };
  return { sent, recordIds: parts.map((p) => p.recordId) };
}

/** The visit's invoices that stand, the oldest first, as the accountant reads them. */
export async function invoicesOf(w: ChargeWorld, visitId: string): Promise<Invoice[]> {
  const rows = await db()
    .select({ id: invoice.id })
    .from(invoice)
    .where(and(eq(invoice.visitId, visitId), ne(invoice.state, 'voided')))
    .orderBy(asc(invoice.createdAt), asc(invoice.id));
  return Promise.all(rows.map((r) => invoiceNow(w, r.id)));
}
export const invoiceNow = async (w: ChargeWorld, id: string) =>
  parsed(await readOf(w.money, id, w.accountant.cookie));
/** `[service, count, minor, treatment]` of each line. */
export const linesOf = (inv: Invoice | undefined) =>
  inv?.lines.map((l) => [l.serviceId, l.quantity, l.total.minor, l.treatment]) ?? [];
export const onlyInvoice = async (w: ChargeWorld, visitId: string): Promise<Invoice> => {
  const [one, ...others] = await invoicesOf(w, visitId);
  if (!one || others.length > 0) throw new Error('not one invoice');
  return one;
};

export const chargeRows = (tenantId: string, itemId?: string) =>
  db()
    .select()
    .from(dentalCharge)
    .where(
      and(
        eq(dentalCharge.tenantId, tenantId),
        itemId === undefined ? undefined : eq(dentalCharge.planItemId, itemId),
      ),
    )
    .orderBy(asc(dentalCharge.createdAt), asc(dentalCharge.id));
export const doneRows = (visitId: string) =>
  db()
    .select()
    .from(dentalDone)
    .where(eq(dentalDone.visitId, visitId))
    .orderBy(asc(dentalDone.createdAt), asc(dentalDone.part), asc(dentalDone.id));
export const heldRows = (recordId: string) =>
  db()
    .select()
    .from(dentalDoneRecord)
    .where(and(eq(dentalDoneRecord.recordId, recordId), dentalDoneRecord.held));
/** `[cause, units, how it ended]` of the reviews of a visit's work and its charges. */
export async function reviewsOf(visitId: string) {
  const works = (await doneRows(visitId)).map((d) => d.id);
  const rows = await db()
    .select({ review: dentalReview, chargeOf: dentalCharge.doneId })
    .from(dentalReview)
    .leftJoin(dentalCharge, eq(dentalCharge.id, dentalReview.chargeId))
    .orderBy(asc(dentalReview.openedAt), asc(dentalReview.id));
  return rows
    .filter((r) => works.includes(r.review.doneId ?? r.chargeOf ?? ''))
    .map(({ review }) => [review.cause, review.units, review.endedHow] as const);
}

export interface Part {
  currency: string;
  downPayment: string;
  installments: { dueDate: string; amount: string }[];
}
/** A down payment and two installments, a month apart, that make `total`. */
export function scheduleOf(currency: string, total: string, down = '0'): Part {
  const left = BigInt(total) - BigInt(down);
  const second = left / 2n;
  return {
    ...{ currency, downPayment: down },
    installments: [
      { dueDate: addDays(DAY, 30), amount: (left - second).toString() },
      { dueDate: addDays(DAY, 60), amount: second.toString() },
    ],
  };
}
/** «اتفاق تقسيط» on these treatments of a plan as it was read. */
export const agreeRaw = (
  w: ChargeWorld,
  plan: Pick<DentalPlan, 'id' | 'version'>,
  itemIds: readonly string[],
  perCurrency: readonly Part[],
  body: Body = {},
  cookie = w.desk.cookie,
) =>
  post(
    w.world.app,
    `/billing/plans/${plan.id}/agreement`,
    { commandId: randomUUID(), expectVersion: plan.version, itemIds, perCurrency, ...body },
    cookie,
  );
export async function agreed(...asked: Parameters<typeof agreeRaw>): Promise<Invoice[]> {
  return PlanAgreed.parse(okBody(await agreeRaw(...asked))).invoices;
}
/** One treatment of `total` accepted and agreed on, none of it paid. */
export async function agreedOne(
  w: ChargeWorld,
  asked: Planned,
  { currency, total, down = '0' }: { currency: string; total: string; down?: string },
) {
  const { plan, patientId, records } = await planOfWork(w, [asked]);
  const itemId = itemOf(plan);
  const [inv] = await agreed(w, plan, [itemId], [scheduleOf(currency, total, down)]);
  if (!inv) throw new Error('no invoice');
  const now = async () => item(await planNow(w, w.dentist.cookie, patientId, plan.id));
  return { plan, patientId, record: records[0] ?? '', itemId, inv, now };
}
/** Paid in cash in the invoice’s own currency; its receipt’s id. */
export async function payIn(
  w: ChargeWorld,
  invoiceId: string,
  currency: string,
  amount: string,
  cookie = w.desk.cookie,
) {
  const tenders = [{ currency, amount }];
  const { receipt } = paid(await payOf(w.money, { invoiceIds: [invoiceId], tenders }, cookie));
  return receipt.id;
}
export const accountRaw = (w: ChargeWorld, planId: string, cookie = w.desk.cookie) =>
  get(w.world.app, `/billing/plans/${planId}/account`, cookie);
export const accountNow = async (...asked: Parameters<typeof accountRaw>) =>
  PlanAccount.parse(okBody(await accountRaw(...asked)));
/** `[cause, units, how it ended]` of the reviews of what charges a treatment. */
export async function itemReviews(itemId: string) {
  const rows = await db()
    .select({ review: dentalReview })
    .from(dentalReview)
    .innerJoin(dentalCharge, eq(dentalCharge.id, dentalReview.chargeId))
    .where(eq(dentalCharge.planItemId, itemId))
    .orderBy(asc(dentalReview.openedAt), asc(dentalReview.id));
  return rows.map(({ review: r }) => [r.cause, r.units, r.endedHow] as const);
}

// ---- «إيقاف وتخفيض الفاتورة» ----

export const previewStopRaw = (
  w: ChargeWorld,
  planId: string,
  itemIds: readonly string[] = [],
  cookie = w.accountant.cookie,
) => post(w.world.app, `/billing/plans/${planId}/stop/preview`, { itemIds }, cookie);
export const previewStop = async (...asked: Parameters<typeof previewStopRaw>) =>
  StopPreview.parse(okBody(await previewStopRaw(...asked)));
/** As it was previewed. */
export const stopChargedRaw = (
  w: ChargeWorld,
  planId: string,
  { versions }: Pick<StopPreview, 'versions'>,
  body: Body = {},
  cookie = w.accountant.cookie,
) =>
  post(
    w.world.app,
    `/billing/plans/${planId}/stop`,
    {
      ...{ commandId: randomUUID(), versions, itemIds: [], reason: 'غيّر رأيه' },
      ...{ excessAs: null, ...body },
    },
    cookie,
  );
export async function stopCharged(...asked: Parameters<typeof stopChargedRaw>) {
  return PlanStoppedCharged.parse(okBody(await stopChargedRaw(...asked)));
}

// ---- «حسابات تحتاج مراجعة» ----

export const reviewsRaw = (w: ChargeWorld, query = '', cookie = w.accountant.cookie) =>
  get(w.world.app, `/billing/reviews${query}`, cookie);
export const reviewsNow = async (...asked: Parameters<typeof reviewsRaw>) =>
  Reviews.parse(okBody(await reviewsRaw(...asked)));
/** What waits of a patient, as `cookie` reads it. */
export const reviewsFor = async (w: ChargeWorld, patientId: string, cookie?: string) =>
  (await reviewsNow(w, '', cookie)).rows.filter((r) => r.patient.id === patientId);
export const pricesRaw = (w: ChargeWorld, id: string, cookie = w.accountant.cookie) =>
  get(w.world.app, `/billing/reviews/${id}/prices`, cookie);
export const pricesNow = async (...asked: Parameters<typeof pricesRaw>) =>
  ReviewPrices.parse(okBody(await pricesRaw(...asked))).items;
export const endRaw = (w: ChargeWorld, id: string, body: Body, cookie = w.accountant.cookie) =>
  post(w.world.app, `/billing/reviews/${id}/end`, { commandId: randomUUID(), ...body }, cookie);
export const ended = async (...asked: Parameters<typeof endRaw>) =>
  ReviewDone.parse(okBody(await endRaw(...asked)));
