// Helpers for the A-05-05 realtime tests: the outbox rows of a clinic as the superuser, read as
// "new since the last look", and the staff channel name.
import { realtimeOutbox } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { asc, eq } from 'drizzle-orm';

export const staffChannel = (tenantId: string, branchId: string) => `queue:${tenantId}:${branchId}`;
/** A-09-02: a member's own channel. */
export const ownChannel = (tenantId: string, membershipId: string) =>
  `member:${tenantId}:${membershipId}`;

export interface OutboxSignal {
  id: string;
  channel: string;
  payload: Record<string, unknown>;
}

/** Every outbox row of the clinic, in id order. */
export function outboxOf(tenantId: string): Promise<OutboxSignal[]> {
  return superuserDb(workerDatabaseName())
    .select({
      id: realtimeOutbox.id,
      channel: realtimeOutbox.channel,
      payload: realtimeOutbox.payload,
    })
    .from(realtimeOutbox)
    .where(eq(realtimeOutbox.tenantId, tenantId))
    .orderBy(asc(realtimeOutbox.id));
}

/** A cursor over a clinic's outbox: `fresh()` answers the rows written since the last call. */
export function outboxCursor(tenantId: string) {
  const seen = new Set<string>();
  return {
    async fresh(): Promise<OutboxSignal[]> {
      const rows = await outboxOf(tenantId);
      const out = rows.filter((r) => !seen.has(r.id));
      for (const r of out) seen.add(r.id);
      return out;
    },
  };
}
