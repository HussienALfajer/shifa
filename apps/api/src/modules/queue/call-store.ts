// The calls' rows (spec A-05 criteria 9–12, 30; slice A-05-04), beside queue-store.ts, the one
// writer of the queue: an entry into the room (called now, or reopened) and out of it (done, back
// to waiting), the recalls, each call and recall (`queue_call`, its time strictly after the
// occurrence's last, so calls keep the order they were made in), an undo marked on its call, the
// occurrence's delays (`queue_delay`, append-only) and a doctor's room for a day
// (`queue_doctor_room`); and their reads for the cards: the last call, the delay now, the room of
// the day and the default room (a doctor's pace is the appointments module's reader).
import { VOICE_SOUND_RULES } from '@shifa/contracts';
import {
  queueCall,
  queueDelay,
  queueDoctorRoom,
  queueEntry,
  queueSetting,
  type Tx,
} from '@shifa/db';
import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import type { QueueActor } from '../appointments/index.ts';
import { turnNews } from '../realtime/index.ts';
import type { DayOccurrence } from './day.ts';
import { commandMadeAt } from './queue-store.ts';
import { signalBranchCall } from './screens-store.ts';
import { loadVoice, speakersOf } from './voice-state.ts';

export type CallRow = typeof queueCall.$inferSelect;
export type DelayRow = typeof queueDelay.$inferSelect;

const touched = (actor: QueueActor) => ({
  deviceId: actor.deviceId,
  updatedBy: actor.userId,
  updatedAt: sql`now()`,
});

/** Into the room: called now (`called`), or back in (a reopen, the undo of «التالي»). */
export async function writeInRoom(
  tx: Tx,
  actor: QueueActor,
  appointmentId: string,
  how: 'called' | 'reopened' | 'restored',
): Promise<void> {
  const set =
    how === 'called'
      ? { calledAt: actor.at, inRoomSince: actor.at, doneAt: null, recallCount: 0 }
      : how === 'reopened'
        ? { inRoomSince: actor.at, doneAt: null }
        : { doneAt: null };
  await tx
    .update(queueEntry)
    .set({ ...set, ...touched(actor) })
    .where(eq(queueEntry.appointmentId, appointmentId));
}

/** Out of the room: done (its visit's end), or back to waiting. */
export async function writeOutOfRoom(
  tx: Tx,
  actor: QueueActor,
  appointmentId: string,
  to: 'done' | 'waiting',
): Promise<void> {
  const set =
    to === 'done'
      ? { doneAt: actor.at }
      : { calledAt: null, inRoomSince: null, doneAt: null, recallCount: 0 };
  await tx
    .update(queueEntry)
    .set({ ...set, ...touched(actor) })
    .where(eq(queueEntry.appointmentId, appointmentId));
  // The patient's app takes «تفضّل» away (A-11b-04).
  await turnNews(tx, { tenantId: actor.tenantId, kind: 'turn_over', appointmentId, now: actor.at });
}

/** One more recall of the patient in the room; the count now. */
export async function writeRecall(
  tx: Tx,
  actor: QueueActor,
  appointmentId: string,
): Promise<number> {
  const [row] = await tx
    .update(queueEntry)
    .set({ recallCount: sql`${queueEntry.recallCount} + 1`, ...touched(actor) })
    .where(eq(queueEntry.appointmentId, appointmentId))
    .returning({ n: queueEntry.recallCount });
  return row?.n ?? 0;
}

export interface NewCall {
  id: string;
  queueId: string;
  appointmentId: string;
  ticketNumber: number;
  roomId: string | null;
  kind: 'call' | 'recall';
  doneAppointmentId: string | null;
  versionAfter: number;
}

/** Whose queue a call is of, and when a device without internet made it (null: just now). */
export interface CallOrigin {
  occurrence: Pick<DayOccurrence, 'branchId' | 'memberId'>;
  madeAt: Date | null;
}

const STALE_MS = VOICE_SOUND_RULES.staleCallSeconds * 1000;

