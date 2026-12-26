// The one writer of the queue's rows (spec A-05 criteria 2, 4, 7, 23, 27; slice A-05-02): each
// occurrence's version (moved on by every write in it), each appointment's entry (ticket number,
// arrival, the no-show), the commands kept for replay, and the reception devices. A-05-03 adds the
// rule frozen per occurrence, the place fixed at arrival, «طارئ» and places by hand; A-05-04 and
// the offline commands (A-05-09) add their moves here, and A-05-08 bumps its change counter here.
// A-05-05: each bump writes the occurrence's realtime signal in the same transaction.
// Locks: the appointment row first (the caller), then the occurrence row, then the occurrence's
// counter (ticket numbers), so concurrent moves in one occurrence queue in order.
import {
  billingCommand,
  memberDevice,
  queueCommand,
  queueEntry,
  queueOccurrence,
  queueSetting,
  type Tx,
} from '@shifa/db';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import {
  frozenRule,
  occurrencesById,
  type QueueActor,
  ruleAt,
  ruleFor,
  type SavedRule,
  type WalkInRule,
} from '../appointments/index.ts';
import { signal, turnMoved, turnNews } from '../realtime/index.ts';
import type { DayOccurrence } from './day.ts';
import { signalBranchScreens } from './screens-store.ts';

export type CommandKind = (typeof queueCommand.$inferInsert)['kind'];

/** A doctor × branch's saved walk-in rules (A-05-03). */
export function settingRowsOf(tx: Tx, memberId: string, branchId: string) {
  return tx
    .select()
    .from(queueSetting)
    .where(and(eq(queueSetting.memberId, memberId), eq(queueSetting.branchId, branchId)));
}

/** The walk-in rule in force at the occurrence's start (G16). */
export async function ruleInForce(tx: Tx, o: DayOccurrence): Promise<SavedRule> {
  const rows = await settingRowsOf(tx, o.memberId, o.branchId);
  return ruleAt(
    rows.map((r) => ({ walkInRule: r.walkInRule, n: r.walkInN, appliesFrom: r.appliesFrom })),
    o.start,
  );
}

/**
 * Moves the occurrence's version on by one (its row created at 1, with the walk-in rule in force
 * at its start frozen for the day: A-05-03); the new version and the occurrence's rule.
 */
export async function bumpOccurrence(
  tx: Tx,
  { tenantId, at }: Pick<QueueActor, 'tenantId' | 'at'>,
  o: DayOccurrence,
): Promise<{ version: number; rule: WalkInRule }> {
  const rule = await ruleInForce(tx, o);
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
      walkInRule: rule.rule,
      walkInN: rule.n,
    })
    .onConflictDoUpdate({
      target: [queueOccurrence.tenantId, queueOccurrence.id],
      set: {
        version: sql`${queueOccurrence.version} + 1`,
        updatedAt: sql`now()`,
        // Hours added to the shift since are its own too (`keptQueues` compares with them).
        startsAt: sql`least(${queueOccurrence.startsAt}, excluded.starts_at)`,
        endsAt: sql`greatest(${queueOccurrence.endsAt}, excluded.ends_at)`,
        // An occurrence written before A-05-03 freezes its rule at its next write.
        walkInRule: sql`coalesce(${queueOccurrence.walkInRule}, excluded.walk_in_rule)`,
        walkInN: sql`coalesce(${queueOccurrence.walkInN}, excluded.walk_in_n)`,
      },
    })
    .returning({
      version: queueOccurrence.version,
      walkInRule: queueOccurrence.walkInRule,
      walkInN: queueOccurrence.walkInN,
    });
  if (!row) throw new Error('queue occurrence not written');
  // A-05-05: every write of the occurrence publishes its new version after commit.
  await signal(tx, tenantId, o.branchId, {
    kind: 'queue',
    queueId: o.queueId,
    version: row.version,
  });
  // A-05-06: every paired screen of the branch refetches too.
  await signalBranchScreens(tx, tenantId, o.branchId, row.version);
  // A-11b-04: and the apps of its patients read their turn again.
  await turnMoved(tx, { tenantId, queueId: o.queueId, now: at });
  return {
    version: row.version,
    rule: ruleFor(
      row.walkInRule && row.walkInN !== null ? { rule: row.walkInRule, n: row.walkInN } : rule,
      o.mode,
    ),
  };
}

/**
 * `at`, or just after the occurrence's latest stamp in `column`, so the order of two moves in one
 * millisecond is the order they were made in (emergencies and places by hand apply by time).
 */
function laterThan(column: typeof queueEntry.manualAt, queueId: string, at: Date) {
  return sql<Date>`greatest(${at.toISOString()}::timestamptz, (select max(${column}) + interval '1 millisecond' from ${queueEntry} where ${queueEntry.queueId} = ${queueId}))`;
}

