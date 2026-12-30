// Helpers of the charging tests (slice B-02-07): the clinic of the plans' tests with rates, an open
// drawer and an accountant, work done on the chart with what it was charged as, and the invoices and
// the rows behind it.
import { randomUUID } from 'node:crypto';
import type { AppliedToothCharge, DentalPlan, Invoice, ToothRefusalCode } from '@shifa/contracts';
import { dentalCharge, dentalDone, dentalDoneRecord, dentalReview, invoice } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, ne } from 'drizzle-orm';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { parsed, readOf } from '../billing/invoices-support.ts';
import { type PaymentWorld, paymentWorld } from '../billing/payments-support.ts';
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
import { DAY, type Member } from '../queue/support.ts';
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
export async function chargeWorld(seed: number): Promise<ChargeWorld> {
  const money = await paymentWorld(seed);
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
  /** The charges of one command that is applied. */
  const charged = async (command: Body): Promise<AppliedToothCharge[]> => {
    const { applied, refused } = await send(command);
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
