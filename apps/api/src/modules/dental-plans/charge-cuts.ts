// Charges that end because what they are for will not be done (spec B-02b criteria 17–21; slice
// B-02-07): off a draft the line leaves; an issued invoice is reduced by its units. Used by the stop of a
// plan and by a row of «حسابات تحتاج مراجعة» that ends so. The caller holds the mouth.
import { dentalDone, dentalDoneRecord, type Tx } from '@shifa/db';
import { and, eq, inArray, isNotNull, or } from 'drizzle-orm';
import {
  type CutInvoice,
  cutInvoices,
  labCostsGone,
  type Reducing,
  reduceInvoice,
  removeTreatmentLine,
} from '../billing/index.ts';
import { type ChargeRow, changeCharge, chargesOf, endCharge } from './work-store.ts';

export interface ChargeCut {
  readonly charge: ChargeRow;
  /** All of it, or some. */
  readonly units: number;
}

/** What it does to each invoice; `lock`: they are held until the transaction ends. */
export function cutsOf(
  tx: Tx,
  cuts: readonly ChargeCut[],
  { lock }: { readonly lock: boolean },
): Promise<CutInvoice[]> {
  const byInvoice = Map.groupBy(cuts, (c) => c.charge.invoiceId);
  const lines = [...byInvoice].map(
    ([id, of]) => [id, of.map(({ charge, units }) => ({ id: lineOf(charge), units }))] as const,
  );
  return cutInvoices(tx, new Map(lines), { lock });
}
const lineOf = ({ lineId }: ChargeRow): string => {
  if (lineId === null) throw new Error('a charge in force without its line');
  return lineId;
};

/** Written in the order the invoices are held. */
export async function cut(
  tx: Tx,
  by: Reducing,
  cuts: readonly ChargeCut[],
  invoices: readonly CutInvoice[],
): Promise<void> {
  const { at, clock, who, requestId } = by;
  const writer = { scope: who.scope, clock, at, requestId };
  for (const { invoice, reduction } of invoices) {
    const own = cuts.filter((c) => c.charge.invoiceId === invoice.id);
    if (reduction) await reduceInvoice(tx, by, reduction);
    for (const { charge, units } of own) {
      const lineId = lineOf(charge);
      if (units < charge.units) await changeCharge(tx, charge.id, { units: charge.units - units });
      else await endCharge(tx, { at }, charge.id, reduction ? 'reduced' : 'undone');
      if (!reduction) {
        const line = { invoiceId: invoice.id, lineId };
        const left = await removeTreatmentLine(tx, line, writer);
        await labCostsGone(tx, writer, [left?.lab ?? null]);
      }
    }
  }
  await letGo(tx, cuts);
}

/** Work taken back that nothing charges any more: done again, it is accounted for anew. */
async function letGo(tx: Tx, cuts: readonly ChargeCut[]): Promise<void> {
  const doneIds = cuts.flatMap((c) => c.charge.doneId ?? []);
  const itemIds = cuts.flatMap((c) => c.charge.planItemId ?? []);
  // Without either the query below would be of the whole clinic's.
  if (doneIds.length + itemIds.length === 0) return;
  const works = await tx
    .select({ id: dentalDone.id, itemId: dentalDone.planItemId })
    .from(dentalDone)
    .where(
      and(
        isNotNull(dentalDone.undoneAt),
        or(
          doneIds.length > 0 ? inArray(dentalDone.id, doneIds) : undefined,
          itemIds.length > 0 ? inArray(dentalDone.planItemId, itemIds) : undefined,
        ),
      ),
    );
  if (works.length === 0) return;
  const left = await chargesOf(tx, { doneIds: works.map((w) => w.id), itemIds });
  const free = works.filter(
    ({ id, itemId }) =>
      !left.some((c) => c.doneId === id || (c.by === 'agreement' && c.planItemId === itemId)),
  );
  for (const { id } of free) {
    await tx.update(dentalDoneRecord).set({ held: false }).where(eq(dentalDoneRecord.doneId, id));
  }
}
