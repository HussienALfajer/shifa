// A branch's today as a reception device keeps it (spec A-05 criterion 21; slice A-05-08): the
// board's card of every shift, today's appointments of every status (the cancelled ones
// with no queue), their charts with the no-show count, and each occurrence's next ticket number.
// Built from the member's reach (A-03-07: "my patients only" leaves out charts they may not see,
// with their appointments), in the caller's transaction. The snapshot and the changes both read
// it, so a device's store after the changes equals a fresh snapshot.
import type {
  OfflineAppointment,
  OfflineCounter,
  OfflinePatient,
  QueueCard,
  QueueEntry,
} from '@shifa/contracts';
import { appointment, type Tx } from '@shifa/db';
import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm';
import {
  lastNumbers,
  noShowCounts,
  notAnAskedMove,
  occurrenceKey,
  waitingApproval,
} from '../appointments/index.ts';
import { optInInvites } from '../messaging/index.ts';
import { queueCharts } from '../patients/index.ts';
import { dayBounds } from '../scheduling/index.ts';
import type { Reach } from './access.ts';
import { ageOn, buildBoard } from './board.ts';
import { type Day, loadDay } from './day.ts';
import type { BranchVoice } from './voice-state.ts';

export interface OfflineDay {
  day: Day;
  /** Every shift's card, not only the one the board shows: an outage may last into the next. */
  cards: QueueCard[];
  /** Every appointment of the day as a queue entry, by id (the cards' entries). */
  entries: Map<string, QueueEntry>;
  appointments: OfflineAppointment[];
  patients: OfflinePatient[];
  counters: OfflineCounter[];
  /** Null while the branch does not call by voice (A-10-03). */
  voice: BranchVoice | null;
}

const iso = (d: Date) => d.toISOString();

/** Today's cancelled appointments of the day's doctors (the board leaves them out). */
async function cancelledOf(tx: Tx, day: Day, reach: Reach) {
  const ids = day.doctors.map((d) => d.memberId);
  if (ids.length === 0) return [];
  const bounds = dayBounds(day.today, day.zone);
  const rows = await tx
    .select()
    .from(appointment)
    .where(
      and(
        inArray(appointment.memberId, ids),
        eq(appointment.branchId, day.branchId),
        eq(appointment.status, 'cancelled'),
        notAnAskedMove,
        gte(appointment.startsAt, bounds.start),
        lt(appointment.startsAt, bounds.end),
      ),
    )
    .orderBy(asc(appointment.startsAt), asc(appointment.id));
  if (!reach.visible) return rows;
  const shown = await reach.visible(rows.map((r) => r.patientId));
  return rows.filter((r) => shown.has(r.patientId));
}

/** The next ticket number of each of today's occurrences of the day's doctors. */
async function countersOf(tx: Tx, day: Day): Promise<OfflineCounter[]> {
  const out: OfflineCounter[] = [];
  for (const doctor of day.doctors) {
    const list = day.occurrences.get(doctor.memberId) ?? [];
    if (list.length === 0) continue;
    const last = await lastNumbers(tx, doctor.memberId, day.branchId, [day.today]);
    for (const o of list) {
      out.push({
        queueId: o.queueId,
        memberId: doctor.memberId,
        nextTicketNumber: (last.get(occurrenceKey(o.date, o.shiftStart)) ?? 0) + 1,
      });
    }
  }
  return out;
}

export async function offlineDay(
  tx: Tx,
  tenantId: string,
  branchId: string,
  reach: Reach,
  now: Date,
): Promise<OfflineDay> {
  const day = await loadDay(tx, tenantId, branchId, reach, now);
  const board = await buildBoard(tx, day);
  const cancelled = await cancelledOf(tx, day, reach);
  const appointments: OfflineAppointment[] = [...day.rows, ...cancelled].map((r) => ({
    id: r.id,
    patientId: r.patientId,
    memberId: r.memberId,
    typeId: r.typeId,
    roomId: r.roomId,
    queueId: r.status === 'cancelled' ? null : (day.queueOf.get(r.id) ?? null),
    startsAt: iso(r.startsAt),
    endsAt: iso(r.endsAt),
    status: r.status,
    source: r.source,
    ticketNumber:
      r.status === 'cancelled'
        ? r.queueNumber
        : (board.entries.get(r.id)?.ticketNumber ?? r.queueNumber),
    updatedAt: iso(r.updatedAt),
    approval: waitingApproval(r),
  }));
  appointments.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id));
  const ids = [...new Set(appointments.map((a) => a.patientId))];
  const charts = await queueCharts(tx, ids);
  const counts = await noShowCounts(tx, ids);
  // As they stand now: a phone that writes to the clinic later is no change of the day (A-09-02).
  const phones = [...charts.values()].map((c) => c.contactPhone);
  const optIn = await optInInvites(tx, tenantId, phones, now);
  const patients: OfflinePatient[] = [];
  for (const id of ids) {
    const chart = charts.get(id);
    if (!chart) continue;
    patients.push({
      id,
      displayName: chart.displayName,
      fileNumber: chart.fileNumber,
      contactPhone: chart.contactPhone,
      sex: chart.sex,
      ageYears: ageOn(chart.birthDate, day.today),
      noShowCount: counts.get(id) ?? 0,
      optIn: optIn(chart.contactPhone),
    });
  }
  patients.sort((a, b) => a.id.localeCompare(b.id));
  return {
    day,
    cards: day.doctors.flatMap((d) =>
      (day.occurrences.get(d.memberId) ?? []).flatMap((o) => board.cards.get(o.queueId) ?? []),
    ),
    entries: board.entries,
    appointments,
    patients,
    counters: await countersOf(tx, day),
    voice: board.voice,
  };
}
