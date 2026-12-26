// Helpers for the A-07-04 tests: the diagnosis routes checked against their contracts, the
// platform's lists enabled as the superuser (their routes need the database's own time) and the
// rows read as the superuser.
import { randomUUID } from 'node:crypto';
import {
  type ClinicalListKey,
  Diagnosis,
  DiagnosisSearchResult,
  DiagnosisStart,
  FavouriteDiagnosis,
  Problem,
  REVIEWER_ROLE_LISTS,
} from '@shifa/contracts';
import {
  type ClinicalListActionName,
  chartProblem,
  clinicalListChange,
  clinicalListReview,
  visitDiagnosis,
  visitDiagnosisRevision,
} from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { asc, eq, max } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { del } from '../entitlements/support.ts';
import { type DayWorld, get, post } from '../queue/support.ts';
import { patch, put } from '../scheduling/support.ts';

const db = () => superuserDb(workerDatabaseName());
type Body = Record<string, unknown>;

export const REVIEWER = { reviewerName: 'د. مراجع تجريبي', reviewedOn: '2026-12-01' } as const;
const RECORDER = '00000000-0000-4000-8000-00000000ad01';

async function change(listKey: ClinicalListKey, action: ClinicalListActionName, version: string) {
  const [last] = await db()
    .select({ seq: max(clinicalListChange.seq) })
    .from(clinicalListChange)
    .where(eq(clinicalListChange.listKey, listKey));
  await db()
    .insert(clinicalListChange)
    .values({
      listKey,
      action,
      version,
      seq: (last?.seq ?? 0) + 1,
      reason: 'قرار تجريبي في الاختبار',
      changedBy: RECORDER,
      changedByName: 'مشرف تجريبي',
      at: new Date(),
    });
}

/** `version` reviewed and enabled for every clinic. */
export async function enableList(key: ClinicalListKey, version: string): Promise<void> {
  await db()
    .insert(clinicalListReview)
    .values({
      ...REVIEWER,
      reviewerRole: REVIEWER_ROLE_LISTS.includes(key) ? 'pharmacist' : null,
      listKey: key,
      version,
      recordedBy: RECORDER,
      recordedByName: 'مشرف تجريبي',
      recordedAt: new Date(),
    })
    .onConflictDoNothing();
  await change(key, 'enable', version);
}

export const hideList = (key: ClinicalListKey, version: string) => change(key, 'hide', version);

export const startOf = (w: DayWorld, cookie: string, patientId: string) =>
  get(w.world.app, `/clinical/diagnoses/start?patientId=${patientId}`, cookie);

export const searchOf = (w: DayWorld, cookie: string, body: Body) =>
  post(w.world.app, '/clinical/diagnoses/search', body, cookie);

export const addOf = (w: DayWorld, cookie: string, visitId: string, body: Body) =>
  post(
    w.world.app,
    `/clinical/visits/${visitId}/diagnoses`,
    {
      commandId: randomUUID(),
      deviceTime: w.clock.now().toISOString(),
      certainty: 'confirmed',
      ...body,
    },
    cookie,
  );

export const listed = (code: string, extra: Body = {}, listVersion = '2026.1') => ({
  kind: 'list',
  code,
  listVersion,
  ...extra,
});
export const typed = (text: string, extra: Body = {}) => ({ kind: 'free_text', text, ...extra });

export const changeOf = (w: DayWorld, cookie: string, visitId: string, id: string, body: Body) =>
  patch(w.world.app, `/clinical/visits/${visitId}/diagnoses/${id}`, body, cookie);

/** A free-text diagnosis of the visit that «انتهى في هذه الزيارة». */
export async function endedIn(w: DayWorld, cookie: string, visitId: string, text: string) {
  const { id, version } = diagnosed(await addOf(w, cookie, visitId, typed(text)));
  const body = { expectVersion: version, status: 'resolved' };
  return diagnosed(await changeOf(w, cookie, visitId, id, body));
}

export const removeOf = (
  w: DayWorld,
  cookie: string,
  visitId: string,
  { id, version }: { id: string; version: number },
) =>
  del(
    w.world.app,
    `/clinical/visits/${visitId}/diagnoses/${id}?expectVersion=${String(version)}`,
    cookie,
  );

export const starOf = (w: DayWorld, cookie: string, code: string) =>
  put(w.world.app, `/me/diagnosis-favourites/${code}`, undefined, cookie);
export const starTextOf = (w: DayWorld, cookie: string, text: string) =>
  post(w.world.app, '/me/diagnosis-favourites', { text }, cookie);
export const unstarOf = (w: DayWorld, cookie: string, key: string) =>
  del(w.world.app, `/me/diagnosis-favourites/${key}`, cookie);

export const resolveOf = (w: DayWorld, cookie: string, id: string, body: Body) =>
  post(w.world.app, `/clinical/problems/${id}/resolve`, body, cookie);

function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}
export const started = (res: LightMyRequestResponse) => DiagnosisStart.parse(ok(res));
export const searched = (res: LightMyRequestResponse) => DiagnosisSearchResult.parse(ok(res));
export const diagnosed = (res: LightMyRequestResponse) => Diagnosis.parse(ok(res));
export const starred = (res: LightMyRequestResponse) => FavouriteDiagnosis.parse(ok(res));
export const resolved = (res: LightMyRequestResponse) => Problem.parse(ok(res));

export const diagnosisRows = (visitId: string) =>
  db().select().from(visitDiagnosis).where(eq(visitDiagnosis.visitId, visitId));

export const diagnosisRevisions = (visitId: string) =>
  db()
    .select()
    .from(visitDiagnosisRevision)
    .where(eq(visitDiagnosisRevision.visitId, visitId))
    .orderBy(asc(visitDiagnosisRevision.replacedAt), asc(visitDiagnosisRevision.id));

/** A problem on the chart as a signing will write it (A-07-07). */
export async function problemOn(
  values: Pick<typeof chartProblem.$inferInsert, 'tenantId' | 'patientId' | 'fromVisitId'> &
    Partial<typeof chartProblem.$inferInsert>,
): Promise<string> {
  const [row] = await db()
    .insert(chartProblem)
    .values({
      kind: 'list',
      code: 'E11.9',
      listVersion: '2026.1',
      certainty: 'confirmed',
      since: '2026-12-01',
      createdBy: RECORDER,
      ...values,
    })
    .returning({ id: chartProblem.id });
  if (!row) throw new Error('problem not written');
  return row.id;
}
