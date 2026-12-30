// What gives way to work on the teeth (typed-lines.ts), put back once that work is undone (spec B-02b
// criterion 1; audit of B-02): reception finds on the draft what it had written there.
import { INVOICE_RULES } from '@shifa/contracts';
import { invoice, invoiceLine, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { type LineWriter, restate } from './draft-restate.ts';
import { draftFor, insertDraft, lineOf, openDraftsOf } from './invoice-drafts.ts';
import { discountOf } from './invoice-rules.ts';
import { type InvoiceRow, linesOf, moneyOf } from './invoices-store.ts';
import type { PricedLine } from './invoices-writes.ts';
import { labCostsIn } from './lab-costs.ts';
import { branchServices } from './services-store.ts';
import { counted, discountLeft, type LineLeft, type Typed, typedOn } from './typed-lines.ts';

/**
 * The work they gave way to was taken back: so many are on the drafts of `invoiceId`'s visit again, that
 * draft being the one its line left, with what reception had written on them. The lab costs no line
 * holds are returned.
 */
export async function giveTypedLines(
  tx: Tx,
  invoiceId: string,
  { serviceId, units, by: addedByMemberId }: Typed,
  writer: LineWriter,
  left: readonly LineLeft[],
): Promise<readonly LineLeft[]> {
  const [from] = await tx.select().from(invoice).where(eq(invoice.id, invoiceId));
  if (from?.state !== 'draft') throw new Error('typed lines go back to a draft');
  const { visitId, appointmentId, patientId, branchId, doctorMemberId } = from;
  const subject = { appointmentId, visitId };
  const drafts = await openDraftsOf(tx, subject);
  const line = (await typedOn(tx, drafts, serviceId)).find(
    (l) => l.addedByMemberId === addedByMemberId && l.quantity + units <= INVOICE_RULES.quantityMax,
  );
  const on = drafts.find((d) => d.id === line?.invoiceId);
  if (line && on) {
    const now = counted(line, line.quantity + units);
    await tx.update(invoiceLine).set(now).where(eq(invoiceLine.id, line.id));
    await restate(tx, on, writer);
    return left;
  }
  const service = (await branchServices(tx, branchId)).find((s) => s.id === serviceId);
  // Not sold here any more: there is no price to put it back at.
  if (!service) return left;
  const m = await moneyOf(tx, writer.scope.tenantId, branchId, writer.clock);
  const { minor: labCostMinor, gone } = labCostsIn(
    left.map((l) => l.lab),
    service.currency,
    m,
  );
  const plain = lineOf(service, {
    ...{ source: addedByMemberId === null ? 'price_list' : 'visit', quantity: units },
    ...{ doctorMemberId: addedByMemberId ?? doctorMemberId, addedByMemberId },
  });
  const gross = plain.unitPriceMinor * BigInt(units);
  const discount = discountLeft(left, { serviceId, currency: service.currency }, gross);
  const back = { ...plain, labCostMinor, discount };
  const draft = draftFor(drafts, service.currency);
  if (draft) await putLine(tx, draft, back, writer);
  else {
    const opening = { ...subject, patientId, branchId, doctorMemberId };
    await insertDraft(tx, writer.scope, opening, [back], { m, at: writer.at });
  }
  return gone.map((lab) => ({ lab, discount: null }));
}

/** One more line on a draft that is held, in the draft's currency; null: it is full. */
export async function putLine(
  tx: Tx,
  row: InvoiceRow,
  line: PricedLine,
  writer: LineWriter,
): Promise<string | null> {
  const held = await linesOf(tx, [row.id]);
  if (held.length >= INVOICE_RULES.linesMax) return null;
  const { discount, unitPriceMinor, quantity, unitCurrency, ...of } = line;
  const gross = unitPriceMinor * BigInt(quantity);
  const [written] = await tx
    .insert(invoiceLine)
    .values({
      ...of,
      ...{ tenantId: row.tenantId, invoiceId: row.id, unitCurrency, unitPriceMinor, quantity },
      position: Math.max(-1, ...held.map((l) => l.position)) + 1,
      ...{ discountKind: discount?.kind ?? null, discountValue: discount?.value ?? null },
      ...{ grossMinor: gross, totalMinor: gross - discountOf(discount, gross) },
    })
    .returning({ id: invoiceLine.id });
  if (!written) throw new Error('a line not written');
  await restate(tx, row, writer, unitCurrency);
  return written.id;
}
