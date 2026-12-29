// Helpers for the A-07-02 clinical tests: the visit routes checked against their contracts, a
// patient called into the room, and the clinic's clinical rows read as the superuser.
import { randomUUID } from 'node:crypto';
import { SaveNoteResult, Visit, type Visit as VisitBody } from '@shifa/contracts';
import {
  auditEvent,
  clinicalCommand,
  patientTreatingDoctor,
  visit,
  visitSection,
  visitSectionRevision,
} from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq, like, sql } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { callEntryOf, called, nextOf } from '../queue/call-support.ts';
import {
  arrived,
  cardOf,
  type DayWorld,
  get,
  type Member,
  post,
  slotAt,
  today,
} from '../queue/support.ts';
import { put } from '../scheduling/support.ts';

const db = () => superuserDb(workerDatabaseName());

export const visitOf = (w: DayWorld, cookie: string, id: string) =>
  get(w.world.app, `/clinical/visits/${id}`, cookie);

export const visitByAppointment = (w: DayWorld, cookie: string, appointmentId: string) =>
  get(w.world.app, `/clinical/visits/by-appointment/${appointmentId}`, cookie);

export const openOf = (w: DayWorld, cookie: string, body: Record<string, unknown>) =>
  post(w.world.app, '/clinical/visits', { commandId: randomUUID(), ...body }, cookie);

export interface SectionInput {
  linkId: string;
  text: string;
  baseVersion: number;
  copiedFrom?: string | null;
  dentalRecords?: { recordId: string; version: number }[];
}

export const section = (
  linkId: string,
  text: string,
  baseVersion = 0,
  copiedFrom?: string | null,
): SectionInput => ({
  linkId,
  text,
  baseVersion,
  ...(copiedFrom === undefined ? {} : { copiedFrom }),
});

export const saveOf = (
  w: DayWorld,
  cookie: string,
  id: string,
  sections: readonly SectionInput[],
  commandId: string = randomUUID(),
) =>
  put(
    w.world.app,
    `/clinical/visits/${id}/note`,
    { commandId, deviceTime: w.clock.now().toISOString(), sections },
    cookie,
  );

/** A visit's answer (200 expected), checked against its contract. */
export function visited(res: LightMyRequestResponse): VisitBody {
  if (res.statusCode !== 200) throw new Error(`visit: ${String(res.statusCode)} ${res.body}`);
  return Visit.parse(res.json());
}

/** A save's answer (200 expected), checked against its contract. */
export function noted(res: LightMyRequestResponse): SaveNoteResult {
  if (res.statusCode !== 200) throw new Error(`note: ${String(res.statusCode)} ${res.body}`);
  return SaveNoteResult.parse(res.json());
}

export const textOf = (v: VisitBody, linkId: string) =>
  v.sections.find((s) => s.linkId === linkId)?.text;

export const queueOf = async (w: DayWorld, doctor: Member) =>
  cardOf(await today(w), doctor.membershipId);

/** Books `doctor` at `time`, arrives the patient and calls them in; the appointment's ids. */
export async function inRoom(w: DayWorld, doctor: Member, time: string) {
  const booking = await slotAt(w, doctor.membershipId, time);
  await arrived(w, booking.id);
  const card = await queueOf(w, doctor);
  if (card.inRoom) called(await nextOf(w, w.desk.cookie, card.queueId));
  const now = await queueOf(w, doctor);
  if (now.inRoom?.appointmentId !== booking.id) {
    called(await callEntryOf(w, w.desk.cookie, booking.id, now.version));
  }
  const [row] = await visitsOf(w.clinic.clinicId, booking.id);
  if (!row) throw new Error('no visit for the patient in the room');
  return { appointmentId: booking.id, patientId: row.patientId, visitId: row.id };
}

/** The clinic's visits (of one appointment when given), oldest first. */
export function visitsOf(tenantId: string, appointmentId?: string) {
  return db()
    .select()
    .from(visit)
    .where(
      and(
        eq(visit.tenantId, tenantId),
        appointmentId === undefined ? undefined : eq(visit.appointmentId, appointmentId),
      ),
    )
    .orderBy(asc(visit.createdAt));
}

/** The clinic's `clinical.*` audit rows, oldest first; those of one event when given. */
export async function clinicalAudit(tenantId: string, event?: string) {
  const rows = await db()
    .select()
    .from(auditEvent)
    .where(and(eq(auditEvent.tenantId, tenantId), like(auditEvent.event, 'clinical.%')))
    .orderBy(asc(auditEvent.at));
  return event === undefined ? rows : rows.filter((r) => r.event === event);
}

export function sectionRows(visitId: string): Promise<(typeof visitSection.$inferSelect)[]> {
  return db().select().from(visitSection).where(eq(visitSection.visitId, visitId));
}

export function revisionsOf(visitId: string) {
  return db()
    .select()
    .from(visitSectionRevision)
    .where(eq(visitSectionRevision.visitId, visitId))
    .orderBy(asc(visitSectionRevision.version));
}

export function commandRow(id: string) {
  return db().select().from(clinicalCommand).where(eq(clinicalCommand.id, id));
}

/** The memberships treating the chart. */
export async function treating(patientId: string): Promise<string[]> {
  const rows = await db()
    .select({ id: patientTreatingDoctor.memberId })
    .from(patientTreatingDoctor)
    .where(eq(patientTreatingDoctor.patientId, patientId));
  return rows.map((r) => r.id);
}

/** Waits until another session, or `count` of them, wait for a lock (one a test holds). */
export async function lockAwaited(count = 1): Promise<void> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const { rows } = await db().execute(
      sql`select 1 from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`,
    );
    if (rows.length >= count) return;
    if (Date.now() > deadline) throw new Error('nothing waited for the lock');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

/** Marks a visit signed as the superuser, whatever it holds, extracting nothing. */
export async function signDirectly(visitId: string, signedAt = new Date()): Promise<void> {
  const signedBy = '00000000-0000-4000-8000-00000000ad02';
  await db()
    .update(visit)
    .set({ state: 'signed', signedAt, signedBy })
    .where(eq(visit.id, visitId));
}
