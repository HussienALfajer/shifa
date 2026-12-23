// Helpers of the A-07-07 tests: signing, addenda, «بانتظار التوقيع» and the deletion of empty drafts,
// each answer checked against its contract, and the rows signing writes read as the superuser.
import { randomUUID } from 'node:crypto';
import {
  Addendum,
  DeletedVisits,
  QueueMine,
  UnsignedByDoctor,
  UnsignedVisits,
} from '@shifa/contracts';
import {
  chartProblem,
  realtimeOutbox,
  visit,
  visitAddendum,
  visitCondition,
  visitObservation,
  visitService,
} from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { servicesVersion } from '../../src/modules/clinical/signing-store.ts';
import { type DayWorld, get, post } from '../queue/support.ts';
import { noted, saveOf, section, visited, visitOf } from './support.ts';

const db = () => superuserDb(workerDatabaseName());
type Body = Record<string, unknown>;

function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}

/** Signs at the version and the services read (none unless given). */
export const signOf = (
  w: DayWorld,
  cookie: string,
  id: string,
  expectVersion: number,
  expectServices = servicesVersion([]),
) => post(w.world.app, `/clinical/visits/${id}/sign`, { expectVersion, expectServices }, cookie);

/** Signs the doctor's own draft, with a chief complaint written when it has none. */
export async function signedNow(w: DayWorld, cookie: string, id: string) {
  const before = visited(await visitOf(w, cookie, id));
  const complaint = before.sections.find((s) => s.linkId === 'chief_complaint');
  if (complaint?.text === '') {
    noted(await saveOf(w, cookie, id, [section('chief_complaint', 'شكوى تجريبية')]));
  }
  const read = visited(await visitOf(w, cookie, id));
  return visited(await signOf(w, cookie, id, read.version, read.servicesVersion));
}

export const addendumOf = (w: DayWorld, cookie: string, id: string, body: Body = {}) =>
  post(
    w.world.app,
    `/clinical/visits/${id}/addenda`,
    { commandId: randomUUID(), reason: 'correction', text: 'ملحق تجريبي', ...body },
    cookie,
  );
export const added = (res: LightMyRequestResponse) => Addendum.parse(ok(res));

export const unsignedOf = (w: DayWorld, cookie: string) =>
  get(w.world.app, '/clinical/visits/unsigned', cookie);
export const unsigned = (res: LightMyRequestResponse) => UnsignedVisits.parse(ok(res));

export const byDoctorOf = (w: DayWorld, cookie: string) =>
  get(w.world.app, '/clinical/visits/unsigned/by-doctor', cookie);
export const byDoctor = (res: LightMyRequestResponse) => UnsignedByDoctor.parse(ok(res));

export const deleteEmptyOf = (w: DayWorld, cookie: string, visitIds: readonly string[]) =>
  post(w.world.app, '/clinical/visits/delete-empty', { visitIds }, cookie);
export const deleted = (res: LightMyRequestResponse) => DeletedVisits.parse(ok(res)).deleted;

/** «دوري»'s two counts. */
export async function mineCounts(w: DayWorld, cookie: string) {
  const { unsignedCount, newAddendaCount } = QueueMine.parse(
    ok(await get(w.world.app, '/queue/mine', cookie)),
  );
  return [unsignedCount, newAddendaCount];
}

export const servicesKept = (visitId: string) =>
  db()
    .select()
    .from(visitService)
    .where(eq(visitService.visitId, visitId))
    .orderBy(asc(visitService.position));
export const observationsKept = (visitId: string) =>
  db().select().from(visitObservation).where(eq(visitObservation.visitId, visitId));
export const conditionsKept = (visitId: string) =>
  db().select().from(visitCondition).where(eq(visitCondition.visitId, visitId));
export const addendaKept = (visitId: string) =>
  db().select().from(visitAddendum).where(eq(visitAddendum.visitId, visitId));

/** The chart's problems, oldest first. */
export const problemsKept = (patientId: string) =>
  db()
    .select()
    .from(chartProblem)
    .where(eq(chartProblem.patientId, patientId))
    .orderBy(asc(chartProblem.id));

/** The visit written `hours` earlier than it was (the world's clock stands still). */
export const aged = (visitId: string, hours: number) =>
  db()
    .update(visit)
    .set({ createdAt: sql`${visit.createdAt} - ${`${String(hours)} hours`}::interval` })
    .where(eq(visit.id, visitId));

/** How many times the doctor's screens were told of their lists. */
export async function unsignedSignals(tenantId: string, memberId: string): Promise<number> {
  const rows = await db()
    .select({ payload: realtimeOutbox.payload })
    .from(realtimeOutbox)
    .where(
      and(
        eq(realtimeOutbox.tenantId, tenantId),
        sql`${realtimeOutbox.payload} @> ${JSON.stringify({ kind: 'clinical.unsigned', memberId })}::jsonb`,
      ),
    );
  return rows.length;
}
