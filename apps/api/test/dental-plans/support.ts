// Helpers of the dental plans' tests (slice B-02-02): a clinic that holds the pack, with priced
// treatments and two dentists, plans written through the API with answers checked against their
// contracts, and the rows behind them read as the superuser.
import { randomUUID } from 'node:crypto';
import {
  BillingSettings,
  type DentalPlan,
  DentalPlan as DentalPlanBody,
  type DeskPlan,
  PatientPlans,
  PlanAnswered,
  ServiceDetail,
  ServiceRows,
} from '@shifa/contracts';
import { dentalAnswer, dentalPlan, patient } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { chartId } from '../appointments/support.ts';
import { okBody } from '../clinical/drugs-support.ts';
import { signedMouth } from '../clinical/teeth-papers-support.ts';
import { add, dentalPack, dentist, type Sent } from '../clinical/teeth-support.ts';
import { put } from '../entitlements/support.ts';
import { type DayWorld, dayWorld, get, type Member, post } from '../queue/support.ts';

const db = () => superuserDb(workerDatabaseName());
export type Body = Record<string, unknown>;

/** What the clinic of the tests charges, in the smallest unit; the crown is in dollars. */
const LIST = [
  ['filling_two', '100000', 'SYP'],
  ['root_molar', '300000', 'SYP'],
  ['crown_zirconia', '15000', 'USD'],
  ['crown_metal', '6000', 'USD'],
  ['extraction', '80000', 'SYP'],
  ['scaling', '50000', 'SYP'],
] as const;
export type Listed = (typeof LIST)[number][0];

export interface PlanWorld extends DayWorld {
  dentist: Member;
  other: Member;
  accountant: Member;
  /** The clinic's treatments, by the key each was picked by. */
  service: Record<Listed, string>;
}
export type Options = Parameters<typeof dayWorld>[1];

export const pickRaw = (w: DayWorld, picks: readonly Body[], commandId: string = randomUUID()) =>
  post(w.world.app, '/billing/services/dental', { commandId, picks }, w.owner);
export function rowsOf(res: LightMyRequestResponse) {
  if (res.statusCode >= 300) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return ServiceRows.parse(res.json()).items;
}

export const planWorld = async (seed: number, options: Options = {}): Promise<PlanWorld> =>
  withPlans(await dayWorld(seed, options));
/** The pack, the priced list, two dentists and an accountant in a clinic that is there. */
export async function withPlans<W extends DayWorld>(w: W): Promise<Omit<W, 'dentist'> & PlanWorld> {
  const [mine, other, accountant] = [
    await dentist(w),
    await dentist(w),
    await w.member('accountant'),
  ];
  await dentalPack(w, true);
  const picks = LIST.map(([readyKey, price, currency]) => ({ readyKey, price, currency }));
  const rows = rowsOf(await pickRaw(w, picks));
  const service = Object.fromEntries(
    rows.map((r) => [r.dental?.readyKey ?? '', r.id]),
  ) as PlanWorld['service'];
  return { ...w, dentist: mine, other, accountant, service };
}

export const setPrice = async (w: PlanWorld, key: Listed, price: string, currency = 'SYP') => {
  const id = w.service[key];
  const { version: expectVersion } = ServiceDetail.parse(
    okBody(await get(w.world.app, `/billing/services/${id}`, w.owner)),
  );
  const rows = [{ id, expectVersion, price, currency }];
  return put(w.world.app, '/billing/services/prices', { commandId: randomUUID(), rows }, w.owner);
};
/** The billing settings with `body` of them changed. */
export async function setBilling(w: DayWorld, body: Body) {
  const path = '/billing/settings';
  const { version } = BillingSettings.parse(okBody(await get(w.world.app, path, w.owner)));
  return put(w.world.app, path, { expectVersion: version, ...body }, w.owner);
}

/** A planned record: a treatment the dentist means to do. */
export const planned = (item: string, tooth: number, version = 0, said: Body = {}) =>
  add(item, tooth, version, {
    status: 'planned',
    ...(item === 'extracted' ? { reasonText: 'لا يُرمَّم' } : {}),
    ...said,
  });

/** A signed mouth with these planned records, on a new chart or on `patientId`. */
export async function mouthWith(
  w: PlanWorld,
  records: readonly { sent: Sent }[],
  patientId?: string,
): Promise<string> {
  const commands = records.map((r) => r.sent);
  return (await signedMouth(w, w.dentist, commands, patientId)).patientId;
}
export const newChart = (w: PlanWorld) => chartId(w.world, w.clinic);

export const plansRaw = (w: DayWorld, cookie: string, patientId: string, query = '') =>
  get(w.world.app, `/clinical/patients/${patientId}/plans${query}`, cookie);
export const plansOf = async (w: DayWorld, cookie: string, patientId: string, query = '') =>
  PatientPlans.parse(okBody(await plansRaw(w, cookie, patientId, query)));
/** The one plan as the member reads it now. */
export async function planNow(w: DayWorld, cookie: string, patientId: string, id: string) {
  const plan = (await plansOf(w, cookie, patientId)).plans.find((p) => p.id === id);
  if (!plan) throw new Error('no such plan');
  return plan;
}

export const makeRaw = (
  w: PlanWorld,
  cookie: string,
  patientId: string,
  records: readonly (readonly [string, Listed])[],
  extra: Body = {},
) =>
  post(
    w.world.app,
    `/clinical/patients/${patientId}/plans`,
    {
      commandId: randomUUID(),
      name: 'خطة العلاج',
      branchId: w.clinic.branchId,
      records: records.map(([id, key]) => ({ recordIds: [id], serviceId: w.service[key] })),
      ...extra,
    },
    cookie,
  );
