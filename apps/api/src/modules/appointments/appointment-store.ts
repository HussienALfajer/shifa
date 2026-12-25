// The one writer and the reads of appointments (slice A-04-04; A-04-05 adds its changes here). A
// booking is written with its history row (`appointment_event`) and its audit row in the
// caller's transaction; audit data and history hold codes and ids only, never the note or a name.
// Busy ranges are what the exclusion constraints see: active, not overbooked slot bookings, from
// the start to the end + buffer, of a doctor whatever the branch, or of a room. Queue numbers come
// from the occurrence's counter row, created at 1 or moved on by one in the booking's transaction
// (`INSERT … ON CONFLICT DO UPDATE … RETURNING`): concurrent bookings queue on the row, a
// rolled-back booking gives its number back, a cancelled one never.
import type { AppointmentCard } from '@shifa/contracts';
import {
  type AuditEventName,
  appointment,
  appointmentEvent,
  appointmentQueueCounter,
  auditEvent,
  membership,
  type Tx,
} from '@shifa/db';
import { and, desc, eq, gt, gte, inArray, isNull, lt, ne, sql } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { bookedCharts } from '../patients/index.ts';
import { roomRefs, typeRefs } from '../scheduling/index.ts';
import { waitingApproval } from './approval.ts';
import type { Busy } from './free-time.ts';
import { patientMarks } from './patient-answers.ts';
import { expectedByAppointment } from './queue-expected.ts';
import {
  aheadByAppointment,
  entriesByAppointment,
  noShowCounts,
  occurrencesById,
} from './queue-facts.ts';

export type AppointmentRow = typeof appointment.$inferSelect;
export type NewAppointment = typeof appointment.$inferInsert;

export const DOCTOR_EXCLUSION = 'appointment_doctor_excl';
export const ROOM_EXCLUSION = 'appointment_room_excl';
export const APPOINTMENT_KEY = 'appointment_pkey';

/** The appointment `id` of this clinic. */
export async function findAppointment(tx: Tx, id: string): Promise<AppointmentRow | undefined> {
  const [row] = await tx.select().from(appointment).where(eq(appointment.id, id));
  return row;
}

/** Which of these appointments have their patient in the room now (A-07-07). */
export async function appointmentsInRoom(tx: Tx, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await tx
    .select({ id: appointment.id })
    .from(appointment)
    .where(and(inArray(appointment.id, [...ids]), eq(appointment.status, 'in_room')));
  return new Set(rows.map((r) => r.id));
}

/** The patient's appointment in a room of the branch, the last if several (A-07-09). */
export async function appointmentInRoom(
  tx: Tx,
  patientId: string,
  branchId: string,
): Promise<AppointmentRow | undefined> {
  const [row] = await tx
    .select()
    .from(appointment)
    .where(
      and(
        eq(appointment.patientId, patientId),
        eq(appointment.branchId, branchId),
        eq(appointment.status, 'in_room'),
      ),
    )
    .orderBy(desc(appointment.startsAt), desc(appointment.id))
    .limit(1);
  return row;
}

/**
 * Active, not overbooked, slot bookings (what the exclusion constraints hold): a walk-in holds no
 * calendar time (A-05-03, OD-174).
 */
const holdsTime = and(
  ne(appointment.status, 'cancelled'),
  eq(appointment.overbooked, false),
  isNull(appointment.queueNumber),
  ne(appointment.source, 'walk_in'),
);

/** The doctor's busy ranges meeting [from, to), in any branch. */
export async function doctorBusy(
  tx: Tx,
  memberId: string,
  from: Date,
  to: Date,
  moving: string | null = null,
): Promise<Busy[]> {
  const rows = await tx
    .select({ start: appointment.startsAt, end: appointment.bufferUntil })
    .from(appointment)
    .where(
      and(
        eq(appointment.memberId, memberId),
        holdsTime,
        notThe(moving),
        lt(appointment.startsAt, to),
        gt(appointment.bufferUntil, from),
      ),
    );
  return rows;
}

/** Leaves the appointment being moved out (its own range, place or overbooking). */
const notThe = (moving: string | null | undefined) =>
  moving ? ne(appointment.id, moving) : undefined;

/** Each room's busy ranges meeting [from, to), the moved appointment's left out. */
export async function roomBusy(
  tx: Tx,
  roomIds: readonly string[],
  from: Date,
  to: Date,
  moving: string | null = null,
): Promise<Map<string, Busy[]>> {
  const busy = new Map<string, Busy[]>();
  if (roomIds.length === 0) return busy;
  const rows = await tx
    .select({
      roomId: appointment.roomId,
      start: appointment.startsAt,
      end: appointment.bufferUntil,
    })
    .from(appointment)
    .where(
      and(
        inArray(appointment.roomId, [...roomIds]),
        holdsTime,
        notThe(moving),
        lt(appointment.startsAt, to),
        gt(appointment.bufferUntil, from),
      ),
    );
  for (const r of rows) {
    if (r.roomId === null) continue;
    busy.set(r.roomId, [...(busy.get(r.roomId) ?? []), { start: r.start, end: r.end }]);
  }
  return busy;
}

