// Expected times (spec A-05 criteria 11, 12; SCH-24, SCH-25; slice A-05-04), here beside the order
// so the appointment's reads (list view, detail) and the queue's (board, walk-in options) share
// them; the queue module re-exports them (queue/expected.ts). Computed on every read, never stored
// as a promise.
// * The doctor's pace: the average room time (in the room to done) of their last 20 visits done
//   in the last 30 days, a visit under a minute not counted (a double press, a call undone).
// * A waiting patient is expected at the base plus the lengths of those ahead (each the pace, else
//   the patient's type duration): the base is now, or the occurrence's start when later, or the
//   end of the visit in the room by the pace when later still; a delay in minutes is added; «بدأ»
//   (the doctor started) counts from now, even before the start.
// The reader orders every arrived entry of each occurrence (charts the member may not see
// included, as `ahead` does), so the times are the same for every reader.
import { QUEUE_CALL_RULES } from '@shifa/contracts';
import { appointment, queueDelay, queueEntry, type Tx } from '@shifa/db';
import { and, desc, eq, gte, inArray, isNotNull } from 'drizzle-orm';
import { typeRefs } from '../scheduling/index.ts';
import {
  entriesByAppointment,
  frozenRule,
  occurrenceItems,
  occurrencesById,
} from './queue-facts.ts';
import { orderQueue, ruleFor } from './queue-order.ts';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

export interface DoneVisit {
  inRoomSince: Date;
  doneAt: Date;
}

/** The average room time in minutes of the last 20 visits done in 30 days, or null. */
export function paceMinutes(visits: readonly DoneVisit[], now: Date): number | null {
  const from = now.getTime() - QUEUE_CALL_RULES.paceDays * DAY;
  const recent = visits
    .filter(
      (v) =>
        v.doneAt.getTime() >= from &&
        v.doneAt.getTime() <= now.getTime() &&
        v.doneAt.getTime() - v.inRoomSince.getTime() >= MIN,
    )
    .sort((a, b) => b.doneAt.getTime() - a.doneAt.getTime())
    .slice(0, QUEUE_CALL_RULES.paceVisits);
  if (recent.length === 0) return null;
  const total = recent.reduce((sum, v) => sum + (v.doneAt.getTime() - v.inRoomSince.getTime()), 0);
  return total / recent.length / MIN;
}

/** One visit's expected length: the doctor's pace, else the type's duration. */
export function visitMinutes(pace: number | null, typeMinutes: number): number {
  return pace ?? typeMinutes;
}

export interface ExpectedDelay {
  minutes: number | null;
  started: boolean;
}

export interface ExpectedInput {
  now: Date;
  /** The occurrence's start. */
  start: Date;
  delay: ExpectedDelay | null;
  /** The visit in the room: since when and its expected length. */
  inRoom: { since: Date; minutes: number } | null;
  /** The waiting in order, each with its expected length. */
  waiting: readonly { id: string; minutes: number }[];
}

/** Each waiting patient's expected time, by id. */
export function expectedTimes(input: ExpectedInput): Map<string, Date> {
  const now = input.now.getTime();
  const started = input.delay?.started === true;
  let base = started ? now : Math.max(now, input.start.getTime());
  if (input.inRoom) {
    base = Math.max(base, input.inRoom.since.getTime() + input.inRoom.minutes * MIN);
  }
  base += (input.delay?.minutes ?? 0) * MIN;
  const out = new Map<string, Date>();
  for (const w of input.waiting) {
    out.set(w.id, new Date(Math.round(base)));
    base += w.minutes * MIN;
  }
  return out;
}