/** What a call owes the hall as it is made (A-10-03; `QUEUE_CALL_VOICE`). */
async function voiceOf(tx: Tx, at: Date, roomId: string | null, origin: CallOrigin) {
  const { occurrence, madeAt } = origin;
  if (madeAt && at.getTime() - madeAt.getTime() > STALE_MS) return 'late';
  const voice = await loadVoice(tx, occurrence.branchId, at);
  const to = { memberId: occurrence.memberId, roomId };
  return voice && speakersOf(voice, to).length > 0 ? 'due' : 'none';
}

/** A call or recall, at the actor's time or just after the occurrence's last call. */
export async function insertCall(
  tx: Tx,
  actor: QueueActor,
  call: NewCall,
  origin: CallOrigin,
): Promise<CallRow> {
  if (actor.userId === null) throw new Error('a call needs a member');
  const at = sql<Date>`greatest(${actor.at.toISOString()}::timestamptz, (select max(${queueCall.at}) + interval '1 millisecond' from ${queueCall} where ${queueCall.queueId} = ${call.queueId}))`;
  const [row] = await tx
    .insert(queueCall)
    .values({
      tenantId: actor.tenantId,
      ...call,
      at,
      calledBy: actor.userId,
      deviceId: actor.deviceId,
      voice: await voiceOf(tx, actor.at, call.roomId, origin),
    })
    .returning();
  if (!row) throw new Error('call not written');
  // A-05-06: every paired screen of the branch flashes the call once.
  await signalBranchCall(tx, actor.tenantId, origin.occurrence.branchId, row.id);
  // A-11b-04: the patient's phones say it too, unless a device without internet made it long ago.
  if (row.voice !== 'late') {
    const { tenantId, at: now } = actor;
    const { appointmentId } = call;
    await turnNews(tx, { tenantId, kind: 'turn_called', appointmentId, now });
  }
  return row;
}

export async function callById(tx: Tx, id: string): Promise<CallRow | undefined> {
  const [row] = await tx.select().from(queueCall).where(eq(queueCall.id, id));
  return row;
}

/** The latest call (not undone) of an appointment into the room (A-05-09: who took it first). */
export async function lastCallOf(tx: Tx, appointmentId: string): Promise<CallRow | undefined> {
  const [row] = await tx
    .select()
    .from(queueCall)
    .where(
      and(
        eq(queueCall.appointmentId, appointmentId),
        eq(queueCall.kind, 'call'),
        isNull(queueCall.undoneAt),
      ),
    )
    .orderBy(desc(queueCall.at))
    .limit(1);
  return row;
}

export async function markUndone(tx: Tx, id: string, at: Date): Promise<void> {
  await tx.update(queueCall).set({ undoneAt: at }).where(eq(queueCall.id, id));
}

