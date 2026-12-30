// Billing's TREATMENT_LINES_PORT (spec B-02b criteria 7, 8, 13; slice B-02-07): what becomes of the work
// and the agreements an invoice charges when it is voided. With its lines on a draft again they go on
// being charged there, but for what was not done: that is left out, or has the units that were. With no
// new draft the work waits in «حسابات تحتاج مراجعة», and what was agreed before it is only accepted.
import { Injectable } from '@nestjs/common';
import { dentalCharge, dentalDone, dentalDoneRecord, type Tx } from '@shifa/db';
import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import {
  type ChargedLine,
  holdInvoices,
  type LineWriter,
  resizeTreatmentLine,
  type TreatmentLinesPort,
} from '../billing/index.ts';
import { holdChart, holdMouth } from '../patients/index.ts';
import { itemsById } from './plans-store.ts';
import { termsOf } from './work-prices.ts';
import {
  type ChargeRow,
  changeCharge,
  changeWork,
  type DoneRow,
  endCharge,
  endReview,
  openReview,
  openReviewsOf,
  type ReviewRow,
  type Writer,
} from './work-store.ts';

@Injectable()
export class HeldLines implements TreatmentLinesPort {
  async hold(tx: Tx, _: LineWriter['scope'], patientId: string): Promise<void> {
    await holdChart(tx, patientId);
    await holdMouth(tx, patientId);
  }

  async undone(tx: Tx, invoiceId: string): Promise<ReadonlySet<string>> {
    const { charges, missing } = await heldOn(tx, invoiceId);
    const gone = charges.filter((c) => missing.get(c.id)?.units === c.units);
    return new Set(gone.flatMap((c) => c.lineId ?? []));
  }

  async voided(
    tx: Tx,
    { scope, clock, at }: LineWriter,
    invoiceId: string,
    moved: ReadonlyMap<string, ChargedLine> | null,
  ): Promise<void> {
    const { charges, missing, reviews } = await heldOn(tx, invoiceId);
    const branchId = (await holdInvoices(tx, null, [invoiceId])).get(invoiceId)?.branchId;
    if (branchId === undefined) throw new Error('an invoice voided and not found');
    const { tenantId, userId } = scope;
    const writer: Writer & LineWriter = { tenantId, userId, at, scope, clock };
    const works = await worksUnder(tx, charges);
    const lost = new Map<string, number>();
    for (const charge of charges) {
      const lack = missing.get(charge.id);
      const line = moved?.get(charge.lineId ?? '');
      if (line) {
        if (lack) await endReview(tx, writer, lack.id, 'gone');
        await this.#moved(tx, writer, charge, line, lack?.units ?? 0);
        continue;
      }
      const review = reviews.find((r) => r.chargeId === charge.id);
      if (review) await endReview(tx, writer, review.id, 'gone');
      await endCharge(tx, writer, charge.id, 'voided');
      for (const work of works) {
        const isIts =
          charge.by === 'agreement'
            ? work.planItemId === charge.planItemId
            : work.id === charge.doneId;
        if (!isIts) continue;
        // Of an agreement, all that was done; else what this very line charged.
        const units = charge.by === 'agreement' ? work.units : charge.units;
        lost.set(work.id, (lost.get(work.id) ?? 0) + units);
      }
    }
    for (const work of works) {
      const units = lost.get(work.id);
      if (units !== undefined) await waits(tx, writer, work, { units, branchId });
    }
  }

  /** On its new line, for the units that were done of it. */
  async #moved(
    tx: Tx,
    writer: Writer & LineWriter,
    charge: ChargeRow,
    line: ChargedLine,
    missing: number,
  ): Promise<void> {
    const units = charge.units - missing;
    await changeCharge(tx, charge.id, { ...line, units });
    if (missing === 0) return;
    const { planItemId } = charge;
    const item =
      planItemId === null ? undefined : (await itemsById(tx, [planItemId])).get(planItemId);
    await resizeTreatmentLine(tx, line, { units, terms: item ? termsOf(item) : null }, writer);
  }
}

/** The charges in force on an invoice, and what of each was not done after all. */
async function heldOn(tx: Tx, invoiceId: string) {
  const charges = await tx
    .select()
    .from(dentalCharge)
    .where(
      and(
        eq(dentalCharge.invoiceId, invoiceId),
        isNull(dentalCharge.endedAt),
        isNotNull(dentalCharge.lineId),
      ),
    )
    .orderBy(dentalCharge.createdAt, dentalCharge.id);
  const reviews = await openReviewsOf(tx, { doneIds: [], chargeIds: charges.map((c) => c.id) });
  const missing = new Map<string, ReviewRow>();
  for (const r of reviews) {
    if (r.cause === 'not_done' && r.chargeId !== null) missing.set(r.chargeId, r);
  }
  return { charges, missing, reviews };
}

/** The works these charge: their own, and those done under their agreement. */
async function worksUnder(tx: Tx, charges: readonly ChargeRow[]): Promise<DoneRow[]> {
  const own = charges.flatMap((c) => c.doneId ?? []);
  const agreed = charges.flatMap((c) => (c.by === 'agreement' ? (c.planItemId ?? []) : []));
  const byId =
    own.length === 0 ? [] : await tx.select().from(dentalDone).where(inArray(dentalDone.id, own));
  const byItem =
    agreed.length === 0
      ? []
      : await tx
          .select()
          .from(dentalDone)
          .where(and(inArray(dentalDone.planItemId, agreed), isNull(dentalDone.undoneAt)));
  return [...new Map([...byId, ...byItem].map((w) => [w.id, w])).values()];
}

/** Nothing charges it any more. */
async function waits(
  tx: Tx,
  writer: Writer,
  work: DoneRow,
  { units, branchId }: { readonly units: number; readonly branchId: string },
): Promise<void> {
  if (work.undoneAt !== null) {
    // Taken back before: nothing of it is accounted for now.
    await tx
      .update(dentalDoneRecord)
      .set({ held: false })
      .where(eq(dentalDoneRecord.doneId, work.id));
    return;
  }
  const [open] = await openReviewsOf(tx, { doneIds: [work.id], chargeIds: [] });
  if (open) await endReview(tx, writer, open.id, 'gone');
  await changeWork(tx, work.id, { how: 'waits_for_review' });
  await openReview(tx, writer, {
    ...{ branchId, cause: 'not_charged', doneId: work.id, day: work.doneOn },
    units: units + (open?.units ?? 0),
  });
}
