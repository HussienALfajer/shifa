// Billing's TREATMENT_LINES_PORT (spec B-02b criteria 7, 8, 13; slice B-02-07): what becomes of the work
// and the agreements an invoice charges when it is voided. With its lines on a draft again they go on
// being charged there, but for what was not done: that is left out, or has the units that were,
// whatever was decided of its row to review before. With no new draft the work waits in «حسابات تحتاج مراجعة», and what was agreed before it is only accepted.
import { Injectable } from '@nestjs/common';
import { dentalCharge, dentalDone, dentalDoneRecord, type Tx } from '@shifa/db';
import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import {
  type ChargedLine,
  type LineWriter,
  type PatientVisit,
  resizeTreatmentLine,
  type TreatmentLinesPort,
} from '../billing/index.ts';
import { visitBranches } from '../clinical/index.ts';
import { holdChart, holdMouth } from '../patients/index.ts';
import { chargedAhead } from './charged-ahead.ts';
import { itemsById, plansOfItems } from './plans-store.ts';
import { waitAgain } from './work-items.ts';
import { termsOf } from './work-prices.ts';
import {
  type ChargeRow,
  changeCharge,
  changeWork,
  chargesOf,
  type DoneRow,
  endCharge,
  endReview,
  openReview,
  openReviewsOf,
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
    const gone = charges.filter((c) => missing.get(c.id) === c.units);
    return new Set(gone.flatMap((c) => c.lineId ?? []));
  }

  async voided(
    tx: Tx,
    { scope, clock, at, requestId }: LineWriter,
    invoiceId: string,
    moved: ReadonlyMap<string, ChargedLine> | null,
  ): Promise<void> {
    const { charges, works, missing, reviews } = await heldOn(tx, invoiceId);
    const { tenantId, userId } = scope;
    const writer: Writer & LineWriter = { tenantId, userId, at, scope, clock, requestId };
    const lost = new Map<string, number>();
    for (const charge of charges) {
      const line = moved?.get(charge.lineId ?? '');
      const review = reviews.find((r) => r.chargeId === charge.id);
      if (line) {
        if (review?.cause === 'not_done') await endReview(tx, writer, review.id, 'gone');
        await this.#moved(tx, writer, charge, line, missing.get(charge.id) ?? 0);
        continue;
      }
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
    // Whoever ends the row charges it on the visit's draft, so it waits in the visit's branch.
    const branches = await visitBranches(
      tx,
      works.map((w) => w.visitId),
    );
    for (const work of works) {
      const units = lost.get(work.id);
      const branchId = branches.get(work.visitId);
      if (units === undefined) continue;
      if (branchId === undefined) throw new Error('work without its visit');
      await waits(tx, writer, work, { units, branchId });
    }
    await waitAgain(
      tx,
      charges.flatMap((c) => c.planItemId ?? []),
      at,
    );
  }

  chargedAhead(tx: Tx, visit: PatientVisit, serviceId: string): Promise<boolean> {
    return chargedAhead(tx, visit, serviceId);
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
  const works = await worksUnder(tx, charges);
  const missing = await notDone(tx, works);
  for (const { id, units } of await overWith(tx, charges, works)) missing.set(id, units);
  return { charges, works, missing, reviews };
}

/** Those of an agreement whose plan was stopped, with no work that stands: nobody will do it. */
async function overWith(
  tx: Tx,
  charges: readonly ChargeRow[],
  works: readonly DoneRow[],
): Promise<ChargeRow[]> {
  const waiting = charges.filter(
    (c) =>
      c.by === 'agreement' &&
      !works.some((w) => w.undoneAt === null && w.planItemId === c.planItemId),
  );
  const plans = await plansOfItems(
    tx,
    waiting.flatMap((c) => c.planItemId ?? []),
  );
  return waiting.filter((c) => {
    const of = c.planItemId === null ? undefined : plans.get(c.planItemId);
    return of !== undefined && of.plan.row.stoppedAt !== null;
  });
}

/**
 * By charge: how many of its units were taken back, by the work as it stands now. The units done are
 * covered by the agreement first, then by the visit's line, then by those of extra units, as
 * work-ledger.ts holds them. An agreement charges before the work, so with none it lacks
 * nothing while its plan goes on (`overWith`).
 */
async function notDone(tx: Tx, works: readonly DoneRow[]): Promise<Map<string, number>> {
  const itemIds = works.flatMap((w) => w.planItemId ?? []);
  const all = await chargesOf(tx, { doneIds: works.map((w) => w.id), itemIds });
  const missing = new Map<string, number>();
  for (const work of works) {
    const isDone = work.undoneAt === null;
    let left = isDone ? work.units : 0;
    const own = all.filter((c) => c.doneId === work.id);
    const held = [
      ...all.filter((c) => isDone && c.by === 'agreement' && c.planItemId === work.planItemId),
      ...own.filter((c) => c.by === 'visit'),
      ...own.filter((c) => c.by === 'extra'),
    ];
    for (const { id, units } of held) {
      const covered = Math.min(units, left);
      left -= covered;
      if (covered < units) missing.set(id, units - covered);
    }
  }
  return missing;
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
  // Nor did anything give way to it on the drafts there are now.
  const none = { typedServiceId: null, typedUnits: 0 };
  await changeWork(tx, work.id, { ...none, how: 'waits_for_review' });
  await openReview(tx, writer, {
    ...{ branchId, cause: 'not_charged', doneId: work.id, day: work.doneOn },
    units: units + (open?.units ?? 0),
  });
}
