// The lines of a visit that name a service and no work (spec B-02b criterion 1; slice B-02-07): what
// the visit's type put there, a doctor's service card, or reception in the drawer. Once that service
// is done on the teeth it is charged as it was done, so on a draft they give way to it, count for
// count; on an issued invoice they stay, and whoever reviews the accounts says whether it is one charge
// or two.
import { invoice, invoiceLine, type Tx } from '@shifa/db';
import { type Currency, dec, toMinor } from '@shifa/money';
import { and, eq, inArray, isNull, notInArray, sql } from 'drizzle-orm';
import { type LineWriter, restate } from './draft-restate.ts';
import { fitting, type InvoiceSubject, ofSubject, openDraftsOf } from './invoice-drafts.ts';
import { type Discount, discountOf } from './invoice-rules.ts';
import type { InvoiceRow, LineRow } from './invoices-store.ts';
import { keptLine } from './invoices-writes.ts';
import { type LabCost, labCostOn } from './lab-costs.ts';

/** What reception wrote on a line that left its draft, for the one that takes its place. */
export interface LineLeft {
  readonly lab: LabCost | null;
  /** On the line of a plan's treatment it is the offer's, and goes with it. */
  readonly discount: {
    readonly serviceId: string;
    readonly currency: Currency;
    readonly of: Discount;
  } | null;
}
export function leftBy(
  draft: { readonly id: string; readonly currency: Currency },
  line: LineRow,
): LineLeft {
  const { serviceId, unitCurrency: currency } = line;
  const { discount: of } = keptLine(line);
  return {
    lab: labCostOn(draft, line.labCostMinor),
    discount: of && line.treatment !== 'plan' ? { serviceId, currency, of } : null,
  };
}
/** The discount a line of `gross` takes over from those it replaces. */
export function discountLeft(
  left: readonly LineLeft[],
  { serviceId, currency }: { readonly serviceId: string; readonly currency: Currency },
  gross: bigint,
): Discount | null {
  const its = left.find(
    ({ discount: d }) =>
      d?.serviceId === serviceId && (d.of.kind === 'percent' || d.currency === currency),
  );
  return fitting(its?.discount?.of ?? null, [{ total: gross }]);
}

const typed = (serviceId: string) =>
  and(eq(invoiceLine.serviceId, serviceId), isNull(invoiceLine.treatment));

/** Those of a service on these drafts, the type's own first. */
export const typedOn = (tx: Tx, drafts: readonly InvoiceRow[], serviceId: string) => {
  const ids = drafts.map((d) => d.id);
  const { source, position, id } = invoiceLine;
  return tx
    .select()
    .from(invoiceLine)
    .where(and(inArray(invoiceLine.invoiceId, ids), typed(serviceId)))
    .orderBy(sql`${source} <> 'appointment_type'`, position, id);
};

/** What gave way to work, to be put back with it: so many of a service, and who had added them. */
export interface Typed {
  readonly serviceId: string;
  readonly units: number;
  /** A doctor, by a card of the visit; null: reception, or the visit's type. */
  readonly by: string | null;
}

/** Takes `units` of them off the visit's drafts, as far as there are. */
export async function takeTypedLines(
  tx: Tx,
  subject: InvoiceSubject,
  { serviceId, units }: { readonly serviceId: string; readonly units: number },
  writer: LineWriter,
): Promise<{ readonly left: LineLeft[]; readonly typed: Typed }> {
  const drafts = units > 0 ? await openDraftsOf(tx, subject) : [];
  if (drafts.length === 0) return { left: [], typed: { serviceId, units: 0, by: null } };
  const rows = await typedOn(tx, drafts, serviceId);
  const taken: LineLeft[] = [];
  let left = units;
  const by = new Set<string | null>();
  for (const line of rows) {
    const draft = drafts.find((d) => d.id === line.invoiceId);
    if (left === 0 || !draft) break;
    by.add(line.addedByMemberId);
    if (line.quantity <= left) {
      left -= line.quantity;
      await tx.delete(invoiceLine).where(eq(invoiceLine.id, line.id));
      taken.push(leftBy(draft, line));
    } else {
      await tx
        .update(invoiceLine)
        .set(counted(line, line.quantity - left))
        .where(eq(invoiceLine.id, line.id));
      left = 0;
      // A share off each of them is off this one too; an amount stays with what is left of the line.
      const its = leftBy(draft, line);
      if (its.discount?.of.kind === 'percent') taken.push({ ...its, lab: null });
    }
  }
  for (const draft of drafts) {
    if (!rows.some((l) => l.invoiceId === draft.id)) continue;
    const [now] = await tx.select().from(invoice).where(eq(invoice.id, draft.id));
    if (now) await restate(tx, now, writer);
  }
  // Of two people, they are reception's: a doctor takes off only what they added.
  const [one = null] = by.size === 1 ? by : [];
  return { left: taken, typed: { serviceId, units: units - left, by: one } };
}

/** The line for another count of its service, at the rate it was converted at. */
export function counted(line: LineRow, quantity: number) {
  const own = line.unitPriceMinor * BigInt(quantity);
  const discount = fitting(keptLine(line).discount, [{ total: own }]);
  const gross = toMinor(dec(line.grossMinor).times(quantity).dividedBy(line.quantity));
  const share = own === 0n ? dec(0n) : dec(own - discountOf(discount, own)).dividedBy(dec(own));
  return {
    ...{ quantity, grossMinor: gross, totalMinor: toMinor(dec(gross).times(share)) },
    ...{ discountKind: discount?.kind ?? null, discountValue: discount?.value ?? null },
  };
}

/** How many of this service the visit's issued invoices charge without any work. */
export async function typedUnitsIssued(
  tx: Tx,
  subject: InvoiceSubject,
  serviceId: string,
): Promise<number> {
  const rows = await tx
    .select({ quantity: invoiceLine.quantity })
    .from(invoiceLine)
    .innerJoin(invoice, eq(invoice.id, invoiceLine.invoiceId))
    .where(
      and(ofSubject(subject), notInArray(invoice.state, ['draft', 'voided']), typed(serviceId)),
    );
  return rows.reduce((sum, r) => sum + r.quantity, 0);
}
