// What the appointment's reads know of the queue (spec A-05 criteria 2, 7, 13, 39; slice A-05-02):
// each chart's no-show count (counted from its appointments, so a merge, which moves the
// appointments, moves the count), each appointment's queue entry, the occurrences they sit in,
// how many wait before each waiting patient, the labels of devices, and the shift occurrence of an
// appointment. The queue module writes the rows (queue/queue-store.ts); these are reads only, in
// the caller's transaction (RLS).
import type { AppointmentStatus } from '@shifa/contracts';
import { appointment, memberDevice, queueEntry, queueOccurrence, type Tx } from '@shifa/db';
import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { shiftsOf, wallClockOf } from '../scheduling/index.ts';
import type { AppointmentRow } from './appointment-store.ts';
import {
  DEFAULT_RULE,
  orderQueue,
  type QueueItem,
  ruleFor,
  type SavedRule,
} from './queue-order.ts';

export type QueueEntryRow = typeof queueEntry.$inferSelect;
export type QueueOccurrenceRow = typeof queueOccurrence.$inferSelect;

/** Each chart's no-shows in the clinic (criterion 13). */
export async function noShowCounts(
  tx: Tx,
  patientIds: readonly string[],
): Promise<Map<string, number>> {
  const ids = [...new Set(patientIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: appointment.patientId, n: sql<number>`count(*)::int` })
    .from(appointment)
    .where(and(inArray(appointment.patientId, ids), eq(appointment.status, 'no_show')))
    .groupBy(appointment.patientId);
  return new Map(rows.map((r) => [r.id, r.n]));
}

