// Each chart's no-shows in the clinic (spec A-05 criterion 13; slice A-05-02), for the search's
// «لم يحضر مرتين»: counted from the chart's appointments (a merge moves them, so it moves the
// count). Read in the caller's transaction (RLS).
import { appointment, type Tx } from '@shifa/db';
import { and, eq, inArray, sql } from 'drizzle-orm';

export async function chartNoShows(
  tx: Tx,
  patientIds: readonly string[],
): Promise<Map<string, number>> {
  const ids = [...new Set(patientIds)];
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select({ id: appointment.patientId, n: sql<number>`count(*)::int` })
    .from(appointment)
    .where(and(inArray(appointment.patientId, ids), eq(appointment.status, 'no_show')))
    .groupBy(appointment.patientId);
  return new Map(rows.map((r) => [r.id, r.n]));
}
