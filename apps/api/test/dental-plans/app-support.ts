// Helpers of the B-02-04 tests: the clinic of the dental plans with its patients' apps; a plan sent to
// a patient whose file is open; the paper as the app reads it and what it answers; the desk's lists.
import { randomUUID } from 'node:crypto';
import {
  AppAnswers,
  type DentalPlan,
  DeskPlans,
  PaperAnswered,
  PaperDetail,
  PaperList,
  PlanCopy,
  PlanRelease,
} from '@shifa/contracts';
import { patientRelease, patientReleaseVersion, patientSession } from '@shifa/db';
import { asc, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { addDays } from '../../src/modules/scheduling/index.ts';
import { okBody } from '../clinical/drugs-support.ts';
import { APP_SINCE } from '../clinical/releases-support.ts';
import { put } from '../entitlements/support.ts';
import { onlineWorld } from '../online-booking/support.ts';
import { type App, type AppWorld, db, withApps, withOwnChart } from '../patient-app/support.ts';
import { DAY, type DayWorld, get, post } from '../queue/support.ts';
import {
  type Body,
  type Listed,
  made,
  mouthWith,
  offered,
  type PlanWorld,
  planNow,
  planned,
  saved,
  saving,
  withPlans,
} from './support.ts';

export const WEEK = addDays(DAY, 7);
/** The first version of the app that knows a plan, and the last that does not. */
export const [KNOWS, OLD] = ['0.3.0', '0.2.9'];

export type PlanApps = Omit<AppWorld, 'dentist'> & PlanWorld;
type Options = Parameters<typeof onlineWorld>[2];
export const planApps = async (seed: number, options: Options = {}): Promise<PlanApps> =>
  withPlans(withApps(await onlineWorld(seed, {}, { patientAppSince: APP_SINCE, ...options })));

type Three = readonly [string, number, Listed];
export const [ROOT, PULL, CROWN]: readonly [Three, Three, Three] = [
  ['root_canal', 36, 'root_molar'],
  ['extracted', 48, 'extraction'],
  ['crown', 26, 'crown_zirconia'],
];
/** Offered until in a week, its treatments in the order asked. */
export async function offeredPlan(
  w: PlanWorld,
  treatments: readonly Three[],
  patientId?: string,
): Promise<{ patientId: string; plan: DentalPlan }> {
  const records = treatments.map(([what, tooth]) => planned(what, tooth));
  const chart = await mouthWith(w, records, patientId);
  const me = w.dentist.cookie;
  const pairs = treatments.map(([, , key], i) => [records[i]?.recordId ?? '', key] as const);
  return { patientId: chart, plan: await offered(w, me, await made(w, me, chart, pairs), WEEK) };
}
/** Offered again with what `change` makes of the draft; a treatment refused is asked again. */
export async function offeredAgain(
  w: PlanWorld,
  { id }: DentalPlan,
  patientId: string,
  change: (body: ReturnType<typeof saving>) => Body = () => ({}),
  until = WEEK,
): Promise<DentalPlan> {
  const me = w.dentist.cookie;
  const now = await planNow(w, me, patientId, id);
  return offered(w, me, await saved(w, me, now, change(saving(now))), until);
}

export const previewRaw = (w: DayWorld, cookie: string, planId: string) =>
  get(w.world.app, `/clinical/plans/${planId}/release/preview`, cookie);
export const previewOf = async (...asked: Parameters<typeof previewRaw>) =>
  PlanCopy.parse(okBody(await previewRaw(...asked)));
export const sendRaw = (w: DayWorld, cookie: string, plan: DentalPlan, body: Body = {}) =>
  put(
    w.world.app,
    `/clinical/plans/${plan.id}/release`,
    {
      commandId: randomUUID(),
      expectVersion: plan.app.version,
      offerNumber: plan.offer?.number,
      ...body,
    },
    cookie,
  );
export const releaseOf = (res: LightMyRequestResponse) => PlanRelease.parse(okBody(res));
export const withdrawRaw = (w: DayWorld, cookie: string, planId: string, body: Body = {}) =>
  post(
    w.world.app,
    `/clinical/plans/${planId}/release/withdraw`,
    { commandId: randomUUID(), expectVersion: 1, ...body },
    cookie,
  );

export const papersOf = async (app: App) =>
  PaperList.parse(await app.call('GET', '/patient/papers')).items;
export const paperRaw = (app: App, id: string) => app.raw('GET', `/patient/papers/${id}`);
export async function readPlan(app: App, id: string): Promise<PlanCopy> {
  const { plan } = PaperDetail.parse(okBody(await paperRaw(app, id)));
  if (!plan) throw new Error('not a plan');
  return plan;
}
type Said = 'yes' | 'no' | 'open';
export const sayRaw = (
  app: App,
  id: string,
  { offerNumber, answersVersion }: Pick<PlanCopy, 'offerNumber' | 'answersVersion'>,
  answers: readonly (readonly [string, Said])[],
  body: Body = {},
) =>
  app.raw('POST', `/patient/papers/${id}/answers`, {
    ...{ commandId: randomUUID(), offerNumber, answersVersion, lockProven: null },
    items: answers.map(([item, answer]) => ({ id: item, answer })),
    ...body,
  });
export const sayOf = (res: LightMyRequestResponse) => PaperAnswered.parse(okBody(res));
export const say = async (...asked: Parameters<typeof sayRaw>) => sayOf(await sayRaw(...asked));

/** A patient with their file open on a phone whose app knows a plan, and the plan sent to it. */
export async function sentPlan(
  w: PlanApps,
  treatments: readonly Three[] = [ROOT, PULL],
  of: Parameters<typeof withOwnChart>[1] = {},
) {
  const own = await withOwnChart(w as unknown as AppWorld, of);
  own.app.browser.version = KNOWS;
  return { ...own, ...(await sentTo(w, own.app, own.chart.id, treatments)) };
}
/** A plan of this chart sent, and its paper in `app`. */
export async function sentTo(
  w: PlanApps,
  app: App,
  chartId: string,
  treatments: readonly Three[] = [ROOT, PULL],
) {
  const { plan } = await offeredPlan(w, treatments, chartId);
  releaseOf(await sendRaw(w, w.dentist.cookie, plan));
  const paper = (await papersOf(app)).find((p) => p.kind === 'plan' && p.isNew);
  if (!paper) throw new Error('no paper of the plan');
  const ids = plan.items.map((i) => i.id);
  return { patientId: chartId, plan, paperId: paper.id, ids, paper };
}
export const planAgain = (
  w: PlanWorld,
  { patientId, plan }: { patientId: string; plan: DentalPlan },
) => planNow(w, w.dentist.cookie, patientId, plan.id);

/** The account's phones as only a clinic confirmed them. */
export const confirmedBy = (app: App, clinicId: string | null) =>
  db()
    .update(patientSession)
    .set({ provenIn: clinicId })
    .where(eq(patientSession.accountId, app.accountId));

export const releaseRow = async (planId: string) => {
  const [row] = await db().select().from(patientRelease).where(eq(patientRelease.planId, planId));
  if (!row) throw new Error('never sent');
  return row;
};
export const releaseVersions = async (planId: string) => {
  const { id } = await releaseRow(planId);
  return db()
    .select()
    .from(patientReleaseVersion)
    .where(eq(patientReleaseVersion.releaseId, id))
    .orderBy(asc(patientReleaseVersion.version));
};

export const deskRaw = (w: DayWorld, cookie: string, patientId: string) =>
  get(w.world.app, `/billing/patients/${patientId}/plans`, cookie);
export const deskOf = async (...asked: Parameters<typeof deskRaw>) =>
  DeskPlans.parse(okBody(await deskRaw(...asked))).plans;
export const listRaw = (w: DayWorld, cookie: string, query = '') =>
  get(w.world.app, `/billing/plan-answers${query}`, cookie);
export const listOf = async (...asked: Parameters<typeof listRaw>) =>
  AppAnswers.parse(okBody(await listRaw(...asked)));
/** The row of this plan; the clinic of a test file is shared. */
export const rowOf = async (w: DayWorld, cookie: string, planId: string) =>
  (await listOf(w, cookie)).rows.find((r) => r.planId === planId);
export const handleRaw = (w: DayWorld, cookie: string, id: string, commandId = randomUUID()) =>
  post(w.world.app, `/billing/plan-answers/${id}/handled`, { commandId }, cookie);