/** «طارئ»: the reason and its time; a place by hand is dropped (A-05-03). */
export async function writeEmergency(
  tx: Tx,
  actor: QueueActor,
  appointmentId: string,
  queueId: string,
  reason: (typeof queueEntry.$inferInsert)['emergencyReason'],
): Promise<void> {
  await tx
    .update(queueEntry)
    .set({
      emergencyReason: reason,
      emergencyAt: laterThan(queueEntry.emergencyAt, queueId, actor.at),
      manualAfter: null,
      manualAt: null,
      deviceId: actor.deviceId,
      updatedBy: actor.userId,
      updatedAt: sql`now()`,
    })
    .where(eq(queueEntry.appointmentId, appointmentId));
}

/** A place by hand: right after `anchor` (`NIL_ANCHOR`: the top), kept while waiting. */
export async function writeManualPlace(
  tx: Tx,
  actor: QueueActor,
  appointmentId: string,
  queueId: string,
  anchor: string,
): Promise<void> {
  await tx
    .update(queueEntry)
    .set({
      manualAfter: anchor,
      manualAt: laterThan(queueEntry.manualAt, queueId, actor.at),
      deviceId: actor.deviceId,
      updatedBy: actor.userId,
      updatedAt: sql`now()`,
    })
    .where(eq(queueEntry.appointmentId, appointmentId));
}

/**
 * Each occurrence's version (0 before its first write) and walk-in rule: `saved`, the one it froze
 * once written in, else the one in force at its start (A-05-03); `rule`, the one its order uses
 * (by number in a queue shift, criterion 6).
 */
export async function occurrenceRules(
  tx: Tx,
  branchId: string,
  occurrences: readonly DayOccurrence[],
): Promise<Map<string, { version: number; rule: WalkInRule; saved: SavedRule }>> {
  const rows = await occurrencesById(
    tx,
    occurrences.map((o) => o.queueId),
  );
  const saved = await tx.select().from(queueSetting).where(eq(queueSetting.branchId, branchId));
  const out = new Map<string, { version: number; rule: WalkInRule; saved: SavedRule }>();
  for (const o of occurrences) {
    const row = rows.get(o.queueId);
    const rule = row?.walkInRule
      ? frozenRule(row)
      : ruleAt(
          saved
            .filter((s) => s.memberId === o.memberId)
            .map((s) => ({ walkInRule: s.walkInRule, n: s.walkInN, appliesFrom: s.appliesFrom })),
          o.start,
        );
    out.set(o.queueId, { version: row?.version ?? 0, rule: ruleFor(rule, o.mode), saved: rule });
  }
  return out;
}

/**
 * Locks the occurrence's row (once written in) until the transaction ends, so a write that
 * decides on its version and order sees no other write in between (A-05-03 review).
 */
export async function lockOccurrence(tx: Tx, queueId: string): Promise<void> {
  await tx
    .select({ id: queueOccurrence.id })
    .from(queueOccurrence)
    .where(eq(queueOccurrence.id, queueId))
    .for('update');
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

/**
 * Arrival: the entry waits with its ticket number and the place fixed now (`placedAfter`,
 * A-05-03); a no-show, an emergency and a place by hand from before are cleared.
 */
export async function writeArrival(
  tx: Tx,
  actor: QueueActor,
  appointmentId: string,
  queueId: string,
  ticketNumber: number,
  placedAfter: string | null,
  arrivedBy: 'staff' | 'patient' = 'staff',
): Promise<void> {
  const set = {
    queueId,
    ticketNumber,
    arrivedAt: actor.at,
    arrivedBy,
    arrivalUndoneAt: null,
    placedAfter,
    manualAfter: null,
    manualAt: null,
    emergencyReason: null,
    emergencyAt: null,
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
  await turnNews(tx, { tenantId: actor.tenantId, kind: 'turn_over', appointmentId, now: actor.at });
}

/** The no-show of a patient who had arrived, undone: the entry stands as it was. */
export async function clearNoShow(tx: Tx, actor: QueueActor, appointmentId: string): Promise<void> {
  await tx
    .update(queueEntry)
    .set({
      noShowBy: null,
      noShowAt: null,
      deviceId: actor.deviceId,
      updatedBy: actor.userId,
      updatedAt: sql`now()`,
    })
    .where(eq(queueEntry.appointmentId, appointmentId));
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
  // One command id space (A-06-08): an id a billing write kept is taken, under the same lock.
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${actor.tenantId}), hashtext(${commandId}))`,
  );
  const [billing] = await tx
    .select({ id: billingCommand.id })
    .from(billingCommand)
    .where(eq(billingCommand.id, commandId));
  if (billing) return 'taken';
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

/** The device and device time a kept command was made at (a call's id is its command's). */
export async function commandMadeAt(
  tx: Tx,
  commandId: string,
): Promise<{ deviceId: string | null; deviceTime: Date } | null> {
  const [row] = await tx
    .select({ deviceId: queueCommand.deviceId, deviceTime: queueCommand.deviceTime })
    .from(queueCommand)
    .where(eq(queueCommand.id, commandId));
  return row ? { deviceId: row.deviceId, deviceTime: new Date(row.deviceTime) } : null;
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
