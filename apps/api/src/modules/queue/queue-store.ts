// The one writer of the queue's rows (spec A-05 criteria 2, 4, 7, 23, 27; slice A-05-02): each
// occurrence's version (moved on by every write in it), each appointment's entry (ticket number,
// arrival, the no-show), the commands kept for replay, and the reception devices. A-05-03,
// A-05-04 and the offline commands (A-05-09) add their moves here, and A-05-08 bumps its change
// counter here. Locks: the appointment row first (the caller), then the occurrence row, then the
// occurrence's counter (ticket numbers), so concurrent moves in one occurrence queue in order.
import { memberDevice, queueCommand, queueEntry, queueOccurrence, type Tx } from '@shifa/db';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { QueueActor } from '../appointments/index.ts';
import type { DayOccurrence } from './day.ts';

export type CommandKind = (typeof queueCommand.$inferInsert)['kind'];

/** Moves the occurrence's version on by one (its row created at 1); the new version. */
export async function bumpOccurrence(tx: Tx, tenantId: string, o: DayOccurrence): Promise<number> {
  const [row] = await tx
    .insert(queueOccurrence)
    .values({
      tenantId,
      id: o.queueId,
      memberId: o.memberId,
      branchId: o.branchId,
      queueDate: o.date,
      shiftStart: o.shiftStart,
      startsAt: o.start,
      endsAt: o.end,
      version: 1,
    })
    .onConflictDoUpdate({
      target: [queueOccurrence.tenantId, queueOccurrence.id],
      set: { version: sql`${queueOccurrence.version} + 1`, updatedAt: sql`now()` },
    })
    .returning({ version: queueOccurrence.version });
  if (!row) throw new Error('queue occurrence not written');
  return row.version;
}

/** The versions of these occurrences (0 before their first write). */
export async function versionsOf(
  tx: Tx,
  queueIds: readonly string[],
): Promise<Map<string, number>> {
  if (queueIds.length === 0) return new Map();
  const rows = await tx
    .select({ id: queueOccurrence.id, version: queueOccurrence.version })
    .from(queueOccurrence)
    .where(inArray(queueOccurrence.id, [...new Set(queueIds)]));
  return new Map(rows.map((r) => [r.id, r.version]));
}

/** The branch of an occurrence written in before, or null. */
export async function occurrenceBranch(tx: Tx, queueId: string): Promise<string | null> {
  const [row] = await tx
    .select({ branchId: queueOccurrence.branchId })
    .from(queueOccurrence)
    .where(eq(queueOccurrence.id, queueId));
  return row?.branchId ?? null;
}

/** Arrival: the entry waits with its ticket number from now; a no-show on it is cleared. */
export async function writeArrival(
  tx: Tx,
  actor: QueueActor,
  appointmentId: string,
  queueId: string,
  ticketNumber: number,
): Promise<void> {
  const set = {
    queueId,
    ticketNumber,
    arrivedAt: actor.at,
    noShowBy: null,
    noShowAt: null,
    deviceId: actor.deviceId,
    updatedBy: actor.userId,
    updatedAt: sql`now()`,
  };
  await tx
    .insert(queueEntry)
    .values({ tenantId: actor.tenantId, appointmentId, ...set, updatedAt: undefined })
    .onConflictDoUpdate({ target: [queueEntry.tenantId, queueEntry.appointmentId], set });
}

/** A no-show by hand or by the system (criteria 4, 36). */
export async function writeNoShow(
  tx: Tx,
  actor: QueueActor,
  appointmentId: string,
  queueId: string,
): Promise<void> {
  const set = {
    queueId,
    noShowBy: actor.userId === null ? ('system' as const) : ('manual' as const),
    noShowAt: actor.at,
    deviceId: actor.deviceId,
    updatedBy: actor.userId,
    updatedAt: sql`now()`,
  };
  await tx
    .insert(queueEntry)
    .values({ tenantId: actor.tenantId, appointmentId, ...set, updatedAt: undefined })
    .onConflictDoUpdate({ target: [queueEntry.tenantId, queueEntry.appointmentId], set });
}

/** What a command id holds: new (kept now), the same move again, or another move. */
export type Claim = 'new' | 'replay' | 'taken';

/** Keeps the command id for replay (criterion 23); a repeat of the same move is a replay. */
export async function claimCommand(
  tx: Tx,
  actor: QueueActor,
  commandId: string,
  kind: CommandKind,
  targetId: string,
): Promise<Claim> {
  if (actor.userId === null) throw new Error('a command needs a member');
  const [kept] = await tx
    .insert(queueCommand)
    .values({
      tenantId: actor.tenantId,
      id: commandId,
      kind,
      targetId,
      userId: actor.userId,
      deviceId: actor.deviceId,
      deviceTime: actor.deviceTime ?? actor.at,
    })
    .onConflictDoNothing()
    .returning({ id: queueCommand.id });
  if (kept) return 'new';
  const [held] = await tx.select().from(queueCommand).where(eq(queueCommand.id, commandId));
  // A replay is the same member's same move; anyone else's use of the id is refused (review L2).
  const same = held?.kind === kind && held.targetId === targetId && held.userId === actor.userId;
  return same ? 'replay' : 'taken';
}

export type DeviceRow = typeof memberDevice.$inferSelect;

/** The active device bound to the session, if any. */
export async function sessionDevice(
  tx: Tx,
  sessionId: string | null,
): Promise<DeviceRow | undefined> {
  if (sessionId === null) return undefined;
  const [row] = await tx
    .select()
    .from(memberDevice)
    .where(and(eq(memberDevice.sessionId, sessionId), isNull(memberDevice.revokedAt)));
  return row;
}

/** An active device by id. */
export async function activeDevice(tx: Tx, id: string): Promise<DeviceRow | undefined> {
  const [row] = await tx
    .select()
    .from(memberDevice)
    .where(and(eq(memberDevice.id, id), isNull(memberDevice.revokedAt)));
  return row;
}

/** Binds the device to the session (another device bound to it before is unbound). */
export async function bindDevice(tx: Tx, id: string, sessionId: string): Promise<void> {
  await tx
    .update(memberDevice)
    .set({ sessionId: null })
    .where(and(eq(memberDevice.sessionId, sessionId)));
  await tx.update(memberDevice).set({ sessionId }).where(eq(memberDevice.id, id));
}

/** A new device of the member bound to the session, or null when its label is taken. */
export async function addDevice(
  tx: Tx,
  tenantId: string,
  memberId: string,
  label: string,
  sessionId: string | null,
): Promise<DeviceRow | null> {
  if (sessionId !== null) {
    await tx
      .update(memberDevice)
      .set({ sessionId: null })
      .where(eq(memberDevice.sessionId, sessionId));
  }
  const [row] = await tx
    .insert(memberDevice)
    .values({ tenantId, memberId, label, sessionId })
    .onConflictDoNothing()
    .returning();
  return row ?? null;
}
