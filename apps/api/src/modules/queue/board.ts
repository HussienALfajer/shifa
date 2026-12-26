// «الدور اليوم» built from a branch's day (spec A-05 criteria 1, 5, 7, 13, 31, 32; slice A-05-02;
// the screen contract's `QueueEntry` and `QueueCard`): each appointment as a queue entry (ticket
// number, status, chart with age and no-show count, arrival, place, marks), and a card per doctor
// with an occurrence today: the current one (until its end + 1 h), else the next, else the last;
// its waiting in the server's order, the not-yet-arrived, the no-shows, the counts and the next
// occurrence. A-05-04 fills the calls, room, delay and expected times (call-facts.ts).
import type { QueueCard, QueueEntry, QueueMark, QueueSummary } from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import {
  type AppointmentRow,
  DEFAULT_RULE,
  noShowCounts,
  noShowDueAt,
  type Ordered,
  occurrenceItems,
  orderQueue,
  patientMarks,
  type QueueEntryRow,
  queueItemOf,
  waitingApproval,
} from '../appointments/index.ts';
import { queueCharts } from '../patients/index.ts';
import { typeRefs } from '../scheduling/index.ts';
import { fillCalls } from './call-facts.ts';
import type { Day, DayOccurrence } from './day.ts';
import { occurrenceRules } from './queue-store.ts';
import type { BranchVoice } from './voice-state.ts';

const NOT_ARRIVED_SHOWN = 5;

/** An occurrence's waiting in order, with the marks the order gives. */
interface Order {
  /** The waiting the member sees, in order. */
  ids: string[];
  /** Each waiting entry's place among all the occurrence's waiting (`ahead`). */
  rank: Map<string, number>;
  late: Set<string>;
  passed: Set<string>;
  manual: Set<string>;
}

export interface Board {
  /** Every appointment of the day as an entry, by id. */
  entries: Map<string, QueueEntry>;
  /** Each occurrence's card, by queue id. */
  cards: Map<string, QueueCard>;
  /** The card shown per doctor, in the doctors' order. */
  shown: QueueCard[];
  summary: QueueSummary;
  /** Null while the branch does not call by voice (A-10-03). */
  voice: BranchVoice | null;
}

/** Whole years between `birthDate` and `today`. */
export function ageOn(birthDate: string, today: string): number {
  const [by = 0, bm = 0, bd = 0] = birthDate.split('-').map(Number);
  const [ty = 0, tm = 0, td = 0] = today.split('-').map(Number);
  return Math.max(0, ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0));
}

const iso = (d: Date | null | undefined) => d?.toISOString() ?? null;

/**
 * The occurrence a card shows: the first that still holds patients waiting or in the room (they
 * must stay callable whatever the hour; review B2), else the first until its automatic no-show
 * (end + 1 h), else the last. Without patients there, the card moves on at end + 1 h.
 */
function shownOccurrence(
  list: readonly DayOccurrence[],
  now: Date,
  active: ReadonlySet<string>,
): DayOccurrence | undefined {
  return (
    list.find((o) => active.has(o.queueId)) ??
    list.find((o) => now.getTime() < noShowDueAt(o.end).getTime()) ??
    list.at(-1)
  );
}

