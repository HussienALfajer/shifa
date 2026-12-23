// Helpers for the A-07-03 tests: the vitals and settings routes checked against their contracts,
// and their rows read as the superuser.
import { randomUUID } from 'node:crypto';
import {
  ClinicalSettings,
  ClinicalSettingsChanges,
  VitalsContext,
  VitalsSaved,
} from '@shifa/contracts';
import { clinicalSetup, vitalRange, vitalSet, vitalSetRevision } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { asc, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { type DayWorld, get, post } from '../queue/support.ts';
import { put } from '../scheduling/support.ts';

const db = () => superuserDb(workerDatabaseName());

type Body = Record<string, unknown>;

/** Records `body` (its `values` and target), taken now unless it says when. */
export function recordOf(w: DayWorld, cookie: string, body: Body) {
  const now = w.clock.now().toISOString();
  const full = { commandId: randomUUID(), deviceTime: now, takenAt: now, ...body };
  return post(w.world.app, '/clinical/vitals', full, cookie);
}

export const correctOf = (w: DayWorld, cookie: string, id: string, body: Body) =>
  put(
    w.world.app,
    `/clinical/vitals/${id}`,
    { commandId: randomUUID(), takenAt: w.clock.now().toISOString(), ...body },
    cookie,
  );

export const contextOf = (w: DayWorld, cookie: string, patientId: string, visitId?: string) =>
  get(
    w.world.app,
    `/clinical/vitals/context?patientId=${patientId}${visitId ? `&visitId=${visitId}` : ''}`,
    cookie,
  );

export const settingsOf = (w: DayWorld, cookie: string) =>
  get(w.world.app, '/clinical/settings', cookie);

export const updateOf = (w: DayWorld, cookie: string, body: Body) =>
  put(w.world.app, '/clinical/settings', { clinicId: w.clinic.clinicId, ...body }, cookie);

export const acceptOf = (
  w: DayWorld,
  cookie: string,
  version: string,
  clinicId = w.clinic.clinicId,
) => post(w.world.app, '/clinical/settings/accept-platform-version', { clinicId, version }, cookie);

export const changesOf = (w: DayWorld, cookie: string, before?: string) =>
  get(w.world.app, `/clinical/settings/changes${before ? `?before=${before}` : ''}`, cookie);

function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}
export const recorded = (res: LightMyRequestResponse) => VitalsSaved.parse(ok(res));
export const contextual = (res: LightMyRequestResponse) => VitalsContext.parse(ok(res));
export const settled = (res: LightMyRequestResponse) => ClinicalSettings.parse(ok(res));
export const changed = (res: LightMyRequestResponse) => ClinicalSettingsChanges.parse(ok(res));

/** Every value null but these, as an answer carries them. */
export const valuesWith = (values: Record<string, string>) => ({
  systolic: null,
  diastolic: null,
  pulse: null,
  temperature: null,
  weight: null,
  height: null,
  spo2: null,
  ...values,
});

export function vitalRows(visitId: string) {
  return db()
    .select()
    .from(vitalSet)
    .where(eq(vitalSet.visitId, visitId))
    .orderBy(asc(vitalSet.createdAt));
}

export function vitalRevisions(setId: string) {
  return db()
    .select()
    .from(vitalSetRevision)
    .where(eq(vitalSetRevision.vitalSetId, setId))
    .orderBy(asc(vitalSetRevision.version));
}

export const rangeRows = (tenantId: string) =>
  db().select().from(vitalRange).where(eq(vitalRange.tenantId, tenantId));

export const setupRows = (tenantId: string) =>
  db().select().from(clinicalSetup).where(eq(clinicalSetup.tenantId, tenantId));
