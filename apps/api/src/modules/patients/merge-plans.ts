// What a chart merge does with dental plans (spec B-02a criterion 22; slice B-02-02): each moves whole
// to the kept chart, with its offers and answers, and keeps the chart it was made on. A treatment
// planned in both stays in both, and is shown to the dentist. After the visits, whose teeth the plans
// carry out, and after the papers of the offers: the database asks where those are.
import { auditEvent, dentalPlan, type Tx } from '@shifa/db';
import { and, eq, sql } from 'drizzle-orm';
import type { MergeContext } from './merge-steps.ts';

export async function movePlans(tx: Tx, merge: MergeContext): Promise<void> {
  const { tenantId, keepId, otherId, actorId, requestId } = merge;
  const moved = await tx
    .update(dentalPlan)
    .set({
      patientId: keepId,
      fromPatientId: sql`coalesce(${dentalPlan.fromPatientId}, ${otherId}::uuid)`,
      version: sql`${dentalPlan.version} + 1`,
      updatedAt: sql`greatest(now(), ${dentalPlan.updatedAt} + interval '1 millisecond')`,
    })
    .where(and(eq(dentalPlan.tenantId, tenantId), eq(dentalPlan.patientId, otherId)))
    .returning({ id: dentalPlan.id });
  if (moved.length === 0) return;
  await tx.insert(auditEvent).values(
    moved.map(({ id }) => ({
      tenantId,
      actorId,
      targetId: id,
      event: 'dental.plan_moved' as const,
      requestId,
      data: { patientId: keepId, fromPatientId: otherId },
    })),
  );
}