/** A shift occurrence of a doctor in a branch, as counted for overbookings. */
export interface Occurrence {
  date: string;
  startMinute: number;
  start: Date;
  end: Date;
  mode: 'slot' | 'queue';
}

/**
 * Active overbookings in the occurrence (criterion 26): a queue shift's by its date and start, a
 * slot shift's by their start inside it.
 */
export async function overbookedIn(
  tx: Tx,
  memberId: string,
  branchId: string,
  shift: Occurrence,
  moving: string | null = null,
): Promise<number> {
  const where =
    shift.mode === 'queue'
      ? and(
          eq(appointment.queueDate, shift.date),
          eq(appointment.queueShiftStart, shift.startMinute),
        )
      : and(
          isNull(appointment.queueNumber),
          gte(appointment.startsAt, shift.start),
          lt(appointment.startsAt, shift.end),
        );
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(appointment)
    .where(
      and(
        eq(appointment.memberId, memberId),
        eq(appointment.branchId, branchId),
        eq(appointment.overbooked, true),
        ne(appointment.status, 'cancelled'),
        notThe(moving),
        where,
      ),
    );
  return row?.n ?? 0;
}

/**
 * Places taken in a queue occurrence (OD-161): its active, not overbooked bookings, the moved one
 * left out. A cancelled booking frees its place; its number is never given again.
 */
export async function activeInQueue(
  tx: Tx,
  memberId: string,
  branchId: string,
  date: string,
  startMinute: number,
  moving: string | null = null,
): Promise<number> {
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(appointment)
    .where(
      and(
        eq(appointment.memberId, memberId),
        eq(appointment.branchId, branchId),
        eq(appointment.queueDate, date),
        eq(appointment.queueShiftStart, startMinute),
        eq(appointment.overbooked, false),
        ne(appointment.status, 'cancelled'),
        notThe(moving),
      ),
    );
  return row?.n ?? 0;
}

/** Places taken in each queue occurrence of the doctor in the branch on `dates` (OD-161). */
export async function activeByOccurrence(
  tx: Tx,
  memberId: string,
  branchId: string,
  dates: readonly string[],
): Promise<Map<string, number>> {
  if (dates.length === 0) return new Map();
  const rows = await tx
    .select({
      date: appointment.queueDate,
      start: appointment.queueShiftStart,
      n: sql<number>`count(*)::int`,
    })
    .from(appointment)
    .where(
      and(
        eq(appointment.memberId, memberId),
        eq(appointment.branchId, branchId),
        inArray(appointment.queueDate, [...dates]),
        eq(appointment.overbooked, false),
        ne(appointment.status, 'cancelled'),
      ),
    )
    .groupBy(appointment.queueDate, appointment.queueShiftStart);
  return new Map(
    rows.flatMap((r) =>
      r.date === null || r.start === null ? [] : [[occurrenceKey(r.date, r.start), r.n] as const],
    ),
  );
}

const occurrenceKey = (date: string, startMinute: number) => `${date} ${String(startMinute)}`;

export { occurrenceKey };

/** The last number given in each queue occurrence of the doctor in the branch on `dates`. */
export async function lastNumbers(
  tx: Tx,
  memberId: string,
  branchId: string,
  dates: readonly string[],
): Promise<Map<string, number>> {
  if (dates.length === 0) return new Map();
  const rows = await tx
    .select()
    .from(appointmentQueueCounter)
    .where(
      and(
        eq(appointmentQueueCounter.memberId, memberId),
        eq(appointmentQueueCounter.branchId, branchId),
        inArray(appointmentQueueCounter.queueDate, [...dates]),
      ),
    );
  return new Map(rows.map((r) => [occurrenceKey(r.queueDate, r.shiftStart), r.lastNumber]));
}

/**
 * The occurrence's next number: its counter row created at 1 or moved on by one, locked until the
 * booking's transaction ends (a refused booking rolls it back).
 */
export async function takeNumber(
  tx: Tx,
  tenantId: string,
  memberId: string,
  branchId: string,
  date: string,
  startMinute: number,
): Promise<number> {
  const [row] = await tx
    .insert(appointmentQueueCounter)
    .values({
      tenantId,
      memberId,
      branchId,
      queueDate: date,
      shiftStart: startMinute,
      lastNumber: 1,
    })
    .onConflictDoUpdate({
      target: [
        appointmentQueueCounter.tenantId,
        appointmentQueueCounter.memberId,
        appointmentQueueCounter.branchId,
        appointmentQueueCounter.queueDate,
        appointmentQueueCounter.shiftStart,
      ],
      set: { lastNumber: sql`${appointmentQueueCounter.lastNumber} + 1` },
    })
    .returning({ lastNumber: appointmentQueueCounter.lastNumber });
  if (!row) throw new Error('queue counter not written');
  return row.lastNumber;
}

