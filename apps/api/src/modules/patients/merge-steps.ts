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
  chartLinkAttempt,
  healthSharing,
  invoice,
  message,
  onlineChart,
  patientCreditEntry,
  patientNameToken,
  patientTreatingDoctor,
  type Tx,
  uploadSession,
} from '@shifa/db';
import { and, eq, inArray, ne, sql } from 'drizzle-orm';
import { mergeFieldValues } from './fields/field-merge.ts';
import { moveLinks } from './link-changes.ts';
import {
  moveAttachments,
  moveDocuments,
  moveHistory,
  moveProblems,
  moveReports,
  moveVisits,
} from './merge-clinical.ts';
import { moveMouthRelease } from './merge-mouth-release.ts';
import { moveConsents, movePlans } from './merge-plans.ts';

/** The two charts of a merge, in the clinic of `tx`. */
export interface MergeContext {
  readonly tenantId: string;
  readonly keepId: string;
  readonly otherId: string;
  /** The user who merges (a step's history rows name them; A-04-05). */
  readonly actorId: string;
  readonly requestId: string;
  /** The merge's time by the API's clock (A-07-05). */
  readonly at: Date;
}

export interface MergeStep {
  /** The chart foreign key this step answers for. */
  readonly constraint: string;
  readonly run: (tx: Tx, merge: MergeContext) => Promise<void>;
}

