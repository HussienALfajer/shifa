// The rows of visits and their notes (spec A-07 criteria 1–7, 31; slice A-07-02), read and written
// in the transaction TenantDb opened (RLS bounds every row to the clinic). This module is the only
// writer of these tables but for the chart merge (patients/merge-steps.ts). Texts leave these rows
// only into the answer of a member who may read the visit: never into audit data, logs or signals.
import {
  type AuditEventName,
  auditEvent,
  type ClinicalCommandKind,
  type ClinicalCommandResult,
  clinicalCommand,
  type Tx,
  visit,
  visitSection,
  visitSectionRevision,
} from '@shifa/db';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { holdChart } from '../patients/index.ts';

export type VisitRow = typeof visit.$inferSelect;
export type SectionRow = typeof visitSection.$inferSelect;

/** Who writes, for the rows' authors and the audit; `userId` null: the system. */
export interface ClinicalActor {
  tenantId: string;
  userId: string | null;
  requestId: string;
  /** The write's time by the API's clock. */
  at: Date;
}

export const CHIEF_COMPLAINT = 'chief_complaint';

/** Not an empty draft its doctor deleted (A-07-07): every read of visits leaves those out. */
export const standing = isNull(visit.discardedAt);

export async function findVisit(tx: Tx, id: string): Promise<VisitRow | undefined> {
  const [row] = await tx
    .select()
    .from(visit)
    .where(and(eq(visit.id, id), standing));
  return row;
}

export async function visitOfAppointment(
  tx: Tx,
  appointmentId: string,
): Promise<VisitRow | undefined> {
  const [row] = await tx
    .select()
    .from(visit)
    .where(and(eq(visit.appointmentId, appointmentId), standing));
  return row;
}

/** The branch of each of these visits. */
export async function visitBranches(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: visit.id, branchId: visit.branchId })
    .from(visit)
    .where(inArray(visit.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r.branchId]));
}

/** Whose chart each of these visits is in (visit id → chart id). */
export async function visitCharts(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: visit.id, patientId: visit.patientId })
    .from(visit)
    .where(inArray(visit.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r.patientId]));
}

/**
 * The visit locked until the transaction ends: its writes run one at a time. Decide on the row
 * answered, never on one read before: it may have moved to another doctor, been signed or merged.
 * `no key update`: a row that only names the visit (a voided invoice opened again) does not wait
 * for it, so it cannot wait in a circle with a doctor's add.
 */
export async function lockVisit(tx: Tx, id: string): Promise<VisitRow | undefined> {
  // The chart it is in once that is held: a merge may have moved it while it was waited for. The
  // charts come before the visit, so that no merge waits for one who waits for it.
  let held: string | null = null;
  let found = await findVisit(tx, id);
  while (found && found.patientId !== held) {
    held = found.patientId;
    await holdChart(tx, held);
    found = await findVisit(tx, id);
  }
  if (!found) return undefined;
  const [row] = await tx
    .select()
    .from(visit)
    .where(and(eq(visit.id, id), standing))
    .for('no key update');
  return row;
}

/** The visits of these appointments (the queue card). */
export async function visitsByAppointment(
  tx: Tx,
  appointmentIds: readonly string[],
): Promise<Map<string, Pick<VisitRow, 'id' | 'state'>>> {
  if (appointmentIds.length === 0) return new Map();
  const rows = await tx
    .select({ id: visit.id, state: visit.state, appointmentId: visit.appointmentId })
    .from(visit)
    .where(and(inArray(visit.appointmentId, [...appointmentIds]), standing));
  return new Map(
    rows.flatMap((r) =>
      r.appointmentId ? [[r.appointmentId, { id: r.id, state: r.state }] as const] : [],
    ),
  );
}

/** The written sections by linkId. */
export async function sectionsOf(tx: Tx, visitId: string): Promise<Map<string, SectionRow>> {
  const rows = await tx.select().from(visitSection).where(eq(visitSection.visitId, visitId));
  return new Map(rows.map((r) => [r.linkId, r]));
}

/**
 * The doctor wrote nothing yet: the draft may still follow its appointment to another doctor, with
 * the vitals taken of the patient (A-07-03), which are no doctor's own writing.
 */
export function isUnwritten(sections: ReadonlyMap<string, Pick<SectionRow, 'text'>>): boolean {
  return [...sections.values()].every((s) => s.text.trim() === '');
}