export async function buildBoard(tx: Tx, day: Day): Promise<Board> {
  const queueEntries = day.entries;
  const charts = await queueCharts(
    tx,
    day.rows.map((r) => r.patientId),
  );
  const counts = await noShowCounts(
    tx,
    day.rows.map((r) => r.patientId),
  );
  const types = await typeRefs(
    tx,
    day.rows.map((r) => r.typeId),
  );
  const marksOf = await patientMarks(tx, day.rows);
  const occurrences = [...day.occurrences.values()].flat();
  const byQueue = new Map<string, AppointmentRow[]>();
  for (const r of day.rows) {
    const q = day.queueOf.get(r.id) ?? '';
    byQueue.set(q, [...(byQueue.get(q) ?? []), r]);
  }
  const rules = await occurrenceRules(tx, day.branchId, occurrences);
  const versions = new Map([...rules].map(([id, r]) => [id, r.version]));

  const entries = new Map<string, QueueEntry>();
  const order = new Map<string, Order>();
  // The order is made of every entry of the occurrence, charts the member may not see included
  // (their places anchor others); the card then lists only the rows the member sees (review 5).
  const every = await occurrenceItems(tx, [...byQueue.keys()]);
  for (const [queueId, rows] of byQueue) {
    const seen = new Set(rows.map((r) => r.id));
    const stored = (every.get(queueId) ?? []).map((i) => i.item);
    const items = [
      ...stored,
      ...rows.flatMap((r) =>
        stored.some((s) => s.id === r.id) ? [] : (queueItemOf(r, queueEntries.get(r.id)) ?? []),
      ),
    ];
    const ordered = orderQueue(items, rules.get(queueId)?.rule ?? DEFAULT_RULE);
    const marked = (pick: (e: Ordered) => boolean) =>
      new Set(ordered.filter(pick).map((e) => e.id));
    order.set(queueId, {
      ids: ordered.map((e) => e.id).filter((id) => seen.has(id)),
      rank: new Map(ordered.map((e, i) => [e.id, i])),
      late: marked((e) => e.late),
      passed: marked((e) => e.passedNumber),
      manual: marked((e) => e.manualOrder),
    });
  }
  const occurrenceOf = new Map(occurrences.map((o) => [o.queueId, o]));
  for (const r of day.rows) {
    const entry = queueEntries.get(r.id);
    const chart = charts.get(r.patientId);
    const type = types.get(r.typeId);
    if (!chart || !type) throw new Error('appointment without its chart or type');
    const queueId = day.queueOf.get(r.id) ?? '';
    const place = order.get(queueId);
    const index = place?.rank.get(r.id) ?? -1;
    const ticket = ticketOf(r, entry);
    const capacity = occurrenceOf.get(queueId)?.capacity ?? null;
    const marks: QueueMark[] = [];
    if (entry?.emergencyReason) marks.push('emergency');
    if (r.source === 'walk_in') marks.push('walk_in');
    if (place?.late.has(r.id)) marks.push('late_arrival');
    if (place?.passed.has(r.id)) marks.push('passed_number');
    if (place?.manual.has(r.id)) marks.push('manual_order');
    if (
      r.queueNumber !== null &&
      (r.overbooked || (capacity !== null && r.queueNumber > capacity))
    ) {
      marks.push('over_capacity');
    }
    entries.set(r.id, {
      appointmentId: r.id,
      ticketNumber: ticket,
      status: r.status,
      source: r.source,
      patient: {
        id: chart.id,
        displayName: chart.displayName,
        fileNumber: chart.fileNumber,
        ageYears: ageOn(chart.birthDate, day.today),
        noShowCount: counts.get(r.patientId) ?? 0,
      },
      type: { id: type.id, name: type.name },
      // A walk-in holds no slot (OD-174); a queue booking has its number instead.
      slotStart: r.queueNumber === null && r.source !== 'walk_in' ? r.startsAt.toISOString() : null,
      arrivedAt: iso(entry?.arrivedAt),
      arrivedBy: entry?.arrivedAt ? (entry.arrivedBy ?? 'staff') : null,
      calledAt: null,
      inRoomSince: null,
      expectedAt: null,
      ahead: r.status === 'waiting' && index >= 0 ? index : null,
      marks,
      emergencyReason: entry?.emergencyReason ?? null,
      recallCount: 0,
      noShowBy: r.status === 'no_show' ? (entry?.noShowBy ?? null) : null,
      noShowAt: r.status === 'no_show' ? iso(entry?.noShowAt) : null,
      approval: waitingApproval(r),
      ...marksOf(r),
    });
  }

  const cards = new Map<string, QueueCard>();
  const shown: QueueCard[] = [];
  const active = new Set(
    day.rows
      .filter((r) => r.status === 'waiting' || r.status === 'in_room')
      .map((r) => day.queueOf.get(r.id) ?? ''),
  );
  for (const doctor of day.doctors) {
    const list = day.occurrences.get(doctor.memberId) ?? [];
    list.forEach((o, i) => {
      const rows = byQueue.get(o.queueId) ?? [];
      const next = list[i + 1];
      cards.set(o.queueId, cardOf(day, doctor, o, rows, entries, order, versions, next, byQueue));
    });
    const chosen = shownOccurrence(list, day.now, active);
    const card = chosen ? cards.get(chosen.queueId) : undefined;
    if (card) shown.push(card);
  }
  const all = [...entries.values()];
  const board: Board = {
    entries,
    cards,
    shown,
    summary: {
      waiting: all.filter((e) => e.status === 'waiting').length,
      inRoom: all.filter((e) => e.status === 'in_room').length,
      done: all.filter((e) => e.status === 'done').length,
      noShow: all.filter((e) => e.status === 'no_show').length,
      avgWaitMinutes: null,
    },
    voice: null,
  };
  // A-05-04: the room, the delay, the last call, expected times and the average wait.
  await fillCalls(tx, day, board);
  return board;
}