/** Treating doctors (A-03-04): the other's doctors join the kept list once; its rows go. */
export async function joinDoctors(
  tx: Tx,
  { tenantId, keepId, otherId }: MergeContext,
): Promise<void> {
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
export async function moveAppointments(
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
 * Uploads (A-07-08): one on its way goes on for the kept chart, and all count in its daily limit.
 */
async function moveUploads(tx: Tx, { tenantId, keepId, otherId }: MergeContext): Promise<void> {
  await tx
    .update(uploadSession)
    .set({ patientId: keepId })
    .where(and(eq(uploadSession.tenantId, tenantId), eq(uploadSession.patientId, otherId)));
}

/**
 * Messages (A-09-03): the other chart's go on for the kept one, to the phone it has when they leave.
 * An installment's reminder is one per chart and day, so one still waiting is dropped and planned
 * again for the kept chart; one that went counts as the kept chart's, which hears nothing twice.
 */
export async function moveMessages(
  tx: Tx,
  { tenantId, keepId, otherId, at }: MergeContext,
): Promise<void> {
  const others = and(eq(message.tenantId, tenantId), eq(message.patientId, otherId));
  await tx
    .update(message)
    .set({ state: 'dropped', reason: 'changed', updatedAt: at })
    .where(and(others, eq(message.event, 'installment'), eq(message.state, 'waiting')));
  const kept = await tx
    .select({ day: message.dueDay })
    .from(message)
    .where(
      and(
        eq(message.tenantId, tenantId),
        eq(message.patientId, keepId),
        eq(message.event, 'installment'),
      ),
    );
  const went = await tx
    .select({ id: message.id, day: message.dueDay })
    .from(message)
    .where(and(others, eq(message.event, 'installment'), ne(message.state, 'dropped')));
  const days = new Set(kept.map((k) => k.day));
  for (const { id, day } of went) {
    if (day === null || days.has(day)) continue;
    await tx
      .update(message)
      .set({ key: `installment:${keepId}:${day}` })
      .where(and(eq(message.tenantId, tenantId), eq(message.id, id)));
  }
  await tx.update(message).set({ patientId: keepId }).where(others);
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
 * The chart a visit, a history item, an attachment or a document was first written on (`from_patient_id`,
 * A-07-05, A-07-09), set by an earlier merge: it still names where the row came from. `moveVisits`,
 * `moveHistory`, `moveAttachments`, `moveDocuments`, `movePlans` and `moveConsents` set it.
 */
const keepOrigin = (): Promise<void> => Promise.resolve();

/**
 * Reviews of the history (A-07-05): append-only, kept on the chart reviewed, since the other's
 * says nothing of the kept chart. The kept chart's own no longer counts once items joined it after
 * (`history_item.joined_at`).
 */
const keepReviews = (): Promise<void> => Promise.resolve();

/**
 * Links of patients' accounts (A-11a-04): they go on with the kept chart. Those that its phone or
 * birth year does not carry were ended or closed before the steps (`settleMergedLinks`).
 */
const moveAccountLinks = (tx: Tx, merge: MergeContext): Promise<void> =>
  moveLinks(
    tx,
    {
      scope: { tenantId: merge.tenantId, branchId: null, userId: merge.actorId },
      requestId: merge.requestId,
      now: merge.at,
    },
    { from: merge.otherId, to: merge.keepId },
  );

/** Tries to link the other chart (A-11b-04) go on against the kept one, the more of the two. */
async function moveLinkTries(tx: Tx, { keepId, otherId }: MergeContext): Promise<void> {
  const rows = await tx
    .select()
    .from(chartLinkAttempt)
    .where(inArray(chartLinkAttempt.patientId, [keepId, otherId]));
  for (const row of rows.filter((r) => r.patientId === otherId)) {
    const kept = rows.find((r) => r.patientId === keepId && r.phoneHmac === row.phoneHmac);
    const drop = kept && (kept.misses < row.misses ? kept : row);
    if (drop) await tx.delete(chartLinkAttempt).where(eq(chartLinkAttempt.id, drop.id));
    if (drop?.id === row.id) continue;
    await tx
      .update(chartLinkAttempt)
      .set({ patientId: keepId })
      .where(eq(chartLinkAttempt.id, row.id));
  }
}

/** Where a person's own health answers go (A-11b-04): to the kept chart, as the history did. */
export async function moveSharing(
  tx: Tx,
  { keepId, otherId }: Pick<MergeContext, 'keepId' | 'otherId'>,
): Promise<void> {
  await tx
    .update(healthSharing)
    .set({ patientId: keepId })
    .where(eq(healthSharing.patientId, otherId));
}

/**
 * Charts that looked like the other one look like the kept one now; the kept chart itself no longer
 * looks like any (A-11a-04). Where a chart was made online stays its own.
 */
async function moveSimilar(tx: Tx, { tenantId, keepId, otherId }: MergeContext): Promise<void> {
  const others = and(eq(onlineChart.tenantId, tenantId), eq(onlineChart.similarId, otherId));
  await tx
    .update(onlineChart)
    .set({ similarId: null })
    .where(and(others, eq(onlineChart.patientId, keepId)));
  await tx.update(onlineChart).set({ similarId: keepId }).where(others);
}

const keepOnlineOrigin = (): Promise<void> => Promise.resolve();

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
  { constraint: 'visit_from_patient_fk', run: keepOrigin },
  // After the visits it was sent from: the database asks where they are.
  { constraint: 'patient_release_patient_fk', run: moveMouthRelease },
  { constraint: 'chart_problem_patient_fk', run: moveProblems },
  { constraint: 'history_item_patient_fk', run: moveHistory },
  { constraint: 'history_item_from_patient_fk', run: keepOrigin },
  { constraint: 'history_review_patient_fk', run: keepReviews },
  { constraint: 'upload_session_patient_fk', run: moveUploads },
  { constraint: 'attachment_patient_fk', run: moveAttachments },
  { constraint: 'attachment_from_patient_fk', run: keepOrigin },
  { constraint: 'clinical_document_patient_fk', run: moveDocuments },
  { constraint: 'clinical_document_from_patient_fk', run: keepOrigin },
  // After the papers of its offers: the database asks where they are.
  { constraint: 'dental_plan_patient_fk', run: movePlans },
  { constraint: 'dental_plan_from_patient_fk', run: keepOrigin },
  // After its paper and the photo of a signed one, for the same reason.
  { constraint: 'dental_consent_patient_fk', run: moveConsents },
  { constraint: 'dental_consent_from_patient_fk', run: keepOrigin },
  { constraint: 'report_draft_patient_fk', run: moveReports },
  { constraint: 'message_patient_fk', run: moveMessages },
  { constraint: 'chart_link_patient_fk', run: moveAccountLinks },
  { constraint: 'chart_link_attempt_patient_fk', run: moveLinkTries },
  { constraint: 'health_sharing_patient_fk', run: moveSharing },
  { constraint: 'online_chart_patient_fk', run: keepOnlineOrigin },
  { constraint: 'online_chart_similar_fk', run: moveSimilar },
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
