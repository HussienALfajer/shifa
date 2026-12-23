// The merge step registry (spec A-03 criterion 8; slice A-03-08): every table whose foreign key
// refers to a chart registers here, by that foreign key's name, what a merge does with the other
// chart's rows. Steps run in this order inside the merge's transaction, after both charts are
// locked and before the other chart becomes merged (the database then refuses new rows of it:
// `patient_merged_child_guard`). The start-up check (`assertMergeStepsRegistered`, main.ts) reads
// the catalog's chart foreign keys (`chartForeignKeys` of @shifa/db) and refuses to start on one
// without a step, so a later table (A-04 appointments, A-05 queue, A-06 invoices and receipts, A-07 visits)
// cannot forget its own.
import type { ChartForeignKey } from '@shifa/db';
import {
  appointment,
  appointmentEvent,
  auditEvent,
  chartProblem,
  invoice,
  patientCreditEntry,
  patientNameToken,
  patientTreatingDoctor,
  type Tx,
  visit,
} from '@shifa/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { visitSignal } from '../realtime/index.ts';
import { mergeFieldValues } from './fields/field-merge.ts';

/** The two charts of a merge, in the clinic of `tx`. */
export interface MergeContext {
  readonly tenantId: string;
  readonly keepId: string;
  readonly otherId: string;
  /** The user who merges (a step's history rows name them; A-04-05). */
  readonly actorId: string;
  readonly requestId: string;
}

export interface MergeStep {
  /** The chart foreign key this step answers for. */
  readonly constraint: string;
  readonly run: (tx: Tx, merge: MergeContext) => Promise<void>;
}

/** Treating doctors (A-03-04): the other's doctors join the kept list once; its rows go. */
async function joinDoctors(tx: Tx, { tenantId, keepId, otherId }: MergeContext): Promise<void> {
  const rows = await tx
    .select()
    .from(patientTreatingDoctor)
    .where(inArray(patientTreatingDoctor.patientId, [keepId, otherId]));
  const kept = new Set(rows.filter((r) => r.patientId === keepId).map((r) => r.memberId));
  const joining = rows.filter((r) => r.patientId === otherId && !kept.has(r.memberId));
  if (joining.length > 0) {
    await tx.insert(patientTreatingDoctor).values(
      joining.map((r) => ({
        tenantId,
        patientId: keepId,
        memberId: r.memberId,
        addedBy: r.addedBy,
        addedAt: r.addedAt,
      })),
    );
  }
  await tx.delete(patientTreatingDoctor).where(eq(patientTreatingDoctor.patientId, otherId));
}

/**
 * Name tokens (A-03-03): the other's are deleted, so a name search never finds a merged chart;
 * the kept chart's are rewritten by the merge when its chosen name parts change.
 */
async function dropTokens(tx: Tx, { tenantId, otherId }: MergeContext): Promise<void> {
  await tx
    .delete(patientNameToken)
    .where(and(eq(patientNameToken.tenantId, tenantId), eq(patientNameToken.patientId, otherId)));
}

/**
 * Appointments (A-04-04): the other chart's bookings, every status, belong to the kept chart; their
 * times, numbers and history stay (the double-booking constraints do not look at the chart). Each
 * gains a `moved_chart` history line by the merging user (A-04-05; ids only).
 */
async function moveAppointments(
  tx: Tx,
  { tenantId, keepId, otherId, actorId }: MergeContext,
): Promise<void> {
  const moved = await tx
    .update(appointment)
    // A stamp, so a form opened before the merge answers 409 `stale` (security review L4).
    .set({
      patientId: keepId,
      updatedAt: sql`greatest(now(), ${appointment.updatedAt} + interval '1 millisecond')`,
      updatedBy: actorId,
    })
    .where(and(eq(appointment.tenantId, tenantId), eq(appointment.patientId, otherId)))
    .returning({ id: appointment.id, at: appointment.updatedAt });
  if (moved.length === 0) return;
  await tx.insert(appointmentEvent).values(
    moved.map((m) => ({
      tenantId,
      appointmentId: m.id,
      kind: 'moved_chart' as const,
      at: m.at,
      by: actorId,
      data: { fromPatientId: otherId },
    })),
  );
}

/**
 * Invoices (A-06-04b): the other chart's invoices, every state, belong to the kept chart; their
 * numbers, lines and totals stay. The version moves, so a drawer opened before the merge answers
 * 409 `stale`.
 */
async function moveInvoices(
  tx: Tx,
  { tenantId, keepId, otherId, actorId }: MergeContext,
): Promise<void> {
  await tx
    .update(invoice)
    .set({
      patientId: keepId,
      version: sql`${invoice.version} + 1`,
      updatedAt: sql`greatest(now(), ${invoice.updatedAt} + interval '1 millisecond')`,
      updatedBy: actorId,
    })
    .where(and(eq(invoice.tenantId, tenantId), eq(invoice.patientId, otherId)));
}

/**
 * Duplicate flags of a chart registered offline (A-05-09, OD-179): kept as they are, both sides
 * (append-only history of what sync found; a flag whose chart was merged reads as resolved in the
 * owner's list, A-03's merge work).
 */
const keepFlags = (): Promise<void> => Promise.resolve();

/**
 * Receipts (A-06-06): append-only money records, kept on the chart that took them; the invoices
 * they paid move to the kept chart with `invoice_patient_fk`, and a receipt is read through its
 * invoices from there (A-06-07 reads the credit of both charts).
 */
const keepReceipts = (): Promise<void> => Promise.resolve();