/** Writes the booking, its history row and its audit row (no note, no name). */
export async function insertAppointment(
  tx: Tx,
  scope: RequestScope,
  values: NewAppointment,
  requestId: string,
): Promise<AppointmentRow> {
  const [row] = await tx.insert(appointment).values(values).returning();
  if (!row) throw new Error('appointment not written');
  const data = {
    overbooked: row.overbooked,
    source: row.source,
    ...(row.queueNumber === null ? {} : { queueNumber: row.queueNumber }),
    // A-11a-04: booked by the patient, whom no history row names.
    ...(scope.actor === undefined ? {} : { actor: scope.actor }),
  };
  await tx.insert(appointmentEvent).values({
    tenantId: scope.tenantId,
    appointmentId: row.id,
    kind: 'created',
    at: row.createdAt,
    by: scope.actor === undefined ? scope.userId : null,
    data,
  });
  await audit(tx, scope, 'appointment.created', row.id, requestId, data);
  return row;
}

async function audit(
  tx: Tx,
  scope: RequestScope,
  event: AuditEventName,
  targetId: string,
  requestId: string,
  data: Record<string, string | number | boolean>,
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.actor === undefined ? scope.userId : null,
    targetId,
    event,
    requestId,
    data,
  });
}

/** Members' names by id. */
async function memberNames(tx: Tx, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: membership.id, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r.name]));
}

/** The rows as `AppointmentCard`s, in their order. */
export async function cardsOf(
  tx: Tx,
  rows: readonly AppointmentRow[],
  /** A-05-04: with the reader's time, a waiting patient's `queue.expectedAt` is computed. */
  now: Date | null = null,
): Promise<AppointmentCard[]> {
  const doctors = await memberNames(
    tx,
    rows.map((r) => r.memberId),
  );
  const charts = await bookedCharts(
    tx,
    rows.map((r) => r.patientId),
  );
  const types = await typeRefs(
    tx,
    rows.map((r) => r.typeId),
  );
  const rooms = await roomRefs(
    tx,
    rows.flatMap((r) => (r.roomId ? [r.roomId] : [])),
  );
  const counts = await noShowCounts(
    tx,
    rows.map((r) => r.patientId),
  );
  const [queues, marks] = [await queueOf(tx, rows, now), await patientMarks(tx, rows)];
  return rows.map((r) => {
    const chart = charts.get(r.patientId);
    const type = types.get(r.typeId);
    if (!chart || !type) throw new Error('appointment without its chart or type');
    return {
      id: r.id,
      branchId: r.branchId,
      doctor: { memberId: r.memberId, name: doctors.get(r.memberId) ?? '' },
      patient: { ...chart, noShowCount: counts.get(r.patientId) ?? 0 },
      type,
      room: r.roomId ? (rooms.get(r.roomId) ?? null) : null,
      start: r.startsAt.toISOString(),
      end: r.endsAt.toISOString(),
      queue: queues.get(r.id) ?? null,
      status: r.status,
      overbooked: r.overbooked,
      source: r.source,
      updatedAt: r.updatedAt.toISOString(),
      approval: waitingApproval(r),
      ...marks(r),
    };
  });
}

/**
 * The queue part of each card (A-04 criteria 9, 13; A-05 criterion 7): a queue booking's number,
 * expected time and occurrence, with its arrival and place once it arrived; a slot's ticket number
 * and occurrence once it arrived; else none. A waiting patient's expected time is computed from
 * the doctor's pace and delay when the reader's time is given (A-05-04), else the booking's.
 */
async function queueOf(
  tx: Tx,
  rows: readonly AppointmentRow[],
  now: Date | null,
): Promise<Map<string, NonNullable<AppointmentCard['queue']>>> {
  const entries = await entriesByAppointment(
    tx,
    rows.map((r) => r.id),
  );
  const queueIds = [...entries.values()].map((e) => e.queueId);
  const occurrences = await occurrencesById(tx, queueIds);
  const ahead = await aheadByAppointment(tx, queueIds);
  const expected = now ? await expectedByAppointment(tx, queueIds, now) : new Map<string, Date>();
  const out = new Map<string, NonNullable<AppointmentCard['queue']>>();
  for (const r of rows) {
    const entry = entries.get(r.id);
    const computed = r.status === 'waiting' ? expected.get(r.id) : undefined;
    const place = {
      arrivedAt: entry?.arrivedAt?.toISOString() ?? null,
      ahead: r.status === 'waiting' ? (ahead.get(r.id) ?? null) : null,
    };
    if (r.queueNumber !== null && r.queueExpectedAt !== null) {
      out.set(r.id, {
        number: r.queueNumber,
        expectedAt: (computed ?? r.queueExpectedAt).toISOString(),
        shiftStart: r.startsAt.toISOString(),
        shiftEnd: r.endsAt.toISOString(),
        ...place,
      });
      continue;
    }
    const occurrence = entry ? occurrences.get(entry.queueId) : undefined;
    const ticket = entry?.ticketNumber ?? null;
    if (ticket === null || !occurrence) continue;
    out.set(r.id, {
      number: ticket,
      expectedAt: (computed ?? r.startsAt).toISOString(),
      shiftStart: occurrence.startsAt.toISOString(),
      shiftEnd: occurrence.endsAt.toISOString(),
      ...place,
    });
  }
  return out;
}