export async function made(...asked: Parameters<typeof makeRaw>): Promise<DentalPlan> {
  const res = await makeRaw(...asked);
  if (res.statusCode !== 201) throw new Error(`plan: ${String(res.statusCode)} ${res.body}`);
  return DentalPlanBody.parse(res.json());
}
export const planOf = (res: LightMyRequestResponse) => DentalPlanBody.parse(okBody(res));

const holds = (i: DentalPlan['items'][number]) => ({
  ...{ id: i.id, serviceId: i.serviceId, recordIds: i.recordIds, phase: i.phase },
  ...{ choice: i.choice, discount: i.discount ? discountOf(i.discount) : null },
});
const discountOf = ({ kind, value }: { kind: string; value: string }) => ({ kind, value });
/** The plan as the screen would save it unchanged, with `body` changed. */
export function saving(plan: DentalPlan, body: Body = {}) {
  const from = plan.draftOf ?? plan.renewal ?? plan;
  return {
    ...{ commandId: randomUUID(), expectVersion: plan.version, name: plan.name },
    phases: from.phases.map((p, i) => ({ was: plan.offer ? i : null, ...p })),
    items: from.items.filter((i) => ['draft', 'offered', 'declined'].includes(i.state)).map(holds),
    totalDiscounts: [],
    discountReasonCode: null,
    ...body,
  };
}
export const savingItems = (plan: DentalPlan) => saving(plan).items;
export const saveRaw = (w: DayWorld, cookie: string, plan: DentalPlan, body: Body = {}) =>
  put(w.world.app, `/clinical/plans/${plan.id}`, saving(plan, body), cookie);
export const saved = async (...asked: Parameters<typeof saveRaw>) =>
  planOf(await saveRaw(...asked));

/** What an offer of the plan would ask, at the prices the member reads. */
export const seenOf = (plan: DentalPlan) => {
  const from = plan.offer ? (plan.draftOf ?? plan.renewal) : plan;
  return (from?.items ?? []).filter((i) => i.state === 'draft').map(({ id, net }) => ({ id, net }));
};
const doneTo =
  (what: string) =>
  (w: DayWorld, cookie: string, plan: DentalPlan, body: Body = {}) =>
    post(
      w.world.app,
      `/clinical/plans/${plan.id}/${what}`,
      { commandId: randomUUID(), expectVersion: plan.version, ...body },
      cookie,
    );
export const discardRaw = doneTo('draft/discard');
export const takeOverRaw = doneTo('take-over');
export const stopRaw = doneTo('stop');
export const offerRaw = (
  w: DayWorld,
  cookie: string,
  plan: DentalPlan,
  validUntil: string,
  body: Body = {},
) => doneTo('offer')(w, cookie, plan, { validUntil, seen: seenOf(plan), ...body });
export const offered = async (...asked: Parameters<typeof offerRaw>) =>
  planOf(await offerRaw(...asked));

export type Said = 'yes' | 'no' | 'open';
export const SIGNED = {
  how: 'signed',
  signature: { strokes: [{ points: [40, 90, 160, 40, 280, 120, 420, 60] }] },
};
/** With the clock as it stands: a member has thirty answers a minute. */
export const answerNow = (
  w: DayWorld,
  cookie: string,
  plan: DentalPlan,
  answers: readonly (readonly [string, Said])[],
  body: Body = {},
) =>
  post(
    w.world.app,
    `/billing/plans/${plan.id}/answers`,
    {
      commandId: randomUUID(),
      offerNumber: plan.offer?.number,
      answersVersion: plan.answersVersion,
      items: answers.map(([id, answer]) => ({ id, answer })),
      ...{ how: 'spoken', signature: null, guardian: null },
      ...body,
    },
    cookie,
  );
export const answerRaw = (...asked: Parameters<typeof answerNow>) => {
  asked[0].clock.advanceBy(3_000);
  return answerNow(...asked);
};
export const answered = (res: LightMyRequestResponse) => PlanAnswered.parse(okBody(res));
/** Answered by the dentist of the plan, who reads it whole. */
export async function said(...asked: Parameters<typeof answerRaw>): Promise<DentalPlan> {
  const { plan } = answered(await answerRaw(...asked));
  if (!plan) throw new Error('not the whole plan');
  return plan;
}
export async function saidAtDesk(...asked: Parameters<typeof answerRaw>): Promise<DeskPlan> {
  const { desk } = answered(await answerRaw(...asked));
  if (!desk) throw new Error('not what reception reads');
  return desk;
}

/** `[status, code, reason]` of a refusal. */
export function refusal(res: LightMyRequestResponse) {
  const { error } = res.json<{ error?: { code: string; details?: { reason?: string }[] } }>();
  const reason = error?.details?.[0]?.reason;
  return [res.statusCode, error?.code, ...(reason === undefined ? [] : [reason])];
}
export const figures = (res: LightMyRequestResponse) => res.json<{ error: Body }>().error;

export const item = (plan: DentalPlan, i = 0) => {
  const one = plan.items[i];
  if (!one) throw new Error('no such treatment');
  return one;
};
export const states = (plan: DentalPlan) => plan.items.map((i) => i.state);
export const planRow = async (id: string) => {
  const [row] = await db().select().from(dentalPlan).where(eq(dentalPlan.id, id));
  if (!row) throw new Error('no such plan');
  return row;
};
export const answerRows = (planId: string) =>
  db().select().from(dentalAnswer).where(eq(dentalAnswer.planId, planId));
/** Rewrites the chart's birth date. */
export const bornOn = (patientId: string, birthDate: string, birthDateEstimated = false) =>
  db().update(patient).set({ birthDate, birthDateEstimated }).where(eq(patient.id, patientId));
