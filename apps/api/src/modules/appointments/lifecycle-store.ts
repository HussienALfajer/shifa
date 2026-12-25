// The lifecycle's reads and writes of appointments (spec A-04 criteria 15, 17, 20, 34, 35; slice
// A-04-05), beside the booking's (appointment-store.ts): the row locked for a change, the stale
// check naming who changed it last, one change with its history row and its audit row (codes,
// ids and instants only: never the note, a name or a phone), and the detail with its history.
// The change's stamp is the database's time, after the row's previous stamp, so a form opened
// before always answers 409 `stale`.
import type {
  AppointmentAction,
  AppointmentAllowed,
  AppointmentDetail,
  AppointmentEndReason,
  AppointmentHistoryEntry,
  ConfirmChannel,
  OnlineSource,
  QueueDayRefusal,
  StaleChange,
} from '@shifa/contracts';
import {
  type AuditEventName,
  appointment,
  appointmentEvent,
  auditEvent,
  membership,
  type Tx,
} from '@shifa/db';
import { desc, eq, inArray, sql } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import type { RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import type { DetailChart } from '../patients/index.ts';
import { type AppointmentRow, cardsOf } from './appointment-store.ts';
import { forgetDay } from './moved-day.ts';
import { isByPatient, replyLines } from './patient-answers.ts';
import { deviceLabels } from './queue-facts.ts';

type EventKind = (typeof appointmentEvent.$inferInsert)['kind'];
type EventData = Record<string, string | number | boolean | null>;

/** The appointment `id` of this clinic, locked until the transaction ends. */
export async function lockAppointment(tx: Tx, id: string): Promise<AppointmentRow | undefined> {
  const [row] = await tx.select().from(appointment).where(eq(appointment.id, id)).for('update');
  return row;
}

/** Members' names as the clinic typed them, by user id. */
export async function namesByUser(
  tx: Tx,
  userIds: readonly (string | null)[],
): Promise<Map<string, string>> {
  const ids = [...new Set(userIds.filter((id): id is string => id !== null))];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ userId: membership.userId, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.userId, ids));
  return new Map(rows.flatMap((r) => (r.userId ? [[r.userId, r.name] as const] : [])));
}

/** Members' names as the clinic typed them, by member id. */
export async function namesByMember(
  tx: Tx,
  memberIds: readonly string[],
): Promise<Map<string, string>> {
  const ids = [...new Set(memberIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: membership.id, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.id, ids));
  return new Map(rows.map((r) => [r.id, r.name]));
}

/** 409 `stale` (who and when) unless the row still carries the stamp the screen read. */
export async function assertFresh(tx: Tx, row: AppointmentRow, expected: string): Promise<void> {
  if (row.updatedAt.getTime() === Date.parse(expected)) return;
  // The patient or the system may have changed it last: then no member is named.
  const last = await lastEventOf(tx, row.id);
  const by = last?.by === null ? null : row.updatedBy;
  const names = await namesByUser(tx, [by]);
  const change: StaleChange = {
    updatedAt: row.updatedAt.toISOString(),
    updatedByName: names.get(by ?? '') ?? null,
  };
  throw ApiError.stale(change);
}

export interface Change {
  /** The columns the change sets (its stamp and author are added). */
  set: PgUpdateSetSource<typeof appointment>;
  kind: EventKind;
  event: AuditEventName;
  data: EventData;
}

/** The change's stamp: the database's time, after the row's previous one. */
const NEXT_STAMP = sql`greatest(now(), ${appointment.updatedAt} + interval '1 millisecond')`;

/** Who writes: a member, or (A-11a-04) the patient or the system, whom no history row names. */
export type Writer = Pick<RequestScope, 'tenantId' | 'userId' | 'actor'>;

/** Applies one change to the row with its history and audit rows; the row as written. */
export async function applyChange(
  tx: Tx,
  scope: Writer,
  id: string,
  change: Change,
  requestId: string,
): Promise<AppointmentRow> {
  await forgetDay(tx, id, change.set.startsAt);
  const [row] = await tx
    .update(appointment)
    .set({ ...change.set, updatedAt: NEXT_STAMP, updatedBy: scope.userId })
    .where(eq(appointment.id, id))
    .returning();
  if (!row) throw new Error('appointment not changed');
  const by = scope.actor === undefined ? scope.userId : null;
  const data = scope.actor === undefined ? change.data : { ...change.data, actor: scope.actor };
  await tx.insert(appointmentEvent).values({
    tenantId: scope.tenantId,
    appointmentId: row.id,
    kind: change.kind,
    at: row.updatedAt,
    by,
    data,
  });
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: by,
    targetId: row.id,
    event: change.event,
    requestId,
    data,
  });
  return row;
}

/** The cancellation's columns: the reason key, who (of which kind) and when (the change's stamp). */
export const cancelColumns = (
  reason: AppointmentEndReason,
  scope: Pick<Writer, 'userId' | 'actor'>,
) => ({
  status: 'cancelled' as const,
  cancelReason: reason,
  cancelledBy: scope.userId,
  cancelledByKind: scope.actor ?? ('member' as const),
  cancelledAt: NEXT_STAMP,
});

/** `app`: the patient's own word (A-11b-04); a member records one of the others. */
export const confirmColumns = (channel: ConfirmChannel | 'app') => ({
  status: 'confirmed' as const,
  confirmedChannel: channel,
});

