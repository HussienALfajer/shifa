// What the room and appointment-type writes share (slice A-04-02): one setup write of a clinic at
// a time (a transaction lock, so the folded-name checks and the order cannot race), the folded
// name key, the stale check with who saved last, the next save stamp and the audit row (ids, keys
// and counts only; names never reach it).
import type { StaleChange } from '@shifa/contracts';
import { placeKey } from '@shifa/contracts';
import { type AuditEventName, auditEvent, membership, type Tx } from '@shifa/db';
import { inArray, sql } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';

/** A room's or type's name as compared: folded (alef forms, final ة and ى, harakat), spaces as one. */
export const nameKeyOf = (name: string): string => placeKey(name);

/**
 * The key of a name, or 400 on `body.name` when it cannot be told apart (only marks: empty) or
 * its normal form outgrows the stored 60 characters (some compatibility letters expand).
 */
export function checkedKey(name: string): string {
  const key = nameKeyOf(name);
  if (key.length === 0 || key.length > 60) {
    throw new RequestValidationError([{ path: 'body.name', code: 'invalid_value' }]);
  }
  return key;
}

/** The name as stored: trimmed. */
export const cleanName = (name: string): string => name.trim();

/** Setup writes of the clinic one at a time (until the transaction ends). */
export async function lockSetup(tx: Tx, tenantId: string): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`scheduling-setup:${tenantId}`}, 0))`,
  );
}

/** A save time after `previous`, so a stamp read before always differs (409 `stale`). */
export function nextStamp(now: Date, previous?: Date): Date {
  const at = now.getTime();
  return new Date(previous && at <= previous.getTime() ? previous.getTime() + 1 : at);
}

/** Members' names as the clinic typed them, by user id. */
export async function memberNamesByUser(
  tx: Tx,
  userIds: readonly string[],
): Promise<Map<string, string>> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ userId: membership.userId, name: membership.displayName })
    .from(membership)
    .where(inArray(membership.userId, ids));
  return new Map(rows.flatMap((r) => (r.userId ? [[r.userId, r.name] as const] : [])));
}

/** 409 `stale` unless the row still carries the stamp the screen read. */
export async function assertFresh(
  tx: Tx,
  row: { updatedAt: Date; updatedBy: string | null },
  expectedUpdatedAt: string,
): Promise<void> {
  if (row.updatedAt.getTime() === Date.parse(expectedUpdatedAt)) return;
  const names = row.updatedBy
    ? await memberNamesByUser(tx, [row.updatedBy])
    : new Map<string, string>();
  const change: StaleChange = {
    updatedAt: row.updatedAt.toISOString(),
    updatedByName: (row.updatedBy && names.get(row.updatedBy)) ?? null,
  };
  throw ApiError.stale(change);
}

export type AuditData = Record<string, string | number | boolean | null | readonly string[]>;

/** One row in the clinic: actor, target, request; `data` holds keys, ids and counts only. */
export async function auditSetup(
  tx: Tx,
  scope: RequestScope,
  event: AuditEventName,
  targetId: string,
  requestId: string,
  data: AuditData = {},
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId,
    event,
    requestId,
    data,
  });
}

/** Arabic alphabetical order of names (the lists and their name arrays). */
const collator = new Intl.Collator('ar');
export const byName = (a: string, b: string): number => collator.compare(a, b);
