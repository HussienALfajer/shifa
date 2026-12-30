// The read log of what a page asks for again by itself: one row a day, not one for each time
// (B-02-04, B-02-07, B-02-08).
import { auditEvent, type Tx } from '@shifa/db';
import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import type { Principal, ReadAudit, RequestScope } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { DEFAULT_TIME_ZONE, dayBounds, todayIn } from '../scheduling/index.ts';

/**
 * The charts whose row of this part the member has not written today: a row for each time would bury
 * what the read log is for. A support session's grant has its own.
 */
export async function notReadToday(
  tx: Tx,
  { scope, principal }: { readonly scope: RequestScope; readonly principal: Principal },
  chartIds: readonly string[],
  read: { readonly clock: Clock; readonly event: ReadAudit['event']; readonly part: string },
): Promise<string[]> {
  if (chartIds.length === 0) return [];
  const { start } = dayBounds(todayIn(DEFAULT_TIME_ZONE, read.clock), DEFAULT_TIME_ZONE);
  const written = await tx
    .selectDistinct({ id: auditEvent.targetId })
    .from(auditEvent)
    .where(
      and(
        inArray(auditEvent.targetId, [...chartIds]),
        gte(auditEvent.at, start),
        eq(auditEvent.event, read.event),
        eq(auditEvent.actorId, scope.userId),
        sql`${auditEvent.data}->>'part' = ${read.part}`,
        sql`coalesce(${auditEvent.data}->>'grantId', '') = ${principal.support?.grantId ?? ''}`,
      ),
    );
  const has = new Set(written.map((w) => w.id));
  return chartIds.filter((id) => !has.has(id));
}