/** Each occurrence's last call or recall not undone. */
export async function lastCalls(
  tx: Tx,
  queueIds: readonly string[],
  kind?: 'call',
): Promise<Map<string, CallRow>> {
  const ids = [...new Set(queueIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .selectDistinctOn([queueCall.queueId])
    .from(queueCall)
    .where(
      and(
        inArray(queueCall.queueId, ids),
        isNull(queueCall.undoneAt),
        kind ? eq(queueCall.kind, kind) : undefined,
      ),
    )
    .orderBy(queueCall.queueId, desc(queueCall.at));
  return new Map(rows.map((r) => [r.queueId, r]));
}

export interface NewDelay {
  queueId: string;
  kind: 'minutes' | 'started' | 'cleared';
  minutes: number | null;
  reason: DelayRow['reason'];
}

/** Writes the delay; its id. */
export async function insertDelay(tx: Tx, actor: QueueActor, delay: NewDelay): Promise<string> {
  if (actor.userId === null) throw new Error('a delay needs a member');
  const at = sql<Date>`greatest(${actor.at.toISOString()}::timestamptz, (select max(${queueDelay.at}) + interval '1 millisecond' from ${queueDelay} where ${queueDelay.queueId} = ${delay.queueId}))`;
  const [row] = await tx
    .insert(queueDelay)
    .values({
      tenantId: actor.tenantId,
      ...delay,
      recordedBy: actor.userId,
      deviceId: actor.deviceId,
      at,
    })
    .returning({ id: queueDelay.id });
  if (!row) throw new Error('delay not written');
  return row.id;
}

/** Each occurrence's newest delay row (a `cleared` one means none). */
export async function latestDelays(
  tx: Tx,
  queueIds: readonly string[],
): Promise<Map<string, DelayRow>> {
  const ids = [...new Set(queueIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .selectDistinctOn([queueDelay.queueId])
    .from(queueDelay)
    .where(inArray(queueDelay.queueId, ids))
    .orderBy(queueDelay.queueId, desc(queueDelay.at));
  return new Map(rows.map((r) => [r.queueId, r]));
}

/** Sets (or clears, `roomId` null) a doctor's room for a day in a branch. */
export async function setDayRoom(
  tx: Tx,
  actor: QueueActor,
  key: { memberId: string; branchId: string; date: string },
  roomId: string | null,
): Promise<void> {
  if (actor.userId === null) throw new Error('a room needs a member');
  const set = { roomId, setBy: actor.userId, setAt: actor.at };
  await tx
    .insert(queueDoctorRoom)
    .values({ tenantId: actor.tenantId, ...key, roomDate: key.date, ...set })
    .onConflictDoUpdate({
      target: [
        queueDoctorRoom.tenantId,
        queueDoctorRoom.memberId,
        queueDoctorRoom.branchId,
        queueDoctorRoom.roomDate,
      ],
      set,
    });
}

/** Each doctor's room for `date` in the branch, by member (rows cleared to null left out). */
export async function dayRooms(
  tx: Tx,
  branchId: string,
  date: string,
): Promise<Map<string, string>> {
  const rows = await tx
    .select({ memberId: queueDoctorRoom.memberId, roomId: queueDoctorRoom.roomId })
    .from(queueDoctorRoom)
    .where(
      and(
        eq(queueDoctorRoom.branchId, branchId),
        eq(queueDoctorRoom.roomDate, date),
        isNotNull(queueDoctorRoom.roomId),
      ),
    );
  return new Map(rows.flatMap((r) => (r.roomId ? [[r.memberId, r.roomId] as const] : [])));
}

/** Each doctor's default room in the branch (A-05-03's settings; the newest saved row's). */
export async function defaultRooms(tx: Tx, branchId: string): Promise<Map<string, string>> {
  const rows = await tx
    .selectDistinctOn([queueSetting.memberId], {
      memberId: queueSetting.memberId,
      roomId: queueSetting.defaultRoomId,
    })
    .from(queueSetting)
    .where(eq(queueSetting.branchId, branchId))
    .orderBy(queueSetting.memberId, desc(queueSetting.setAt));
  return new Map(rows.flatMap((r) => (r.roomId ? [[r.memberId, r.roomId] as const] : [])));
}

/**
 * The time since the occurrence's last call, in ms. Online: by the server's clock. An offline
 * recall (A-05-13, backlog A-05-09 N3): after a call of the same device, by that device's own
 * times (an outbox `[next, recall]` uploaded at once is a millisecond apart on the server); after
 * another device's call, the recall's bounded device time against the call's server time.
 */
export async function sinceCall(
  tx: Tx,
  last: { id: string; at: Date | string },
  actor: { at: Date; deviceId: string | null; deviceTime: Date | null },
  dayAt: Date | undefined,
): Promise<number> {
  const calledAt = new Date(last.at).getTime();
  if (dayAt === undefined) return actor.at.getTime() - calledAt;
  const made = await commandMadeAt(tx, last.id);
  // The same device's clock on both sides (ahead or behind, it cancels out: review B2).
  if (made && made.deviceId !== null && made.deviceId === actor.deviceId && actor.deviceTime) {
    return actor.deviceTime.getTime() - made.deviceTime.getTime();
  }
  // Another device's call: the recall's bounded device time against the call's server time.
  return dayAt.getTime() - calledAt;
}
