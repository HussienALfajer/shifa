// The rows of «حسابات تحتاج مراجعة» with what each is about (spec B-02b criteria 8, 11, 15; slice
// B-02-07): work on no invoice, or a charge of what is not done.
import { NotFoundException } from '@nestjs/common';
import { dentalCharge, dentalDone, dentalReview, type Tx } from '@shifa/db';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { type InvoiceHead, invoiceHeads } from '../billing/index.ts';
import { lockVisit, visitBranches, visitCharts } from '../clinical/index.ts';
import { holdChart, holdMouth } from '../patients/index.ts';
import type { ChargeRow, DoneRow, ReviewRow } from './work-store.ts';

type VisitRow = NonNullable<Awaited<ReturnType<typeof lockVisit>>>;
export interface ReviewOn {
  readonly row: ReviewRow;
  readonly patientId: string;
  /** Whose prices its work is charged at: the branch of the visit it was done in, wherever it waits. */
  readonly pricedIn: string;
  /** The work; of a charge, what it was charged with: null for an agreement. */
  readonly work: DoneRow | null;
  readonly charge: ChargeRow | null;
  /** What `charge` is on. */
  readonly invoice: InvoiceHead | null;
}

/** Those that wait in these branches, the oldest first. */
export async function waitingReviews(tx: Tx, branchIds: readonly string[]): Promise<ReviewOn[]> {
  if (branchIds.length === 0) return [];
  const rows = await tx
    .select()
    .from(dentalReview)
    .where(and(inArray(dentalReview.branchId, [...branchIds]), isNull(dentalReview.endedAt)))
    .orderBy(asc(dentalReview.openedAt), asc(dentalReview.id));
  return about(tx, rows);
}
export async function reviewNow(tx: Tx, id: string): Promise<ReviewOn | undefined> {
  const rows = await tx.select().from(dentalReview).where(eq(dentalReview.id, id));
  return (await about(tx, rows))[0];
}

async function about(tx: Tx, rows: readonly ReviewRow[]): Promise<ReviewOn[]> {
  const chargeIds = rows.flatMap((r) => r.chargeId ?? []);
  const charges =
    chargeIds.length === 0
      ? []
      : await tx.select().from(dentalCharge).where(inArray(dentalCharge.id, chargeIds));
  const doneIds = [...rows, ...charges].flatMap((r) => r.doneId ?? []);
  const works =
    doneIds.length === 0
      ? []
      : await tx.select().from(dentalDone).where(inArray(dentalDone.id, doneIds));
  const heads = await invoiceHeads(
    tx,
    charges.map((c) => c.invoiceId),
  );
  const visitIds = works.map((w) => w.visitId);
  const charts = await visitCharts(tx, visitIds);
  const branches = await visitBranches(tx, visitIds);
  const chargeBy = new Map(charges.map((c) => [c.id, c]));
  const workBy = new Map(works.map((w) => [w.id, w]));
  return rows.map((row) => {
    const charge = chargeBy.get(row.chargeId ?? '') ?? null;
    const work = workBy.get(row.doneId ?? charge?.doneId ?? '') ?? null;
    const invoice = (charge && heads.get(charge.invoiceId)) ?? null;
    const patientId = invoice?.patientId ?? charts.get(work?.visitId ?? '');
    if (patientId === undefined) throw new Error('a row to review and nobody it is of');
    const pricedIn = branches.get(work?.visitId ?? '') ?? row.branchId;
    return { row, patientId, pricedIn, work, charge, invoice };
  });
}

/** A row held for its end. */
export interface HeldReview {
  readonly review: ReviewOn;
  /** Of the work that is on no invoice. */
  readonly visit: VisitRow | null;
}
/** The chart, the visit of the work, the mouth: a merge that was faster took them along, so again. */
export async function holdReview(tx: Tx, id: string): Promise<HeldReview> {
  let review = await reviewNow(tx, id);
  for (let hop = 0; review && hop < 5; hop += 1) {
    const { work, charge } = review;
    const visit = work && !charge ? ((await lockVisit(tx, work.visitId)) ?? null) : null;
    const patientId = visit?.patientId ?? review.patientId;
    if (!visit) await holdChart(tx, patientId);
    await holdMouth(tx, patientId);
    review = await reviewNow(tx, id);
    if (review?.patientId === patientId) return { review, visit };
  }
  throw new NotFoundException();
}
