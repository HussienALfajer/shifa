// The rows of the dental chart (spec B-01a criteria 3, 4; slice B-01-02), read and written in the
// transaction TenantDb opened. A row is one event of @shifa/dental-chart, in the order written; what
// stands is computed from them there, never kept here. A chart's events are those of its visits, the
// deleted empty ones too: the versions of its teeth count them. Nothing of a row leaves but in the
// answer of a member who reads the chart: never into audit data, logs, signals or errors.

import { appointment, type Tx, toothEvent, visit } from '@shifa/db';
import {
  type Area,
  type DiagnosisKind,
  type EventEnd,
  ITEMS,
  type Item,
  inForce,
  type ToothEvent,
  type ToothValues,
} from '@shifa/dental-chart';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';

type Row = typeof toothEvent.$inferSelect;
/** An event with who wrote it, and when. */
export type StoredEvent = ToothEvent & { readonly writtenBy: string; readonly writtenAt: Date };

const isItem = (key: string): key is Item => ITEMS.some((item) => item === key);

function toothValues(row: Row): ToothValues {
  const { item, status, detail, detailText, reason, reasonText, groupId, role, doneOn } = row;
  // Only this module writes the table, and only what the package decided.
  if (item === null || !isItem(item) || status === null) throw new Error('a tooth event unread');
  return {
    item,
    status,
    surfaces: row.surfaces ?? [],
    detail,
    detailText,
    reason,
    reasonText,
    referred: row.referred === true,
    groupId,
    role,
    doneOn,
  };
}

function endOf({ endedHow, ...row }: Row): EventEnd {
  if (endedHow === null) throw new Error('an ending without how');
  return {
    how: endedHow,
    reason: row.endedReason,
    surfaces: row.endedSurfaces,
    byRecordId: row.endedByRecordId,
  };
}

function eventOf(row: Row): StoredEvent {
  const base = {
    id: row.id,
    commandId: row.commandId,
    command: row.command,
    visitId: row.visitId,
    recordId: row.recordId,
    version: row.version,
    day: row.day,
    tooth: row.tooth,
    beside: row.beside,
    area: row.area satisfies Area | null,
    writtenBy: row.writtenBy,
    writtenAt: row.writtenAt,
  };
  const { subject, kind } = row;
  if (kind === 'ended') return { ...base, subject, kind, end: endOf(row) };
  if (kind === 'undone') return { ...base, subject, kind, undoes: row.undoes ?? '' };
  if (subject === 'tooth') return { ...base, subject, kind, values: toothValues(row) };
  if (subject === 'dentition') {
    const values = { dentition: row.dentition ?? 'permanent', milkTeeth: row.milkTeeth ?? [] };
    return { ...base, subject, kind, values };
  }
  const text = row.text ?? '';
  if (subject === 'note') return { ...base, subject, kind, values: { text } };
  const diagnosis: DiagnosisKind = row.diagnosisKind ?? 'pulp';
  return { ...base, subject, kind, values: { kind: diagnosis, text } };
}

const ofVisit = and(eq(visit.tenantId, toothEvent.tenantId), eq(visit.id, toothEvent.visitId));
const inOrder = [asc(toothEvent.writtenAt), asc(toothEvent.position), asc(toothEvent.id)];

/** The events of a chart in the order written. */
export async function eventsOf(tx: Tx, patientId: string): Promise<StoredEvent[]> {
  const rows = await tx
    .select({ event: toothEvent })
    .from(toothEvent)
    .innerJoin(visit, ofVisit)
    .where(eq(visit.patientId, patientId))
    .orderBy(...inOrder);
  return rows.map((r) => eventOf(r.event));
}

/** A visit as its records show it. */
export interface VisitMark {
  readonly state: 'draft' | 'signed';
  /** Its appointment was cancelled, or the patient did not come. */
  readonly cancelled: boolean;
}
/** The chart's visits, deleted ones too. */
export async function visitMarks(tx: Tx, patientId: string): Promise<Map<string, VisitMark>> {
  const rows = await tx
    .select({ id: visit.id, state: visit.state, status: appointment.status })
    .from(visit)
    .leftJoin(
      appointment,
      and(eq(appointment.tenantId, visit.tenantId), eq(appointment.id, visit.appointmentId)),
    )
    .where(eq(visit.patientId, patientId));
  return new Map(
    rows.map(({ id, state, status }) => [
      id,
      { state, cancelled: status === 'cancelled' || status === 'no_show' },
    ]),
  );
}

