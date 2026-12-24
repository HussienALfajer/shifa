// Helpers of the A-08-05 bundle tests: the bundle routes checked against their contracts, and a
// bundle with something in every part.
import { randomUUID } from 'node:crypto';
import { BundlePreview, PlanBundle, PlanBundles, VisitPlan } from '@shifa/contracts';
import { planBundleApplication } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { del } from '../entitlements/support.ts';
import { type DayWorld, get, post } from '../queue/support.ts';
import { put } from '../scheduling/support.ts';
import { okBody } from './drugs-support.ts';
import { type Body, unnamed } from './prescriptions-support.ts';

export const J02 = 'J02.9';

/** A diagnosis as a bundle takes it. */
export const coded = (code: string, extra: Body = {}): Body => ({
  kind: 'list',
  code,
  listVersion: '2026.1',
  text: null,
  laterality: null,
  certainty: 'confirmed',
  ...extra,
});
export const written = (text: string): Body => ({
  ...coded(''),
  kind: 'free_text',
  code: null,
  listVersion: null,
  text,
});

const NONE = { diagnoses: [], lines: [], advice: null, followUp: null };
/** Parts, their lines without ids. */
export const partsWith = ({ lines = [], ...parts }: Body & { lines?: readonly Body[] }): Body => ({
  ...NONE,
  ...parts,
  lines: unnamed(lines),
});

const BUNDLES = '/clinical/bundles';
export const addBundle = (w: DayWorld, cookie: string, name: string, body: Body = {}) =>
  post(w.world.app, BUNDLES, { commandId: randomUUID(), name, shared: false, ...body }, cookie);
export const bundle = (res: LightMyRequestResponse) => PlanBundle.parse(okBody(res));
export const bundlesOf = async (w: DayWorld, cookie: string, scope: 'mine' | 'shared' = 'mine') =>
  PlanBundles.parse(okBody(await get(w.world.app, `${BUNDLES}?scope=${scope}`, cookie)));
export const namesOf = async (w: DayWorld, cookie: string, scope: 'mine' | 'shared' = 'mine') =>
  (await bundlesOf(w, cookie, scope)).items.map((b) => b.name);
export const changeBundle = (w: DayWorld, cookie: string, id: string, body: Body) =>
  put(w.world.app, `${BUNDLES}/${id}`, body, cookie);
export const removeBundle = (w: DayWorld, cookie: string, id: string, expectVersion: number) =>
  del(w.world.app, `${BUNDLES}/${id}?expectVersion=${String(expectVersion)}`, cookie);
export const copyBundle = (
  w: DayWorld,
  cookie: string,
  id: string,
  commandId: string = randomUUID(),
) => post(w.world.app, `${BUNDLES}/${id}/copy`, { commandId }, cookie);

export const previewBundle = (w: DayWorld, cookie: string, visitId: string, bundleId: string) =>
  post(w.world.app, `/clinical/visits/${visitId}/bundle-preview`, { bundleId }, cookie);
export const previewOf = async (w: DayWorld, cookie: string, visitId: string, bundleId: string) =>
  BundlePreview.parse(okBody(await previewBundle(w, cookie, visitId, bundleId)));

export const applyBundle = (w: DayWorld, cookie: string, visitId: string, body: Body) =>
  post(
    w.world.app,
    `/clinical/visits/${visitId}/bundles`,
    { commandId: randomUUID(), ...body },
    cookie,
  );
export const undoBundle = (w: DayWorld, cookie: string, visitId: string, applicationId: string) =>
  del(w.world.app, `/clinical/visits/${visitId}/bundles/${applicationId}`, cookie);
export const planned = (res: LightMyRequestResponse) => VisitPlan.parse(okBody(res));

/** What the preview of a bundle sends back, every part of it ticked. */
export const allOf = (preview: BundlePreview): Body & { parts: string[] } => ({
  bundleId: preview.bundleId,
  bundleVersion: preview.bundleVersion,
  expectVersion: preview.visitVersion,
  parts: [
    ...preview.diagnoses.map((d) => d.id),
    ...preview.lines.map((l) => l.id),
    ...(preview.advice ? ['advice'] : []),
    ...(preview.followUp ? ['follow_up'] : []),
  ],
});

/** The whole of a bundle applied to a visit. */
export async function applied(w: DayWorld, cookie: string, visitId: string, bundleId: string) {
  const body = allOf(await previewOf(w, cookie, visitId, bundleId));
  return planned(await applyBundle(w, cookie, visitId, body));
}

export const applicationRows = (visitId: string) =>
  superuserDb(workerDatabaseName())
    .select()
    .from(planBundleApplication)
    .where(eq(planBundleApplication.visitId, visitId));