/** Each doctor's pace (minutes) at `now`, or null without a visit (any branch). */
export async function pacesByMember(
  tx: Tx,
  memberIds: readonly string[],
  now: Date,
): Promise<Map<string, number | null>> {
  const ids = [...new Set(memberIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({
      memberId: appointment.memberId,
      inRoomSince: queueEntry.inRoomSince,
      doneAt: queueEntry.doneAt,
    })
    .from(queueEntry)
    .innerJoin(
      appointment,
      and(
        eq(appointment.tenantId, queueEntry.tenantId),
        eq(appointment.id, queueEntry.appointmentId),
      ),
    )
    .where(
      and(
        inArray(appointment.memberId, ids),
        eq(appointment.status, 'done'),
        isNotNull(queueEntry.inRoomSince),
        gte(queueEntry.doneAt, new Date(now.getTime() - QUEUE_CALL_RULES.paceDays * DAY)),
      ),
    );
  const visits = new Map<string, DoneVisit[]>();
  for (const r of rows) {
    if (!r.inRoomSince || !r.doneAt) continue;
    visits.set(r.memberId, [
      ...(visits.get(r.memberId) ?? []),
      { inRoomSince: r.inRoomSince, doneAt: r.doneAt },
    ]);
  }
  return new Map(ids.map((id) => [id, paceMinutes(visits.get(id) ?? [], now)]));
}

/** Each occurrence's delay now (its newest row unless cleared). */
export async function delaysByQueue(
  tx: Tx,
  queueIds: readonly string[],
): Promise<Map<string, ExpectedDelay>> {
  const ids = [...new Set(queueIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .selectDistinctOn([queueDelay.queueId])
    .from(queueDelay)
    .where(inArray(queueDelay.queueId, ids))
    .orderBy(queueDelay.queueId, desc(queueDelay.at));
  const out = new Map<string, ExpectedDelay>();
  for (const r of rows) {
    if (r.kind === 'cleared') continue;
    out.set(r.queueId, { minutes: r.minutes, started: r.kind === 'started' });
  }
  return out;
}

/** Each waiting appointment's expected time in these occurrences, at `now`. */
export async function expectedByAppointment(
  tx: Tx,
  queueIds: readonly string[],
  now: Date,
): Promise<Map<string, Date>> {
  const items = await occurrenceItems(tx, queueIds);
  if (items.size === 0) return new Map();
  const occurrences = await occurrencesById(tx, [...items.keys()]);
  const delays = await delaysByQueue(tx, [...items.keys()]);
  const ids = [...items.values()].flat().map((i) => i.item.id);
  const rows = await tx
    .select({
      ...{ id: appointment.id, typeId: appointment.typeId, memberId: appointment.memberId },
      durationMinutes: appointment.durationMinutes,
    })
    .from(appointment)
    .where(inArray(appointment.id, ids));
  const of = new Map(rows.map((r) => [r.id, r]));
  const types = await typeRefs(
    tx,
    rows.map((r) => r.typeId),
  );
  const paces = await pacesByMember(
    tx,
    rows.map((r) => r.memberId),
    now,
  );
  const inRoomIds = [...items.values()]
    .flat()
    .filter((i) => i.status === 'in_room')
    .map((i) => i.item.id);
  const entries = await entriesByAppointment(tx, inRoomIds);
  const out = new Map<string, Date>();
  for (const [queueId, list] of items) {
    const occurrence = occurrences.get(queueId);
    if (!occurrence) continue;
    // A queue booking (a number, no slot) makes a queue shift: called by number (criterion 6).
    const queue = list.some((l) => !l.item.walkIn && l.item.slotStart === null);
    const ordered = orderQueue(
      list.map((l) => l.item),
      ruleFor(frozenRule(occurrence), queue ? 'queue' : 'slot'),
    );
    const pace = paces.get(occurrence.memberId) ?? null;
    const length = (id: string) => {
      const row = of.get(id);
      const usual = types.get(row?.typeId ?? '')?.durationMinutes ?? 0;
      // Booked for longer or shorter than usual: the pace says nothing of it.
      return row?.durationMinutes ?? visitMinutes(pace, usual);
    };
    const inRoom = list.find((l) => l.status === 'in_room')?.item;
    const since = inRoom ? entries.get(inRoom.id)?.inRoomSince : null;
    const times = expectedTimes({
      now,
      start: occurrence.startsAt,
      delay: delays.get(queueId) ?? null,
      inRoom: inRoom && since ? { since, minutes: length(inRoom.id) } : null,
      waiting: ordered.map((e) => ({ id: e.id, minutes: length(e.id) })),
    });
    for (const [id, at] of times) out.set(id, at);
  }
  return out;
}
