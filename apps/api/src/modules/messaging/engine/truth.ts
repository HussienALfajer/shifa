// Whether what a message says is still so (spec A-09 criterion 3; slice A-09-03), asked when it
// leaves and again when a send did not succeed, before a member is given it: the appointment, the
// delay, the installment, the clinic's switch, and a chart that was archived since (OD-283).
import { appointment, type DropReason, patient, queueDelay, type Tx } from '@shifa/db';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { eventsOn, type MessageRow } from './ledger.ts';
import type { InstallmentsPort, TruthPorts, UnbookedFollowUpsPort } from './ports.ts';

type Stale = Extract<DropReason, 'changed' | 'settled' | 'replaced' | 'event_off'>;

/** Without `ports` the reminders of installments and follow-ups are taken as still true. */
export async function sortTruth(
  tx: Tx,
  rows: readonly MessageRow[],
  ports: TruthPorts | null,
): Promise<{ live: MessageRow[]; stale: ReadonlyMap<Stale, MessageRow[]> }> {
  const ids = rows.flatMap((r) => (r.appointmentId === null ? [] : [r.appointmentId]));
  const appointments =
    ids.length === 0
      ? []
      : await tx
          .select()
          .from(appointment)
          .where(inArray(appointment.id, [...new Set(ids)]));
  const facts: Facts = {
    appointments: new Map(appointments.map((a) => [a.id, a])),
    ended: await endedDelays(tx, rows),
    owed: ports === null ? null : await owedOn(tx, rows, ports.installments),
    unbooked: ports === null ? null : await stillUnbooked(tx, rows, ports.followUps),
    on: await eventsOn(tx),
    archived: await archivedCharts(
      tx,
      rows.map((r) => r.patientId),
    ),
  };
  const live: MessageRow[] = [];
  const stale = new Map<Stale, MessageRow[]>();
  for (const row of rows) {
    const why = staleness(row, facts);
    if (why === null) live.push(row);
    else stale.set(why, [...(stale.get(why) ?? []), row]);
  }
  return { live, stale };
}

interface Facts {
  appointments: ReadonlyMap<string, typeof appointment.$inferSelect>;
  ended: ReadonlySet<string>;
  owed: ReadonlySet<string> | null;
  /** `visit:day` of the follow-ups nobody booked. */
  unbooked: ReadonlySet<string> | null;
  on: Awaited<ReturnType<typeof eventsOn>>;
  archived: ReadonlySet<string>;
}

const owing = (id: string, day: string | null): string => `${id}:${day ?? ''}`;

function staleness(row: MessageRow, of: Facts): Stale | null {
  if (!of.on.has(row.event)) return 'event_off';
  if (of.archived.has(row.patientId)) return 'changed';
  if (row.event === 'installment') {
    return of.owed === null || of.owed.has(owing(row.patientId, row.dueDay)) ? null : 'settled';
  }
  if (row.event === 'follow_up') {
    const { unbooked } = of;
    return unbooked === null || unbooked.has(owing(row.visitId ?? '', row.dueDay))
      ? null
      : 'settled';
  }
  if (row.appointmentId === null) return null;
  const now = of.appointments.get(row.appointmentId);
  const same =
    now !== undefined &&
    now.startsAt.getTime() === row.subjectAt?.getTime() &&
    now.queueNumber === row.queueNumber;
  // A-11a-04: a request declined or left unanswered is a cancelled row, as a cancellation is.
  const wanted =
    row.event === 'cancelled' ||
    row.event === 'request_declined' ||
    row.event === 'request_unanswered'
      ? now?.status === 'cancelled'
      : now?.status === 'booked' || now?.status === 'confirmed';
  if (!same || !wanted) return 'changed';
  return row.delayId !== null && of.ended.has(row.delayId) ? 'replaced' : null;
}

async function owedOn(
  tx: Tx,
  rows: readonly MessageRow[],
  installments: InstallmentsPort,
): Promise<ReadonlySet<string>> {
  const days = new Set(
    rows.flatMap((r) => (r.event === 'installment' && r.dueDay !== null ? [r.dueDay] : [])),
  );
  const owed = new Set<string>();
  for (const day of days) {
    const charts = rows.filter((r) => r.dueDay === day).map((r) => r.patientId);
    for (const o of await installments.due(tx, day, charts)) owed.add(owing(o.patientId, day));
  }
  return owed;
}

async function stillUnbooked(
  tx: Tx,
  rows: readonly MessageRow[],
  followUps: UnbookedFollowUpsPort,
): Promise<ReadonlySet<string>> {
  const visitIds = rows.flatMap((r) =>
    r.event === 'follow_up' && r.visitId !== null ? [r.visitId] : [],
  );
  if (visitIds.length === 0) return new Set();
  const found = await followUps.unbooked(tx, { visitIds: [...new Set(visitIds)] });
  return new Set(found.map((f) => owing(f.visitId, f.dueOn)));
}

/** The delays of `rows` after which another of the same shift was recorded, or none was. */
async function endedDelays(tx: Tx, rows: readonly MessageRow[]): Promise<ReadonlySet<string>> {
  const ids = [...new Set(rows.flatMap((r) => (r.delayId === null ? [] : [r.delayId])))];
  if (ids.length === 0) return new Set();
  const own = await tx
    .select({ id: queueDelay.id, queueId: queueDelay.queueId })
    .from(queueDelay)
    .where(inArray(queueDelay.id, ids));
  const newest = await tx
    .selectDistinctOn([queueDelay.queueId], { id: queueDelay.id, queueId: queueDelay.queueId })
    .from(queueDelay)
    .where(inArray(queueDelay.queueId, [...new Set(own.map((o) => o.queueId))]))
    .orderBy(queueDelay.queueId, desc(queueDelay.at));
  const last = new Set(newest.map((n) => n.id));
  return new Set(ids.filter((id) => !last.has(id)));
}

/** Those of the charts that are archived: nothing is written to them by itself (OD-283). */
export async function archivedCharts(
  tx: Tx,
  patientIds: readonly string[],
): Promise<ReadonlySet<string>> {
  if (patientIds.length === 0) return new Set();
  const rows = await tx
    .select({ id: patient.id })
    .from(patient)
    .where(and(inArray(patient.id, [...new Set(patientIds)]), eq(patient.state, 'archived')));
  return new Set(rows.map((r) => r.id));
}