/**
 * Credit (A-06-07): an append-only ledger, so the other chart's balance moves by one pair of rows
 * per base currency, `merged_out` on the other chart and `merged_in` on the kept one, by the
 * merging user. Credit is clinic-wide (gained in one branch, spent in another), so the pair is
 * written in the branch of the chart's latest credit row. Billing reads both charts of a group, so
 * the patient's credit stays whole.
 */
async function moveCredit(
  tx: Tx,
  { tenantId, keepId, otherId, actorId }: MergeContext,
): Promise<void> {
  const sums = await tx
    .select({
      base: patientCreditEntry.baseCurrency,
      total: sql<string>`sum(${patientCreditEntry.amountMinor})`,
      branchId: sql<string>`(array_agg(${patientCreditEntry.branchId} order by ${patientCreditEntry.createdAt} desc, ${patientCreditEntry.id} desc))[1]`,
    })
    .from(patientCreditEntry)
    .where(
      and(eq(patientCreditEntry.tenantId, tenantId), eq(patientCreditEntry.patientId, otherId)),
    )
    .groupBy(patientCreditEntry.baseCurrency);
  for (const s of sums) {
    const total = BigInt(s.total);
    if (total <= 0n) continue;
    const row = { tenantId, branchId: s.branchId, baseCurrency: s.base, createdBy: actorId };
    await tx.insert(patientCreditEntry).values([
      { ...row, patientId: otherId, source: 'merged_out', amountMinor: -total },
      { ...row, patientId: keepId, source: 'merged_in', amountMinor: total },
    ]);
  }
}

/**
 * Visits (A-07-02): the other chart's visits, drafts and signed, belong to the kept chart; their
 * notes stay as written. As with every change of a visit, the version moves and its open screens
 * are told; an audit row each keeps the chart it came from (a merge cannot be undone).
 */
async function moveVisits(
  tx: Tx,
  { tenantId, keepId, otherId, actorId, requestId }: MergeContext,
): Promise<void> {
  const moved = await tx
    .update(visit)
    .set({
      patientId: keepId,
      version: sql`${visit.version} + 1`,
      updatedAt: sql`greatest(now(), ${visit.updatedAt} + interval '1 millisecond')`,
      updatedBy: actorId,
    })
    .where(and(eq(visit.tenantId, tenantId), eq(visit.patientId, otherId)))
    .returning({ id: visit.id, version: visit.version });
  if (moved.length === 0) return;
  await tx.insert(auditEvent).values(
    moved.map((v) => ({
      tenantId,
      actorId,
      targetId: v.id,
      event: 'clinical.visit_moved' as const,
      requestId,
      data: { patientId: keepId, fromPatientId: otherId },
    })),
  );
  for (const v of moved) await visitSignal(tx, tenantId, v.id, v.version);
}

/**
 * The problem list (A-07-04): the other chart's problems, active and resolved, join the kept
 * chart's as they are. The version moves, so a problem opened before the merge answers 409 `stale`;
 * an audit row each keeps the chart it came from, as for visits.
 */
async function moveProblems(
  tx: Tx,
  { tenantId, keepId, otherId, actorId, requestId }: MergeContext,
): Promise<void> {
  const moved = await tx
    .update(chartProblem)
    .set({ patientId: keepId, version: sql`${chartProblem.version} + 1` })
    .where(and(eq(chartProblem.tenantId, tenantId), eq(chartProblem.patientId, otherId)))
    .returning({ id: chartProblem.id });
  if (moved.length === 0) return;
  await tx.insert(auditEvent).values(
    moved.map((p) => ({
      tenantId,
      actorId,
      targetId: p.id,
      event: 'clinical.problem_moved' as const,
      requestId,
      data: { patientId: keepId, fromPatientId: otherId },
    })),
  );
}

export const MERGE_STEPS: readonly MergeStep[] = [
  { constraint: 'patient_name_token_patient_fk', run: dropTokens },
  { constraint: 'patient_treating_doctor_patient_fk', run: joinDoctors },
  { constraint: 'patient_field_value_patient_fk', run: mergeFieldValues },
  { constraint: 'appointment_patient_fk', run: moveAppointments },
  { constraint: 'invoice_patient_fk', run: moveInvoices },
  { constraint: 'patient_duplicate_flag_patient_fk', run: keepFlags },
  { constraint: 'patient_duplicate_flag_candidate_fk', run: keepFlags },
  { constraint: 'receipt_patient_fk', run: keepReceipts },
  { constraint: 'patient_credit_entry_patient_fk', run: moveCredit },
  { constraint: 'visit_patient_fk', run: moveVisits },
  { constraint: 'chart_problem_patient_fk', run: moveProblems },
];

export const MERGE_STEP_KEYS: ReadonlySet<string> = new Set(MERGE_STEPS.map((s) => s.constraint));

/**
 * Throws, naming each, when a chart foreign key of the catalog has no merge step (the API does not
 * start; criterion 8).
 */
export function assertMergeStepsRegistered(keys: readonly ChartForeignKey[]): void {
  const missing = keys.filter((k) => !MERGE_STEP_KEYS.has(k.constraint));
  if (missing.length > 0) {
    const names = missing.map((k) => `${k.table}.${k.constraint}`).join(', ');
    throw new Error(`chart foreign keys without a merge step: ${names}`);
  }
}

/** Runs every step in order. */
export async function runMergeSteps(tx: Tx, merge: MergeContext): Promise<void> {
  for (const step of MERGE_STEPS) await step.run(tx, merge);
}
