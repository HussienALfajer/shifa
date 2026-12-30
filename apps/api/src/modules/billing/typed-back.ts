// What gives way to work on the teeth (typed-lines.ts), put back once that work is undone (spec B-02b
// criterion 1; audit of B-02): reception finds on the draft what it had written there.
import { INVOICE_RULES } from '@shifa/contracts';
import { invoiceLine, type Tx } from '@shifa/db';
import { eq } from 'drizzle-orm';
import { type LineWriter, restate } from './draft-restate.ts';
import { draftFor, insertDraft, lineOf, openDraftsOf } from './invoice-drafts.ts';
import { discountOf } from './invoice-rules.ts';
import { type InvoiceRow, linesOf, moneyOf } from './invoices-store.ts';
import type { PricedLine } from './invoices-writes.ts';
import { labCostsIn } from './lab-costs.ts';
import { branchServices } from './services-store.ts';
import { counted, discountLeft, type LineLeft, typedOn } from './typed-lines.ts';
import type { BilledVisit } from './visit-services.ts';

/**
 * The work they gave way to was taken back: so many are on the visit's draft again, with what reception
 * had written on them. The lab costs no line holds are returned.
 */
export async function giveTypedLines(
  tx: Tx,
  visit: BilledVisit,
  { serviceId, units }: { readonly serviceId: string; readonly units: number },
  writer: LineWriter,
  left: readonly LineLeft[],
): Promise<readonly LineLeft[]> {
  const { id: visitId, appointmentId, patientId, branchId, doctorMemberId } = visit;
  const subject = { appointmentId, visitId };
  const drafts = await openDraftsOf(tx, subject);
  const [line] = drafts.length === 0 ? [] : await typedOn(tx, drafts, serviceId);
  const on = drafts.find((d) => d.id === line?.invoiceId);
  if (line && on && line.quantity + units <= INVOICE_RULES.quantityMax) {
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
    ...{ source: 'price_list', quantity: units, doctorMemberId, addedByMemberId: null },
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