const text = (data: EventData, key: string): string | null => {
  const v = data[key];
  return typeof v === 'string' ? v : null;
};
const num = (data: EventData, key: string): number | null => {
  const v = data[key];
  return typeof v === 'number' ? v : null;
};

const onlineSource = (source: string | null): OnlineSource | null =>
  source === 'web' || source === 'app' ? source : null;

function actionOf(kind: EventKind, data: EventData): AppointmentAction {
  if (kind === 'created') return data['overbooked'] === true ? 'overbooked' : 'created';
  return kind;
}

/**
 * The appointment's latest history row: who (null: the system), when and from which device
 * (A-05-09: the change an offline command met).
 */
export async function lastEventOf(
  tx: Tx,
  id: string,
): Promise<{ by: string | null; at: Date; deviceId: string | null } | undefined> {
  const [row] = await tx
    .select({
      by: appointmentEvent.by,
      at: appointmentEvent.at,
      deviceId: appointmentEvent.deviceId,
    })
    .from(appointmentEvent)
    .where(eq(appointmentEvent.appointmentId, id))
    .orderBy(desc(appointmentEvent.at), desc(appointmentEvent.id))
    .limit(1);
  return row;
}

/** A device's own time is shown only when it differs from the server's by more than this. */
const DEVICE_SKEW_MS = 60_000;

/** The appointment's history, newest first (A-05: who or the system, the device and its time). */
async function historyOf(tx: Tx, id: string): Promise<AppointmentHistoryEntry[]> {
  const rows = await tx
    .select()
    .from(appointmentEvent)
    .where(eq(appointmentEvent.appointmentId, id))
    .orderBy(desc(appointmentEvent.at), desc(appointmentEvent.id));
  const names = await namesByUser(
    tx,
    rows.map((r) => r.by),
  );
  const labels = await deviceLabels(
    tx,
    rows.map((r) => r.deviceId),
  );
  const events = rows.map((r): AppointmentHistoryEntry => {
    const skewed =
      r.deviceTime !== null && Math.abs(r.deviceTime.getTime() - r.at.getTime()) > DEVICE_SKEW_MS;
    return {
      at: r.at.toISOString(),
      actorName: r.by === null ? null : (names.get(r.by) ?? null),
      action: actionOf(r.kind, r.data),
      from: text(r.data, 'from'),
      fromQueueNumber: num(r.data, 'fromQueueNumber'),
      queueNumber: num(r.data, 'queueNumber'),
      reason: text(r.data, 'reason') as AppointmentEndReason | null,
      channel: text(r.data, 'channel') as ConfirmChannel | null,
      actorKind: isByPatient(r) ? 'patient' : r.by === null ? 'system' : 'member',
      source: isByPatient(r) ? onlineSource(text(r.data, 'source')) : null,
      deviceLabel: r.deviceId === null ? null : (labels.get(r.deviceId) ?? null),
      deviceTime: skewed ? (r.deviceTime?.toISOString() ?? null) : null,
      ticketNumber: num(r.data, 'ticketNumber'),
    };
  });
  const lines = (await replyLines(tx, id)).map((line) => ({ ...NO_DETAIL, ...line }));
  if (lines.length === 0) return events;
  // Newest first; the events keep their own order.
  return [...events, ...lines.reverse()].sort((a, b) => b.at.localeCompare(a.at));
}

/** A line with nothing but what happened, when and by whom. */
const NO_DETAIL = {
  from: null,
  fromQueueNumber: null,
  queueNumber: null,
  reason: null,
  channel: null,
  source: null,
  deviceLabel: null,
  deviceTime: null,
  ticketNumber: null,
} as const;

/** What the detail adds for the day (A-05 criteria 3, 39): the day's refusal and a late arrival. */
export interface DetailDay {
  dayRefusal: QueueDayRefusal | null;
  lateArrival: { minutes: number } | null;
  /** A-11a-04: what booking online said of it, and the chart its new one looks like. */
  online: AppointmentDetail['online'];
  similar: AppointmentDetail['similar'];
  /** A-05-04: the reader's time, for a waiting patient's expected time. */
  now?: Date;
}

/** The detail of `row` for a member who may see its chart. */
export async function detailOf(
  tx: Tx,
  row: AppointmentRow,
  chart: Omit<DetailChart, 'contactPhone'> & { contactPhone: string | null },
  allowed: AppointmentAllowed,
  clinicPhone: string | null,
  day: DetailDay,
): Promise<AppointmentDetail> {
  const [card] = await cardsOf(tx, [row], day.now ?? null);
  if (!card) throw new Error('appointment card not built');
  const names = await namesByUser(tx, [row.cancelledBy]);
  return {
    ...card,
    patient: { ...chart, noShowCount: card.patient.noShowCount },
    note: row.note,
    cancelReason: row.cancelReason,
    declineReason: row.declineReason,
    online: day.online,
    similar: day.similar,
    cancelledByName: row.cancelledBy ? (names.get(row.cancelledBy) ?? null) : null,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    history: await historyOf(tx, row.id),
    allowed,
    clinicPhone,
    dayRefusal: day.dayRefusal,
    lateArrival: day.lateArrival,
  };
}