/** The visit's next version with its stamp and author; `set` the other columns that change. */
export async function touchVisit(
  tx: Tx,
  actor: ClinicalActor,
  id: string,
  set: Partial<
    Pick<
      VisitRow,
      | 'doctorMemberId'
      | 'branchId'
      | 'typeId'
      | 'state'
      | 'signedAt'
      | 'signedBy'
      | 'discardedAt'
      | 'discardedBy'
    >
  > = {},
): Promise<VisitRow> {
  const [row] = await tx
    .update(visit)
    .set({
      ...set,
      version: sql`${visit.version} + 1`,
      // After the previous stamp, whatever the clock says.
      updatedAt: sql`greatest(${actor.at.toISOString()}::timestamptz, ${visit.updatedAt} + interval '1 millisecond')`,
      updatedBy: actor.userId,
    })
    .where(eq(visit.id, id))
    .returning();
  if (!row) throw new Error('visit not changed');
  return row;
}

export type NotedRecords = NonNullable<SectionRow['dentalRecords']>;
/**
 * The tooth records a new text has when nobody says (B-01-06): those of the text before while all of
 * its words are still there, else none, so that a note is never said to hold a line it lost.
 */
const keptRecords = (
  text: string,
  copiedFrom: string | null,
  current: SectionRow | undefined,
): NotedRecords | null =>
  current && copiedFrom === null && text.startsWith(current.text) ? current.dentalRecords : null;

/**
 * Writes a section over the version read under the visit's lock and returns the new version. The
 * text it replaces is kept unless the new one only continues it (its words are then all still in
 * the new text), so nothing a doctor wrote over is lost and typing keeps no row per save.
 * `copiedFrom`: the signed visit the text is, word for word, or null (copied-sections.ts).
 * `dentalRecords`: the tooth records it names; absent: `keptRecords`.
 */
export async function writeSection(
  tx: Tx,
  { tenantId, userId, at }: { tenantId: string; userId: string; at: Date },
  visitId: string,
  {
    linkId,
    text,
    copiedFrom,
    dentalRecords: named,
  }: {
    linkId: string;
    text: string;
    copiedFrom: string | null;
    dentalRecords?: NotedRecords | null | undefined;
  },
  current: SectionRow | undefined,
): Promise<number> {
  const dentalRecords = named === undefined ? keptRecords(text, copiedFrom, current) : named;
  const set = {
    text,
    copiedFromVisitId: copiedFrom,
    dentalRecords: dentalRecords?.length ? dentalRecords : null,
    savedAt: at,
    savedBy: userId,
  };
  if (!current) {
    await tx.insert(visitSection).values({ tenantId, visitId, linkId, version: 1, ...set });
    return 1;
  }
  if (!text.startsWith(current.text)) {
    await tx.insert(visitSectionRevision).values({
      tenantId,
      visitId,
      linkId,
      version: current.version,
      text: current.text,
      savedAt: current.savedAt,
      savedBy: current.savedBy,
      replacedAt: at,
      replacedBy: userId,
    });
  }
  const version = current.version + 1;
  await tx
    .update(visitSection)
    .set({ ...set, version })
    .where(eq(visitSection.id, current.id));
  return version;
}

/** One audit row of a clinical write: the visit is the target; ids, keys and versions only. */
export async function auditVisit(
  tx: Tx,
  /** `userId` null: the patient, from their app. */
  actor: Pick<ClinicalActor, 'tenantId' | 'requestId'> & { readonly userId: string | null },
  event: AuditEventName,
  visitId: string,
  data: Record<string, string | number | boolean | null | readonly string[]>,
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: actor.tenantId,
    actorId: actor.userId,
    targetId: visitId,
    event,
    requestId: actor.requestId,
    data,
  });
}

/** The command `id` when it was already used; its users wait for each other from here on. */
export async function heldCommand(
  tx: Tx,
  tenantId: string,
  id: string,
): Promise<typeof clinicalCommand.$inferSelect | undefined> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${tenantId}), hashtext(${id}))`);
  const [row] = await tx.select().from(clinicalCommand).where(eq(clinicalCommand.id, id));
  return row;
}

export async function keepCommand(
  tx: Tx,
  command: {
    tenantId: string;
    id: string;
    kind: ClinicalCommandKind;
    targetId: string;
    result?: ClinicalCommandResult;
    userId: string;
    deviceTime?: Date;
  },
): Promise<void> {
  await tx.insert(clinicalCommand).values(command);
}