/** The ticket number: a queue booking's number, else the one taken at arrival. */
function ticketOf(row: AppointmentRow, entry: QueueEntryRow | undefined): number | null {
  return row.queueNumber ?? entry?.ticketNumber ?? null;
}

function cardOf(
  day: Day,
  doctor: { memberId: string; name: string },
  o: DayOccurrence,
  rows: readonly AppointmentRow[],
  entries: ReadonlyMap<string, QueueEntry>,
  order: ReadonlyMap<string, { ids: string[] }>,
  versions: ReadonlyMap<string, number>,
  next: DayOccurrence | undefined,
  byQueue: ReadonlyMap<string, AppointmentRow[]>,
): QueueCard {
  const of = (r: AppointmentRow) => {
    const e = entries.get(r.id);
    if (!e) throw new Error('queue entry not built');
    return e;
  };
  const waiting = (order.get(o.queueId)?.ids ?? []).map((id) => {
    const e = entries.get(id);
    if (!e) throw new Error('queue entry not built');
    return e;
  });
  const notArrived = rows
    .filter((r) => r.status === 'booked' || r.status === 'confirmed')
    .sort(
      (a, b) =>
        (a.queueNumber ?? 0) - (b.queueNumber ?? 0) || a.startsAt.getTime() - b.startsAt.getTime(),
    )
    .map(of);
  const exits = rows.filter((r) => r.status === 'no_show').map(of);
  const inRoom = rows.find((r) => r.status === 'in_room');
  const now = day.now.getTime();
  // In a leave inside the shift the card says when the doctor is back, as before a shift.
  const isThere = o.hours.some((h) => h.start <= day.now && day.now < h.end);
  const back = isThere ? undefined : o.hours.find((h) => h.start > day.now);
  const start = (back ?? o).start.getTime();
  return {
    queueId: o.queueId,
    doctor,
    occurrence: {
      date: o.date,
      start: new Date(start).toISOString(),
      end: o.end.toISOString(),
      mode: o.mode,
      capacity: o.mode === 'queue' ? o.capacity : null,
      taken: rows.filter((r) => (entries.get(r.id)?.ticketNumber ?? null) !== null).length,
    },
    room: null,
    state: now < start ? 'before' : now < o.end.getTime() ? 'live' : 'ended',
    delay: null,
    inRoom: inRoom ? of(inRoom) : null,
    waiting,
    notArrived: notArrived.slice(0, NOT_ARRIVED_SHOWN),
    notArrivedCount: notArrived.length,
    exits,
    counts: {
      waiting: waiting.length,
      done: rows.filter((r) => r.status === 'done').length,
      noShow: exits.length,
    },
    lastCall: null,
    nextOccurrence: next
      ? {
          start: next.start.toISOString(),
          end: next.end.toISOString(),
          mode: next.mode,
          bookedCount: (byQueue.get(next.queueId) ?? []).length,
        }
      : null,
    autoNoShowAt: noShowDueAt(o.end).toISOString(),
    version: versions.get(o.queueId) ?? 0,
  };
}
