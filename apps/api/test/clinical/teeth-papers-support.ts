// Helpers of the B-01-06 tests: the mouth printed and sent to the patient, each answer checked against
// its contract, and what is kept of it read as the superuser.
import { randomUUID } from 'node:crypto';
import {
  IssuedDocument,
  Release,
  type ReleasedTeeth,
  type SigningChoice,
  TeethCopyPreview,
  TeethPreview,
  type ToothVersion,
} from '@shifa/contracts';
import { patientRelease, patientReleaseVersion } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { asc, eq } from 'drizzle-orm';
import { type DayWorld, type Member, post } from '../queue/support.ts';
import { put } from '../scheduling/support.ts';
import { okBody } from './drugs-support.ts';
import type { Body } from './prescriptions-support.ts';
import { releaseOf } from './releases-support.ts';
import { signedNow } from './signing-support.ts';
import { draftOf, wrote } from './teeth-support.ts';

const db = () => superuserDb(workerDatabaseName());

/** A visit of `doctor` that recorded `commands` and is signed, on the chart or on a new one. */
export async function signedMouth(
  w: DayWorld,
  doctor: Pick<Member, 'cookie'>,
  commands: readonly Body[],
  patientId?: string,
) {
  const visit = await draftOf(w, doctor, patientId);
  if (commands.length > 0) await wrote(w, doctor.cookie, visit.visitId, ...commands);
  await signedNow(w, doctor.cookie, visit.visitId);
  return visit;
}

const ofVisit = (id: string, part = '') => `/clinical/visits/${id}/release/teeth${part}`;
export const copyRaw = (w: DayWorld, cookie: string, visitId: string) =>
  post(w.world.app, ofVisit(visitId, '/preview'), undefined, cookie);
export const copyOf = async (w: DayWorld, cookie: string, visitId: string) =>
  TeethCopyPreview.parse(okBody(await copyRaw(w, cookie, visitId)));

export const sendTeethRaw = (
  w: DayWorld,
  cookie: string,
  visitId: string,
  expectVersion: number,
  versions: readonly ToothVersion[],
  commandId = randomUUID(),
) => put(w.world.app, ofVisit(visitId), { commandId, expectVersion, versions }, cookie);
/** Looked at, then sent. */
export async function sentTeeth(w: DayWorld, cookie: string, visitId: string, expectVersion = 0) {
  const { copy, versions } = await copyOf(w, cookie, visitId);
  const res = await sendTeethRaw(w, cookie, visitId, expectVersion, versions);
  return { copy, release: Release.parse(okBody(res)) };
}
export const withdrawTeethRaw = (
  w: DayWorld,
  cookie: string,
  visitId: string,
  expectVersion: number,
  commandId = randomUUID(),
) => post(w.world.app, ofVisit(visitId, '/withdraw'), { commandId, expectVersion }, cookie);

/** «مخطط الأسنان» in what the patient sees of the visit. */
export const teethOf = async (
  w: DayWorld,
  cookie: string,
  visitId: string,
): Promise<ReleasedTeeth | null> => (await releaseOf(w, cookie, visitId)).teeth;

const ofChart = (id: string, part: string) => `/clinical/patients/${id}/teeth/${part}`;
export const paperRaw = (w: DayWorld, cookie: string, patientId: string, day: string, body = {}) =>
  post(
    w.world.app,
    ofChart(patientId, 'preview'),
    { day, branchId: w.clinic.branchId, ...body },
    cookie,
  );
export const paperOf = async (...asked: Parameters<typeof paperRaw>) =>
  TeethPreview.parse(okBody(await paperRaw(...asked)));
export interface Printing {
  day: string;
  versions: readonly ToothVersion[];
  signing?: SigningChoice;
  commandId?: string;
  branchId?: string;
}
export const issueTeethRaw = (
  w: DayWorld,
  cookie: string,
  patientId: string,
  { signing = 'hand', commandId = randomUUID(), ...asked }: Printing,
) =>
  post(
    w.world.app,
    ofChart(patientId, 'issue'),
    { branchId: w.clinic.branchId, signing, commandId, ...asked },
    cookie,
  );
export async function issuedTeeth(w: DayWorld, cookie: string, patientId: string, day: string) {
  const { versions } = await paperOf(w, cookie, patientId, day);
  return IssuedDocument.parse(okBody(await issueTeethRaw(w, cookie, patientId, { day, versions })));
}

export async function mouthRelease(patientId: string) {
  const [row] = await db()
    .select()
    .from(patientRelease)
    .where(eq(patientRelease.patientId, patientId));
  return row;
}
/** Every version kept of a chart's copy, oldest first. */
export const mouthVersions = (patientId: string) =>
  db()
    .select({
      version: patientReleaseVersion.version,
      state: patientReleaseVersion.state,
      visitId: patientReleaseVersion.visitId,
      mouth: patientReleaseVersion.mouth,
      sent: patientReleaseVersion.sent,
    })
    .from(patientReleaseVersion)
    .innerJoin(patientRelease, eq(patientRelease.id, patientReleaseVersion.releaseId))
    .where(eq(patientRelease.patientId, patientId))
    .orderBy(asc(patientReleaseVersion.version));
