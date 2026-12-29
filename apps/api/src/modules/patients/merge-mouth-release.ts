// What a chart merge does with the mouth a patient was sent in the app (slice B-01-06, decision 1).
import { auditEvent, patientRelease, patientReleaseVersion, type Tx } from '@shifa/db';
import { eq, inArray } from 'drizzle-orm';
import type { MergeContext } from './merge-steps.ts';

/**
 * The mouth the patient was sent (B-01-06), one for a chart: the other's goes on with the kept chart
 * where that has none. Where it has its own, the other's is taken back, since the patient would hold
 * two that disagree, and stays with the merged chart as what was once sent.
 */
export async function moveMouthRelease(
  tx: Tx,
  { tenantId, keepId, otherId, actorId, requestId, at }: MergeContext,
): Promise<void> {
  const rows = await tx
    .select()
    .from(patientRelease)
    .where(inArray(patientRelease.patientId, [keepId, otherId]))
    .for('update');
  const other = rows.find((r) => r.patientId === otherId);
  if (!other) return;
  const record = (patientId: string, state: string, how: string, version: number) =>
    tx.insert(auditEvent).values({
      tenantId,
      actorId,
      targetId: other.id,
      event: 'clinical.release_changed',
      requestId,
      data: {
        ...{ patientId, fromPatientId: otherId, subject: 'teeth', subjectId: patientId },
        ...{ state, how, version, because: 'charts_merged' },
      },
    });
  if (rows.length === 1) {
    await tx
      .update(patientRelease)
      .set({ patientId: keepId })
      .where(eq(patientRelease.id, other.id));
    // Whoever follows the kept chart may read it from now on.
    await record(keepId, other.state, other.how, other.version);
    return;
  }
  if (other.state !== 'shown') return;
  const now = { state: 'withdrawn', how: 'by_doctor', at, by: actorId } as const;
  const version = other.version + 1;
  await tx
    .update(patientRelease)
    .set({ ...now, version })
    .where(eq(patientRelease.id, other.id));
  await tx.insert(patientReleaseVersion).values({ tenantId, releaseId: other.id, version, ...now });
  await record(otherId, now.state, now.how, version);
}
