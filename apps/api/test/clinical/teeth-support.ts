// Helpers of the dental chart's tests (slice B-01-02): a verified dentist and a clinic that holds
// `pack.dental`, commands, answers checked against their contracts, and the rows read as the
// superuser.
import { randomUUID } from 'node:crypto';
import {
  DentalFavourites,
  Mouth,
  type ToothRefusalCode,
  type ToothVersion,
  WriteTeethResult,
} from '@shifa/contracts';
import { auditEvent, clinicalCommand, toothEvent } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, inArray, like } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { chartId, memberWith } from '../appointments/support.ts';
import { put } from '../entitlements/support.ts';
import { markVerified } from '../public-page/support.ts';
import { type DayWorld, get, type Member, post } from '../queue/support.ts';
import { openOf, visited } from './support.ts';

const db = () => superuserDb(workerDatabaseName());
type Body = Record<string, unknown>;
type W = Pick<DayWorld, 'world' | 'clinic'>;

/** The super admin gives the clinic the dental chart, or takes it. */
export async function dentalPack(w: W, value: boolean, clinicId = w.clinic.clinicId) {
  const res = await put(
    w.world.app,
    `/platform/clinics/${clinicId}/overrides/pack.dental`,
    { value, reason: 'تجربة مخطط الأسنان' },
    w.world.admin.cookie,
  );
  if (res.statusCode !== 200) throw new Error(`pack: ${String(res.statusCode)} ${res.body}`);
}

/** A doctor of the clinic the platform verified as a dentist. */
export async function dentist(w: DayWorld): Promise<Member> {
  const doctor = await w.doctor();
  await markVerified(w, doctor);
  return doctor;
}

/** An assistant the owner lets record on the chart. */
export async function chartAssistant(w: DayWorld, extra: { key: string; granted: boolean }[] = []) {
  const m = await memberWith(w.world, w.clinic, 'assistant', [
    { key: 'dental.chart.assist', granted: true },
    ...extra,
  ]);
  w.cookies.add(m.cookie);
  return m;
}

/** A draft of `doctor` on the chart, or on a new one. */
export async function draftOf(w: DayWorld, { cookie }: Pick<Member, 'cookie'>, patientId?: string) {
  const chart = patientId ?? (await chartId(w.world, w.clinic));
  const opening = { patientId: chart, visitTypeId: w.typeId, branchId: w.clinic.branchId };
  const { id } = visited(await openOf(w, cookie, opening));
  return { visitId: id, patientId: chart };
}

/** `[tooth, version]` as the contract has them. */
export const at = (...versions: (readonly [number, number])[]): ToothVersion[] =>
  versions.map(([tooth, version]) => ({ tooth, version }));

const command = (kind: string, baseVersions: ToothVersion[], body: Body) => ({
  commandId: randomUUID(),
  deviceTime: new Date().toISOString(),
  kind,
  baseVersions,
  ...body,
});
export type Sent = ReturnType<typeof command> & Body;

/** `item` on `tooth`, as it stood at `version`. */
export function add(item: string, tooth: number, version = 0, said: Body = {}) {
  const recordId = randomUUID();
  const sent: Sent = command('add', at([tooth, version]), {
    item,
    parts: [{ recordId, tooth }],
    ...said,
  });
  return { ...sent, recordId, sent };
}
/** What is asked of a record on `tooth` at `version`. */
export const ask = (
  kind: string,
  recordId: string,
  tooth: number,
  version: number,
  body: Body = {},
): Sent => command(kind, at([tooth, version]), { recordId, ...body });
export function note(tooth: number, version: number, text: string) {
  const recordId = randomUUID();
  return { recordId, sent: ask('note', recordId, tooth, version, { tooth, text }) };
}

export const writeOf = (w: W, cookie: string, visitId: string, commands: readonly Body[]) =>
  post(w.world.app, `/clinical/visits/${visitId}/teeth`, { commands }, cookie);
export const mouthOf = (w: W, cookie: string, patientId: string, visitId?: string) =>
  get(
    w.world.app,
    `/clinical/patients/${patientId}/teeth${visitId === undefined ? '' : `?visitId=${visitId}`}`,
    cookie,
  );
export const favouritesOf = (w: W, cookie: string) =>
  get(w.world.app, '/me/dental-favourites', cookie);
export const favourOf = (w: W, cookie: string, body: Body) =>
  put(w.world.app, '/me/dental-favourites', body, cookie);

function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`teeth: ${String(res.statusCode)} ${res.body}`);
  return res.json();
}
export const written = (res: LightMyRequestResponse) => WriteTeethResult.parse(ok(res));
export const mouth = (res: LightMyRequestResponse) => Mouth.parse(ok(res));
export const favourites = (res: LightMyRequestResponse) => DentalFavourites.parse(ok(res));

/** Writes each command alone, all applied. */
export async function wrote(w: W, cookie: string, visitId: string, ...commands: Body[]) {
  const result = written(await writeOf(w, cookie, visitId, commands));
  if (result.refused.length > 0) throw new Error(JSON.stringify(result.refused));
  return result;
}
/** The one refusal of a command sent alone: its code and reason. */
export async function refusedAs(
  w: W,
  cookie: string,
  visitId: string,
  sent: Body,
): Promise<[ToothRefusalCode, string | null]> {
  const { applied, refused } = written(await writeOf(w, cookie, visitId, [sent]));
  const [one] = refused;
  if (!one || applied.length > 0) throw new Error('not refused');
  return [one.code, one.reason];
}

export const eventRows = (visitId: string) =>
  db()
    .select()
    .from(toothEvent)
    .where(eq(toothEvent.visitId, visitId))
    .orderBy(asc(toothEvent.writtenAt), asc(toothEvent.position));
export const keptCommands = (ids: readonly string[]) =>
  db()
    .select()
    .from(clinicalCommand)
    .where(inArray(clinicalCommand.id, [...ids]));

/** The clinic's `dental.*` audit rows, oldest first; those of one event when given. */
export async function dentalAudit(tenantId: string, event?: string) {
  const rows = await db()
    .select()
    .from(auditEvent)
    .where(and(eq(auditEvent.tenantId, tenantId), like(auditEvent.event, 'dental.%')))
    .orderBy(asc(auditEvent.at));
  return event === undefined ? rows : rows.filter((r) => r.event === event);
}
