// Helpers of the A-11b-03 tests: what the clinic releases to the patient, each answer checked against
// its contract, and the rows read as the superuser.
import { randomUUID } from 'node:crypto';
import { IssuedDocument, Release, VisitRelease, VisitSummaryDraft } from '@shifa/contracts';
import { clinicalDocument, patientRelease, patientReleaseVersion } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { asc, eq, or, sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { type DayWorld, get, post } from '../queue/support.ts';
import { put } from '../scheduling/support.ts';
import { okBody } from './drugs-support.ts';
import { type Body, draftOf, issueRaw, line, PARACETAMOL } from './prescriptions-support.ts';

const db = () => superuserDb(workerDatabaseName());

/** The day every app of these tests goes live: before the clinic itself, so the clinic's day holds. */
export const APP_SINCE = '2026-01-01';

const ofVisit = (id: string, part = '') => `/clinical/visits/${id}/release${part}`;
export const releaseRaw = (w: DayWorld, cookie: string, visitId: string) =>
  get(w.world.app, ofVisit(visitId), cookie);
export const releaseOf = async (w: DayWorld, cookie: string, visitId: string) =>
  VisitRelease.parse(okBody(await releaseRaw(w, cookie, visitId)));

export const draftRaw = (w: DayWorld, cookie: string, visitId: string) =>
  post(w.world.app, ofVisit(visitId, '/draft'), undefined, cookie);
export const drafted = (res: LightMyRequestResponse) => VisitSummaryDraft.parse(okBody(res));

export const WORDS = { found: 'التهاب بسيط', todo: 'راحة وسوائل', followUp: 'بعد أسبوع' };
export const sendRaw = (
  w: DayWorld,
  cookie: string,
  visitId: string,
  expectVersion: number,
  body: Body = {},
) =>
  put(
    w.world.app,
    ofVisit(visitId, '/summary'),
    { commandId: randomUUID(), ...WORDS, expectVersion, ...body },
    cookie,
  );
export const withdrawRaw = (
  w: DayWorld,
  cookie: string,
  visitId: string,
  expectVersion: number,
  body: Body = {},
) =>
  post(
    w.world.app,
    ofVisit(visitId, '/summary/withdraw'),
    { commandId: randomUUID(), expectVersion, ...body },
    cookie,
  );

export const setRaw = (
  w: DayWorld,
  cookie: string,
  of: 'documents' | 'attachments',
  id: string,
  shown: boolean,
  expectVersion: number,
  body: Body = {},
) =>
  put(
    w.world.app,
    `/clinical/${of}/${id}/release`,
    { commandId: randomUUID(), shown, expectVersion, ...body },
    cookie,
  );
export const released = (res: LightMyRequestResponse) => Release.parse(okBody(res));
export const issuedWith = (res: LightMyRequestResponse) => IssuedDocument.parse(okBody(res));

/** A prescription issued in a visit, with what its answer says of the release. */
export async function paperOf(w: DayWorld, cookie: string, visitId: string, body: Body = {}) {
  const { id, version } = await draftOf(w, cookie, visitId, [line(PARACETAMOL)]);
  return issuedWith(await issueRaw(w, cookie, id, version, body));
}

/** Every version kept of a subject's release, oldest first. */
export const versionsOf = (id: string) =>
  db()
    .select({
      version: patientReleaseVersion.version,
      state: patientReleaseVersion.state,
      how: patientReleaseVersion.how,
      found: patientReleaseVersion.found,
      todo: patientReleaseVersion.todo,
      followUp: patientReleaseVersion.followUp,
    })
    .from(patientReleaseVersion)
    .innerJoin(patientRelease, eq(patientRelease.id, patientReleaseVersion.releaseId))
    .where(
      or(
        eq(patientRelease.documentId, id),
        eq(patientRelease.attachmentId, id),
        eq(patientRelease.visitId, id),
      ),
    )
    .orderBy(asc(patientReleaseVersion.version));

/** Issued in `day`, whatever its guard says: a paper from before the clinic's app. */
export const issuedOn = (documentId: string, day: string) =>
  db().transaction(async (tx) => {
    await tx.execute(sql`set local session_replication_role = replica`);
    await tx
      .update(clinicalDocument)
      .set({ issuedAt: new Date(`${day}T09:00:00.000Z`) })
      .where(eq(clinicalDocument.id, documentId));
  });