/** One writer of a chart's teeth at a time, whichever visits they write in. */
export async function holdMouth(tx: Tx, patientId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext('tooth_event'), hashtext(${patientId}))`,
  );
}

/** Those of the record ids the clinic has already, on any chart. */
export async function takenRecords(tx: Tx, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await tx
    .selectDistinct({ id: toothEvent.recordId })
    .from(toothEvent)
    .where(inArray(toothEvent.recordId, [...ids]));
  return new Set(rows.map((r) => r.id));
}

const NOTHING = {
  item: null,
  status: null,
  surfaces: null,
  detail: null,
  detailText: null,
  reason: null,
  reasonText: null,
  referred: null,
  groupId: null,
  role: null,
  doneOn: null,
  text: null,
  diagnosisKind: null,
  dentition: null,
  milkTeeth: null,
  endedHow: null,
  endedReason: null,
  endedSurfaces: null,
  endedByRecordId: null,
  undoes: null,
} as const satisfies Partial<Row>;

/** What the event says, in the columns of its kind and subject. */
function saidIn(event: ToothEvent): Partial<Row> {
  if (event.kind === 'undone') return { undoes: event.undoes };
  if (event.kind === 'ended') {
    const { how, reason, surfaces, byRecordId } = event.end;
    return {
      endedHow: how,
      endedReason: reason,
      endedSurfaces: surfaces && [...surfaces],
      endedByRecordId: byRecordId,
    };
  }
  if (event.subject === 'tooth') return { ...event.values, surfaces: [...event.values.surfaces] };
  if (event.subject === 'note') return { text: event.values.text };
  if (event.subject === 'diagnosis') {
    return { text: event.values.text, diagnosisKind: event.values.kind };
  }
  const { dentition, milkTeeth } = event.values;
  return { dentition, milkTeeth: [...milkTeeth] };
}

/** Rows of one insert: PostgreSQL takes 65,535 values in a statement. */
const AT_ONCE = 1000;

export async function insertEvents(
  tx: Tx,
  tenantId: string,
  events: readonly StoredEvent[],
): Promise<void> {
  const rows = events.map((event, position) => ({
    tenantId,
    id: event.id,
    visitId: event.visitId,
    commandId: event.commandId,
    command: event.command,
    subject: event.subject,
    recordId: event.recordId,
    version: event.version,
    kind: event.kind,
    tooth: event.tooth,
    beside: event.beside,
    area: event.area,
    ...NOTHING,
    ...saidIn(event),
    day: event.day,
    writtenBy: event.writtenBy,
    writtenAt: event.writtenAt,
    position,
  }));
  for (let from = 0; from < rows.length; from += AT_ONCE) {
    await tx.insert(toothEvent).values(rows.slice(from, from + AT_ONCE));
  }
}

/**
 * Those of the visits that hold something of the dental chart: an event no later one took back. A
 * record taken off in the visit that wrote it leaves nothing.
 */
export async function visitsWithTeeth(tx: Tx, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const charts = await tx
    .selectDistinct({ patientId: visit.patientId })
    .from(toothEvent)
    .innerJoin(visit, ofVisit)
    .where(inArray(toothEvent.visitId, [...ids]));
  if (charts.length === 0) return new Set();
  // Another visit may take back what one wrote, so the whole mouth is asked.
  const rows = await tx
    .select({
      id: toothEvent.id,
      kind: toothEvent.kind,
      undoes: toothEvent.undoes,
      visitId: toothEvent.visitId,
    })
    .from(toothEvent)
    .innerJoin(visit, ofVisit)
    .where(
      inArray(
        visit.patientId,
        charts.map((c) => c.patientId),
      ),
    )
    .orderBy(...inOrder);
  const kept = inForce(rows);
  const asked = new Set(ids);
  return new Set(
    rows.flatMap((r) =>
      r.kind !== 'undone' && kept.has(r.id) && asked.has(r.visitId) ? [r.visitId] : [],
    ),
  );
}
export const hasTeeth = async (tx: Tx, visitId: string): Promise<boolean> =>
  (await visitsWithTeeth(tx, [visitId])).has(visitId);
