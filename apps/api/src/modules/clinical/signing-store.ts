// The rows signing writes (spec A-07 criteria 13, 17, 19; CLN-31; slice A-07-07), in the signing's
// transaction, before the visit turns signed (the database refuses them after): the services as
// they are now, each vital and diagnosis as a record a query reads, and the active diagnoses on the
// chart's problem list. A signed visit's services are read from here, not from its invoices, which
// reception goes on changing. Ids and counts leave these rows for the audit, never what they hold.
import { createHash } from 'node:crypto';
import { observationsOf } from '@shifa/clinical-templates';
import type { VisitService } from '@shifa/contracts';
import {
  auditEvent,
  chartProblem,
  type Tx,
  visitCondition,
  visitObservation,
  visitService,
} from '@shifa/db';
import { asc, eq, sql } from 'drizzle-orm';
import { type VisitLine, visitLines, visitLineViews } from '../billing/index.ts';
import { wallClockOf } from '../scheduling/index.ts';
import { activeProblems, type DiagnosisRow } from './diagnoses-store.ts';
import { type DiagnosisLists, namedOf, sameDiagnosis } from './diagnosis-list.ts';
import type { ClinicalWho } from './visit-access.ts';
import type { ClinicalActor, VisitRow } from './visit-store.ts';
import { type VitalSetRow, valuesOf } from './vitals-store.ts';

type Signer = ClinicalActor & { userId: string };

const LINE = {
  invoiceId: visitService.invoiceId,
  invoiceLineId: visitService.invoiceLineId,
  serviceId: visitService.serviceId,
  name: visitService.name,
  quantity: visitService.quantity,
  unitCurrency: visitService.unitCurrency,
  unitPriceMinor: visitService.unitPriceMinor,
  addedByMemberId: visitService.addedByMemberId,
};

/**
 * What the services hold, as one value a signing sends back: it differs once a line is added,
 * removed or changed. Prices are no part of it, so it tells nothing to who does not see them.
 */
export const servicesVersion = (
  services: readonly Pick<VisitLine, 'invoiceLineId' | 'serviceId' | 'name' | 'quantity'>[],
): string =>
  createHash('sha256')
    .update(JSON.stringify(services.map((s) => [s.invoiceLineId, s.serviceId, s.name, s.quantity])))
    .digest('hex')
    .slice(0, 32);

/** The visit's services as this member sees them: a signed visit's as it was signed with. */
export async function servicesOf(tx: Tx, who: ClinicalWho, row: VisitRow): Promise<VisitService[]> {
  if (row.state === 'draft') return visitLineViews(tx, who, row, await visitLines(tx, row));
  const kept = await tx
    .select(LINE)
    .from(visitService)
    .where(eq(visitService.visitId, row.id))
    .orderBy(asc(visitService.position));
  return visitLineViews(
    tx,
    who,
    row,
    kept.map((line) => ({ ...line, removable: false })),
  );
}

export interface SignedContent {
  readonly lines: readonly VisitLine[];
  readonly sets: readonly VitalSetRow[];
  readonly diagnoses: readonly DiagnosisRow[];
}

/** What the visit is signed with, extracted; how many rows of each. */
export async function extract(
  tx: Tx,
  { tenantId }: Signer,
  row: Pick<VisitRow, 'id'>,
  { lines, sets, diagnoses }: SignedContent,
): Promise<{ services: number; observations: number; conditions: number }> {
  const of = { tenantId, visitId: row.id };
  const services = lines.map((line, position) => ({
    ...of,
    position,
    invoiceId: line.invoiceId,
    invoiceLineId: line.invoiceLineId,
    serviceId: line.serviceId,
    name: line.name,
    quantity: line.quantity,
    unitCurrency: line.unitCurrency,
    unitPriceMinor: line.unitPriceMinor,
    addedByMemberId: line.addedByMemberId,
  }));
  const observations = sets.flatMap((set) =>
    observationsOf({ ...valuesOf(set), bmi: set.bmi }, set.marks).map((observation) => ({
      ...of,
      ...observation,
      vitalSetId: set.id,
      observedAt: set.takenAt,
    })),
  );
  const conditions = diagnoses.map((d) => ({
    ...of,
    diagnosisId: d.id,
    kind: d.kind,
    code: d.code,
    listVersion: d.listVersion,
    text: d.text,
    laterality: d.laterality,
    certainty: d.certainty,
    status: d.status,
    recordedAt: d.addedAt,
  }));
  if (services.length > 0) await tx.insert(visitService).values(services);
  if (observations.length > 0) await tx.insert(visitObservation).values(observations);
  if (conditions.length > 0) await tx.insert(visitCondition).values(conditions);
  return {
    services: services.length,
    observations: observations.length,
    conditions: conditions.length,
  };
}

/**
 * The visit's active diagnoses join the chart's problem list, dated the visit's day in its branch
 * (criterion 13). One the list has active already, of the same side, is not added again; a
 * provisional one becomes confirmed when this visit confirms it. Signings of a chart wait for each
 * other here, so two visits signed at once add a diagnosis once.
 */
export async function addProblems(
  tx: Tx,
  lists: DiagnosisLists,
  { tenantId, userId, requestId, at }: Signer,
  row: VisitRow,
  timeZone: string,
  diagnoses: readonly DiagnosisRow[],
): Promise<void> {
  const active = diagnoses.filter((d) => d.status === 'active');
  if (active.length === 0) return;
  const { patientId } = row;
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext('chart_problem'), hashtext(${patientId}))`,
  );
  const held = await activeProblems(tx, patientId, { lock: true });
  const audit = (
    event: 'clinical.problem_added' | 'clinical.problem_confirmed',
    targetId: string,
    version: number,
  ) =>
    tx.insert(auditEvent).values({
      tenantId,
      actorId: userId,
      targetId,
      event,
      requestId,
      data: { patientId, visitId: row.id, version },
    });
  for (const d of active) {
    const view = namedOf(lists, d);
    const known = held.find(
      (p) => p.laterality === d.laterality && sameDiagnosis(namedOf(lists, p), view),
    );
    if (!known) {
      const [added] = await tx
        .insert(chartProblem)
        .values({
          tenantId,
          patientId,
          kind: d.kind,
          code: d.code,
          listVersion: d.listVersion,
          text: d.text,
          laterality: d.laterality,
          certainty: d.certainty,
          fromVisitId: row.id,
          since: wallClockOf(row.createdAt, timeZone).date,
          createdBy: userId,
          createdAt: at,
        })
        .returning();
      if (!added) throw new Error('problem not added');
      await audit('clinical.problem_added', added.id, added.version);
    } else if (known.certainty === 'provisional' && d.certainty === 'confirmed') {
      const version = known.version + 1;
      await tx
        .update(chartProblem)
        .set({ certainty: 'confirmed', version })
        .where(eq(chartProblem.id, known.id));
      await audit('clinical.problem_confirmed', known.id, version);
    }
  }
}
