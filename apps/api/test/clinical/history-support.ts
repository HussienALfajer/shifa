// Helpers for the A-07-05 tests: the history and chart routes checked against their contracts, a
// self-reported item written as the superuser (the patient's own form is A-11's) and the rows read
// as the superuser.
import {
  AllergenList,
  ChartSummary,
  ChartTimeline,
  HistoryItem,
  HistoryReviewResult,
  HistoryRevisions,
  NoKnownAllergyResult,
  PatientAlerts,
  PatientHistory,
  VisitBrief,
} from '@shifa/contracts';
import { historyItem, historyItemRevision } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { asc, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { clinicDay } from '../../src/modules/clinical/history-store.ts';
import { type DayWorld, get, post } from '../queue/support.ts';
import { patch, put } from '../scheduling/support.ts';

const db = () => superuserDb(workerDatabaseName());
type Body = Record<string, unknown>;

/** The clinic's date now, by the tests' clock. */
export const todayOf = (w: DayWorld): string => clinicDay(w.clock.now());

const chart = (id: string, part: string) => `/clinical/patients/${id}/${part}`;
export const historyOf = (w: DayWorld, cookie: string, id: string) =>
  get(w.world.app, chart(id, 'history'), cookie);
export const addItemOf = (w: DayWorld, cookie: string, id: string, body: Body) =>
  post(w.world.app, chart(id, 'history'), body, cookie);
export const stateNoneOf = (w: DayWorld, cookie: string, id: string) =>
  put(w.world.app, chart(id, 'history/no-known-allergy'), undefined, cookie);
export const reviewOf = (w: DayWorld, cookie: string, id: string) =>
  post(w.world.app, chart(id, 'history/reviewed'), undefined, cookie);
export const changeItemOf = (w: DayWorld, cookie: string, id: string, body: Body) =>
  patch(w.world.app, `/clinical/history/${id}`, body, cookie);
export const revisionsOfItem = (w: DayWorld, cookie: string, id: string) =>
  get(w.world.app, `/clinical/history/${id}/revisions`, cookie);
export const endItemOf = (w: DayWorld, cookie: string, id: string, body: Body) =>
  post(w.world.app, `/clinical/history/${id}/end`, body, cookie);
export const confirmOf = (w: DayWorld, cookie: string, id: string, expectVersion = 1) =>
  post(w.world.app, `/clinical/history/${id}/confirm`, { expectVersion }, cookie);
export const agentsOf = (w: DayWorld, cookie: string) =>
  get(w.world.app, '/clinical/lists/allergens', cookie);
export const alertsOf = (w: DayWorld, cookie: string, id: string) =>
  get(w.world.app, chart(id, 'alerts'), cookie);
export const summaryOf = (w: DayWorld, cookie: string, id: string) =>
  get(w.world.app, chart(id, 'summary'), cookie);
export const timelineOf = (w: DayWorld, cookie: string, id: string, query = '') =>
  get(w.world.app, chart(id, `timeline${query}`), cookie);
export const briefOf = (w: DayWorld, cookie: string, visitId: string) =>
  get(w.world.app, `/clinical/visits/${visitId}/brief`, cookie);

function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}
export const history = (res: LightMyRequestResponse) => PatientHistory.parse(ok(res));
export const item = (res: LightMyRequestResponse) => HistoryItem.parse(ok(res));
export const stated = (res: LightMyRequestResponse) => NoKnownAllergyResult.parse(ok(res));
export const reviewed = (res: LightMyRequestResponse) => HistoryReviewResult.parse(ok(res));
export const revisions = (res: LightMyRequestResponse) => HistoryRevisions.parse(ok(res)).revisions;
export const agents = (res: LightMyRequestResponse) => AllergenList.parse(ok(res));
export const alerts = (res: LightMyRequestResponse) => PatientAlerts.parse(ok(res));
export const summary = (res: LightMyRequestResponse) => ChartSummary.parse(ok(res));
export const timeline = (res: LightMyRequestResponse) => ChartTimeline.parse(ok(res));
export const brief = (res: LightMyRequestResponse) => VisitBrief.parse(ok(res));

const PATIENT = '00000000-0000-4000-8000-00000000ff01';

/** An item as the patient's own form will write it (A-11), or any other the routes do not write. */
export async function itemOn(
  values: Pick<typeof historyItem.$inferInsert, 'tenantId' | 'patientId' | 'type' | 'fields'> &
    Partial<typeof historyItem.$inferInsert>,
): Promise<string> {
  const at = new Date('2026-12-01T09:00:00.000Z');
  const [row] = await db()
    .insert(historyItem)
    .values({
      source: 'self_reported',
      recordedBy: PATIENT,
      recordedAt: at,
      savedBy: PATIENT,
      savedAt: at,
      ...values,
    })
    .returning({ id: historyItem.id });
  if (!row) throw new Error('history item not written');
  return row.id;
}

export const itemRows = (patientId: string) =>
  db()
    .select()
    .from(historyItem)
    .where(eq(historyItem.patientId, patientId))
    .orderBy(asc(historyItem.recordedAt), asc(historyItem.id));

export const revisionRows = (itemId: string) =>
  db().select().from(historyItemRevision).where(eq(historyItemRevision.itemId, itemId));
