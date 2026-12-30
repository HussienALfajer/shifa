// Lists of several patients at reception, whose page asks for them again by itself (B-02-04, B-02-07):
// whose rows the member sees, and the read log of them.
import { auditEvent, type Tx } from '@shifa/db';
import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { clinicRoles } from '../appointments/index.ts';
import type { ClinicalWho } from '../clinical/index.ts';
import { chartVisibility } from '../patients/index.ts';
import { DEFAULT_TIME_ZONE, dayBounds, todayIn } from '../scheduling/index.ts';

export const visibleTo = async (tx: Tx, { scope, principal }: ClinicalWho) =>
  (await chartVisibility(tx, scope, clinicRoles(principal))).visible;

/**
 * The charts whose row of this list the member has not written today: the page asks again by itself, and
 * a row for each time would bury what the read log is for. A support session's grant has its own.
 */
export async function unwritten(
  tx: Tx,
  { scope, principal }: ClinicalWho,
  chartIds: readonly string[],
  { clock, part }: { readonly clock: Clock; readonly part: 'plan_answers' | 'reviews' },
): Promise<string[]> {
  if (chartIds.length === 0) return [];
  const { start } = dayBounds(todayIn(DEFAULT_TIME_ZONE, clock), DEFAULT_TIME_ZONE);
  const written = await tx
    .selectDistinct({ id: auditEvent.targetId })
    .from(auditEvent)
    .where(
      and(
        inArray(auditEvent.targetId, [...chartIds]),
        gte(auditEvent.at, start),
        eq(auditEvent.event, 'dental.chart_viewed'),
        eq(auditEvent.actorId, scope.userId),
        sql`${auditEvent.data}->>'part' = ${part}`,
        sql`coalesce(${auditEvent.data}->>'grantId', '') = ${principal.support?.grantId ?? ''}`,
      ),
    );
  const has = new Set(written.map((w) => w.id));
  return chartIds.filter((id) => !has.has(id));
}
