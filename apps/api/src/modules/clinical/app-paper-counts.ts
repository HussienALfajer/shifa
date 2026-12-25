// How many papers of an appointment's visit its patient has in «ملفي» (spec A-11b criterion 15; slice
// A-11b-04): a number beside the appointment, for a chart whose file the caller found open.
import { attachment, clinicalDocument, patientRelease, type Tx } from '@shifa/db';
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { visitsByAppointment } from './visit-store.ts';

/** By appointment; one without papers is left out. */
export async function shownPapersOf(
  tx: Tx,
  appointmentIds: readonly string[],
): Promise<ReadonlyMap<string, number>> {
  const visits = await visitsByAppointment(tx, appointmentIds);
  const visitIds = [...visits.values()].map((v) => v.id);
  if (visitIds.length === 0) return new Map();
  const rows = await tx
    .select({
      summaryOf: patientRelease.visitId,
      documentOf: clinicalDocument.visitId,
      attachmentOf: attachment.visitId,
    })
    .from(patientRelease)
    .leftJoin(clinicalDocument, eq(clinicalDocument.id, patientRelease.documentId))
    .leftJoin(
      attachment,
      and(eq(attachment.id, patientRelease.attachmentId), isNull(attachment.hiddenAt)),
    )
    .where(
      and(
        eq(patientRelease.state, 'shown'),
        or(
          inArray(patientRelease.visitId, visitIds),
          inArray(clinicalDocument.visitId, visitIds),
          inArray(attachment.visitId, visitIds),
        ),
      ),
    );
  const byVisit = new Map<string, number>();
  for (const { summaryOf, documentOf, attachmentOf } of rows) {
    const id = summaryOf ?? documentOf ?? attachmentOf;
    if (id !== null) byVisit.set(id, (byVisit.get(id) ?? 0) + 1);
  }
  return new Map(
    [...visits].flatMap(([id, visit]) => {
      const count = byVisit.get(visit.id);
      return count === undefined ? [] : [[id, count] as const];
    }),
  );
}
