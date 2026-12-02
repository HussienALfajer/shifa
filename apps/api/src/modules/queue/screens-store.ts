// The screens' rows (slice A-05-06): a branch's live screens, one screen, its status from when it
// was last read, the last call it showed (computed from today's calls of the doctors or rooms it
// shows, never stored) and the signals its channel gets. Read in the caller's transaction (RLS).
import type { QueueScreen, QueueScreenCall, ScreenListStatus } from '@shifa/contracts';
import { SCREEN_RULES } from '@shifa/contracts';
import { membership, queueCall, queueOccurrence, queueScreen, room, type Tx } from '@shifa/db';
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull } from 'drizzle-orm';
import { screenSignal } from '../realtime/index.ts';
import { dayBounds, todayIn } from '../scheduling/index.ts';
import { branchZone } from './day.ts';

export type ScreenRow = typeof queueScreen.$inferSelect;

/** The branch's screens not revoked, oldest first. */
export function liveScreens(tx: Tx, branchId: string): Promise<ScreenRow[]> {
  return tx
    .select()
    .from(queueScreen)
    .where(and(eq(queueScreen.branchId, branchId), isNull(queueScreen.revokedAt)))
    .orderBy(asc(queueScreen.createdAt), asc(queueScreen.id));
}

/** A screen not revoked, optionally locked. */
export async function liveScreen(tx: Tx, id: string, lock = false): Promise<ScreenRow | undefined> {
  const query = tx
    .select()
    .from(queueScreen)
    .where(and(eq(queueScreen.id, id), isNull(queueScreen.revokedAt)));
  const [row] = lock ? await query.for('update') : await query;
  return row;
}

/** How the screen is reached now (`unpaired` before its first pairing). */
export function statusOf(row: ScreenRow, now: Date): ScreenListStatus {
  if (row.tokenHash === null) return 'unpaired';
  if (!row.lastSeenAt) return 'offline';
  if (now.getTime() - row.lastSeenAt.getTime() > SCREEN_RULES.seenSeconds * 1000) return 'offline';
  return row.lastSeenLive ? 'online' : 'polling';
}

/** A screen the reception may test: paired and read in the last 90 s. */
export const reachable = (row: ScreenRow, now: Date) => {
  const status = statusOf(row, now);
  return status === 'online' || status === 'polling';
};

/** Today's calls of the screen's doctors or rooms, newest first, not undone. */
export async function screenCalls(tx: Tx, row: ScreenRow, now: Date, limit: number) {
  const zone = await branchZone(tx, row.branchId);
  const day = dayBounds(todayIn(zone, { now: () => now }), zone);
  const shown =
    row.showBy === 'doctor'
      ? inArray(queueOccurrence.memberId, row.memberIds)
      : inArray(queueCall.roomId, row.roomIds);
  return tx
    .select({
      id: queueCall.id,
      ticketNumber: queueCall.ticketNumber,
      at: queueCall.at,
      kind: queueCall.kind,
      roomName: room.name,
      doctorName: membership.displayName,
    })
    .from(queueCall)
    .innerJoin(
      queueOccurrence,
      and(
        eq(queueOccurrence.tenantId, queueCall.tenantId),
        eq(queueOccurrence.id, queueCall.queueId),
      ),
    )
    .innerJoin(
      membership,
      and(
        eq(membership.tenantId, queueOccurrence.tenantId),
        eq(membership.id, queueOccurrence.memberId),
      ),
    )
    .leftJoin(room, and(eq(room.tenantId, queueCall.tenantId), eq(room.id, queueCall.roomId)))
    .where(
      and(
        eq(queueOccurrence.branchId, row.branchId),
        isNull(queueCall.undoneAt),
        gte(queueCall.at, day.start),
        shown,
      ),
    )
    .orderBy(desc(queueCall.at))
    .limit(limit);
}

/** The screen's last call as «الشاشات» and the board's strip show it. */
export async function lastCallOf(
  tx: Tx,
  row: ScreenRow,
  now: Date,
): Promise<QueueScreenCall | null> {
  if (row.tokenHash === null) return null;
  const [call] = await screenCalls(tx, row, now, 1);
  if (!call) return null;
  return {
    number: call.ticketNumber,
    label: call.roomName ?? call.doctorName,
    at: new Date(call.at).toISOString(),
  };
}

/** The names of the screens' doctors and rooms, by id. */
async function namesOf(tx: Tx, rows: readonly ScreenRow[]) {
  const memberIds = [...new Set(rows.flatMap((r) => r.memberIds))];
  const roomIds = [...new Set(rows.flatMap((r) => r.roomIds))];
  const members =
    memberIds.length === 0
      ? []
      : await tx
          .select({ id: membership.id, name: membership.displayName })
          .from(membership)
          .where(inArray(membership.id, memberIds));
  const rooms =
    roomIds.length === 0
      ? []
      : await tx
          .select({ id: room.id, name: room.name })
          .from(room)
          .where(inArray(room.id, roomIds));
  return new Map([...members, ...rooms].map((r) => [r.id, r.name]));
}

/** Rows as «الشاشات» lists them. */
export async function screensOf(
  tx: Tx,
  rows: readonly ScreenRow[],
  now: Date,
): Promise<QueueScreen[]> {
  const names = await namesOf(tx, rows);
  const ref = (id: string) => ({ id, name: names.get(id) ?? '' });
  // One query at a time on the transaction's connection (review 10).
  const out: QueueScreen[] = [];
  for (const row of rows) {
    out.push({
      id: row.id,
      branchId: row.branchId,
      name: row.name,
      showBy: row.showBy,
      members: row.memberIds.map(ref),
      rooms: row.roomIds.map(ref),
      status: statusOf(row, now),
      lastSeenAt: row.lastSeenAt?.toISOString() ?? null,
      lastCall: await lastCallOf(tx, row, now),
      deviceKind: row.deviceKind,
      pairedAt: row.pairedAt?.toISOString() ?? null,
      updatedAt: row.updatedAt.toISOString(),
    });
  }
  return out;
}

/** The paired screens of a branch (whose channels a change reaches). */
export async function pairedScreenIds(tx: Tx, branchId: string): Promise<string[]> {
  const rows = await tx
    .select({ id: queueScreen.id })
    .from(queueScreen)
    .where(
      and(
        eq(queueScreen.branchId, branchId),
        isNull(queueScreen.revokedAt),
        isNotNull(queueScreen.tokenHash),
      ),
    );
  return rows.map((r) => r.id);
}

/** A queue change of the branch: every paired screen refetches. */
export async function signalBranchScreens(
  tx: Tx,
  tenantId: string,
  branchId: string,
  version: number,
): Promise<void> {
  await screenSignal(tx, tenantId, await pairedScreenIds(tx, branchId), {
    kind: 'screen',
    version,
  });
}

/** A call of the branch: every paired screen refetches and flashes it once. */
export async function signalBranchCall(
  tx: Tx,
  tenantId: string,
  branchId: string,
  callId: string,
): Promise<void> {
  await screenSignal(tx, tenantId, await pairedScreenIds(tx, branchId), { kind: 'call', callId });
}