/** The queue entries of these appointments. */
export async function entriesByAppointment(
  tx: Tx,
  appointmentIds: readonly string[],
): Promise<Map<string, QueueEntryRow>> {
  const ids = [...new Set(appointmentIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx.select().from(queueEntry).where(inArray(queueEntry.appointmentId, ids));
  return new Map(rows.map((r) => [r.appointmentId, r]));
}

/** The occurrences by queue id. */
export async function occurrencesById(
  tx: Tx,
  queueIds: readonly string[],
): Promise<Map<string, QueueOccurrenceRow>> {
  const ids = [...new Set(queueIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx.select().from(queueOccurrence).where(inArray(queueOccurrence.id, ids));
  return new Map(rows.map((r) => [r.id, r]));
}

/** What an appointment's place in the order is made of. */
export type ItemSource = Pick<
  AppointmentRow,
  'id' | 'status' | 'queueNumber' | 'startsAt' | 'source'
>;

/**
 * An appointment as an item of its occurrence's order (A-05-03), or null before it arrived: a
 * walk-in holds no slot (OD-174), a queue booking its number.
 */
export function queueItemOf(row: ItemSource, entry: QueueEntryRow | undefined): QueueItem | null {
  if (!entry?.arrivedAt) return null;
  const walkIn = row.source === 'walk_in';
  return {
    id: row.id,
    waiting: row.status === 'waiting',
    ticketNumber: row.queueNumber ?? entry.ticketNumber,
    slotStart: row.queueNumber === null && !walkIn ? row.startsAt : null,
    arrivedAt: entry.arrivedAt,
    walkIn,
    emergencyAt: entry.emergencyAt,
    placedAfter: entry.placedAfter,
    manualAfter: entry.manualAfter,
    manualAt: entry.manualAt,
  };
}

/** The rule an occurrence row froze, or the default before one was frozen. */
export function frozenRule(row: QueueOccurrenceRow | undefined): SavedRule {
  return row?.walkInRule && row.walkInN !== null
    ? { rule: row.walkInRule, n: row.walkInN }
    : DEFAULT_RULE;
}

/** An arrived appointment as its occurrence's order sees it. */
export interface OccurrenceItem {
  item: QueueItem;
  status: AppointmentStatus;
  patientId: string;
}

/** Each arrived appointment of these occurrences as an order item, with its status, by queue. */
export async function occurrenceItems(
  tx: Tx,
  queueIds: readonly string[],
): Promise<Map<string, OccurrenceItem[]>> {
  const ids = [...new Set(queueIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ entry: queueEntry, row: appointment })
    .from(queueEntry)
    .innerJoin(
      appointment,
      and(
        eq(appointment.tenantId, queueEntry.tenantId),
        eq(appointment.id, queueEntry.appointmentId),
      ),
    )
    .where(and(inArray(queueEntry.queueId, ids), isNotNull(queueEntry.arrivedAt)));
  const out = new Map<string, OccurrenceItem[]>();
  for (const { entry, row } of rows) {
    const item = queueItemOf(row, entry);
    if (!item) continue;
    const one = { item, status: row.status, patientId: row.patientId };
    out.set(entry.queueId, [...(out.get(entry.queueId) ?? []), one]);
  }
  return out;
}

/** For each waiting appointment of these queues, how many wait before it (the order, A-05-03). */
export async function aheadByAppointment(
  tx: Tx,
  queueIds: readonly string[],
): Promise<Map<string, number>> {
  const items = await occurrenceItems(tx, queueIds);
  const occurrences = await occurrencesById(tx, [...items.keys()]);
  const ahead = new Map<string, number>();
  for (const [queueId, list] of items) {
    // A queue booking (a number, no slot) makes a queue shift: called by number (criterion 6).
    const queue = list.some((l) => !l.item.walkIn && l.item.slotStart === null);
    const ordered = orderQueue(
      list.map((l) => l.item),
      ruleFor(frozenRule(occurrences.get(queueId)), queue ? 'queue' : 'slot'),
    );
    ordered.forEach((e, i) => {
      ahead.set(e.id, i);
    });
  }
  return ahead;
}

/** The labels of these devices. */
export async function deviceLabels(
  tx: Tx,
  deviceIds: readonly (string | null)[],
): Promise<Map<string, string>> {
  const ids = [...new Set(deviceIds.filter((id): id is string => id !== null))];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: memberDevice.id, label: memberDevice.label })
    .from(memberDevice)
    .where(inArray(memberDevice.id, ids));
  return new Map(rows.map((r) => [r.id, r.label]));
}

/** A doctor's shift occurrence in a branch: its date, start minute, instants and mode. */
export interface ShiftOccurrence {
  date: string;
  shiftStart: number;
  start: Date;
  end: Date;
  mode: 'slot' | 'queue';
  capacity: number | null;
}

/**
 * The occurrence an appointment belongs to: a queue booking's own (its date, shift start and
 * instants); a slot's, the doctor's shift that day holding its start (else the one before it,
 * else the slot itself, for a booking left outside the hours).
 */
export async function occurrenceOfAppointment(
  tx: Tx,
  row: AppointmentRow,
  zone: string,
  shifts?: (date: string) => Promise<ShiftOccurrence[]>,
): Promise<ShiftOccurrence> {
  if (row.queueDate !== null && row.queueShiftStart !== null) {
    return {
      date: row.queueDate,
      shiftStart: row.queueShiftStart,
      start: row.startsAt,
      end: row.endsAt,
      mode: 'queue',
      capacity: null,
    };
  }
  const wall = wallClockOf(row.startsAt, zone);
  const list = shifts
    ? await shifts(wall.date)
    : (await shiftsOf(tx, row.memberId, row.branchId, zone, [wall.date])).map((s) => ({
        date: s.date,
        shiftStart: s.startMinute,
        start: s.start,
        end: s.end,
        mode: s.mode,
        capacity: s.capacity,
      }));
  const at = row.startsAt.getTime();
  const holding = list.find((s) => s.start.getTime() <= at && at < s.end.getTime());
  const before = list.filter((s) => s.start.getTime() <= at).at(-1);
  const found = holding ?? before;
  if (found) return found;
  return {
    date: wall.date,
    shiftStart: Number(wall.time.slice(0, 2)) * 60 + Number(wall.time.slice(3, 5)),
    start: row.startsAt,
    end: row.endsAt,
    mode: 'slot',
    capacity: null,
  };
}
