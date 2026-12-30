// The lines of dental treatments on the invoices of a visit (spec B-02b criteria 1, 3, 4, 8, 14; slice
// B-02-07), for the module of the plans inside its transaction, which holds the visit and the mouth:
// * a line goes on the visit's draft in its own currency, opened if there is none, and never needs a
//   rate; the draft's other lines keep their stored amounts, so no rule of billing can refuse work
//   that was done: a full draft answers null;
// * whichever write opens the visit's first invoice puts the visit type's service on the draft of its
//   own currency, as a doctor's added service does;
// * a line leaves only a draft. Whose an issued one is may change from a moment on, by a dated row.
import { INVOICE_RULES, type InvoiceState, type Money } from '@shifa/contracts';
import { invoice, invoiceLine, invoiceLineDoctor, type Tx } from '@shifa/db';
import { type AgreedTerms, lineOfTerms } from '@shifa/dental-plans';
import type { Currency } from '@shifa/money';
import { and, desc, eq, inArray, ne, or } from 'drizzle-orm';
import { type LineWriter, restate } from './draft-restate.ts';
import {
  draftFor,
  fitting,
  insertDraft,
  lineOf,
  type NewDraft,
  ofSubject,
  openDraftsOf,
  typeService,
} from './invoice-drafts.ts';
import { type Discount, discountOf } from './invoice-rules.ts';
import { type LineRow, linesOf, money, moneyOf } from './invoices-store.ts';
import { isAgreed, keptLine, type PricedLine } from './invoices-writes.ts';
import { labCostsGone, labCostsIn } from './lab-costs.ts';
import { lineMoneyOf } from './plan-accounts.ts';
import { discountLeft, type LineLeft, leftBy, takeTypedLines } from './typed-lines.ts';
import { attended, type BilledVisit } from './visit-services.ts';

export interface TreatmentLine {
  readonly serviceId: string;
  readonly name: string;
  readonly priceSource: LineRow['priceSource'];
  readonly currency: Currency;
  readonly unitPrice: bigint;
  readonly units: number;
  /** All that is off it, of a plan's line. */
  readonly off: bigint;
  readonly treatment: 'plan' | 'chair';
}
export interface HeldInvoice {
  readonly id: string;
  readonly branchId: string;
  readonly state: InvoiceState;
}
const amountOff = (off: bigint): Discount | null =>
  off > 0n ? { kind: 'amount', value: off.toString() } : null;
/** As a line of the visit where this doctor did it. */
export const pricedTreatment = (line: TreatmentLine, doctorMemberId: string): PricedLine => ({
  ...{ serviceId: line.serviceId, name: line.name, priceSource: line.priceSource },
  ...{ unitCurrency: line.currency, unitPriceMinor: line.unitPrice, quantity: line.units },
  discount: amountOff(line.off),
  ...{ source: 'visit', labCostMinor: null, doctorMemberId, addedByMemberId: doctorMemberId },
  treatment: line.treatment,
});

/** The visit's invoices that stand and those of `ids`, held in one order until the transaction ends. */
export async function holdInvoices(
  tx: Tx,
  visit: Pick<BilledVisit, 'id' | 'appointmentId'> | null,
  ids: readonly string[],
): Promise<Map<string, HeldInvoice>> {
  const own = visit && ofSubject({ appointmentId: visit.appointmentId, visitId: visit.id });
  const named = ids.length > 0 ? inArray(invoice.id, [...new Set(ids)]) : undefined;
  const where = or(own ? and(own, ne(invoice.state, 'voided')) : undefined, named);
  if (!where) return new Map();
  const rows = await tx
    .select({ id: invoice.id, branchId: invoice.branchId, state: invoice.state })
    .from(invoice)
    .where(where)
    .orderBy(invoice.id)
    .for('update');
  return new Map(rows.map((r) => [r.id, r]));
}

/** The line on its draft; null: that draft is full. `left`: by the lines it takes the place of. */
export async function addTreatmentLine(
  tx: Tx,
  visit: BilledVisit,
  line: TreatmentLine,
  writer: LineWriter,
  before: readonly LineLeft[] = [],
): Promise<{ invoiceId: string; lineId: string } | null> {
  const { doctorMemberId, patientId, branchId, appointmentId } = visit;
  const subject = { appointmentId, visitId: visit.id };
  const m = await moneyOf(tx, writer.scope.tenantId, branchId, writer.clock);
  const left = [...(await takeTypedLines(tx, subject, line, writer)), ...before];
  const labs = left.map((l) => l.lab);
  const { minor: labCostMinor, gone } = labCostsIn(labs, line.currency, m);
  await labCostsGone(tx, writer, gone);
  const gross = line.unitPrice * BigInt(line.units);
  const own = pricedTreatment(line, doctorMemberId);
  // What reception took off the line stays off: a treatment of a plan has its agreed price.
  const discount = isAgreed(line)
    ? own.discount
    : (own.discount ?? discountLeft(left, line, gross));
  const priced = { ...own, labCostMinor, discount };
  const draft: NewDraft = { ...subject, patientId, branchId, doctorMemberId };
  const opening = (first: PricedLine) =>
    insertDraft(tx, writer.scope, draft, [first], { m, at: writer.at });
  if (await isFirst(tx, visit)) {
    // A consultation is charged once, whoever opens the visit's first invoice; a treatment that is
    // the type's own service is that charge.
    const type = await typeService(tx, branchId, visit.typeId);
    const own = { source: 'appointment_type', quantity: 1, addedByMemberId: null } as const;
    if (type && type.id !== line.serviceId && !(await writer.isAhead?.(type.id))) {
      await opening(lineOf(type, { ...own, doctorMemberId }));
    }
  }
  const find = async () => draftFor(await openDraftsOf(tx, subject), line.currency);
  let row = await find();
  if (!row) {
    const opened = await opening(priced);
    if (opened) {
      const [written] = await linesOf(tx, [opened.id]);
      if (!written) throw new Error('a treatment’s draft without its line');
      return { invoiceId: opened.id, lineId: written.id };
    }
    // Reception opened it at this moment.
    row = await find();
    if (!row) throw new Error('a visit’s draft neither opened nor found');
  }
  const held = await linesOf(tx, [row.id]);
  if (held.length >= INVOICE_RULES.linesMax) {
    const lost = labs.filter((l) => l !== null && !gone.includes(l));
    await labCostsGone(tx, writer, lost);
    return null;
  }
  const [written] = await tx
    .insert(invoiceLine)
    .values({
      ...{ tenantId: row.tenantId, invoiceId: row.id },
      position: Math.max(-1, ...held.map((l) => l.position)) + 1,
      ...{ serviceId: line.serviceId, name: line.name, source: 'visit' },
      ...{ priceSource: line.priceSource, unitCurrency: line.currency },
      ...{ unitPriceMinor: line.unitPrice, quantity: line.units },
      ...{ discountKind: discount?.kind ?? null, discountValue: discount?.value ?? null },
      ...{ grossMinor: gross, totalMinor: gross - discountOf(discount, gross), labCostMinor },
      ...{ doctorMemberId, addedByMemberId: doctorMemberId, treatment: line.treatment },
    })
    .returning({ id: invoiceLine.id });
  if (!written) throw new Error('a treatment’s line not written');
  await restate(tx, row, writer, line.currency);
  return { invoiceId: row.id, lineId: written.id };
}

/** The visit has no invoice yet, and it is one that is charged: nobody cancelled or missed it. */
async function isFirst(tx: Tx, visit: BilledVisit): Promise<boolean> {
  const own = ofSubject({ appointmentId: visit.appointmentId, visitId: visit.id });
  const [any] = await tx
    .select({ id: invoice.id })
    .from(invoice)
    .where(and(own, ne(invoice.state, 'voided')))
    .limit(1);
  return !any && (await attended(tx, visit));
}

/** Off a draft the caller holds; whatever it charged was let go before. What it had is the caller's. */
export async function removeTreatmentLine(
  tx: Tx,
  { invoiceId, lineId }: { readonly invoiceId: string; readonly lineId: string },
  writer: LineWriter,
): Promise<LineLeft | null> {
  const [row] = await tx.select().from(invoice).where(eq(invoice.id, invoiceId));
  if (row?.state !== 'draft') throw new Error('a line leaves only a draft');
  const [gone] = await tx.delete(invoiceLine).where(eq(invoiceLine.id, lineId)).returning();
  await restate(tx, row, writer);
  return gone ? leftBy(row, gone) : null;
}

/**
 * From `since` on what is collected on the line counts for this dentist (criterion 14). A draft has
 * collected nothing for anyone: there the line itself is theirs.
 */
export async function giveLineTo(
  tx: Tx,
  { scope }: Pick<LineWriter, 'scope'>,
  {
    lineId,
    doctorMemberId: next,
    since,
  }: { readonly lineId: string; readonly doctorMemberId: string; readonly since: Date },
): Promise<void> {
  const [line] = await tx
    .select({ doctorMemberId: invoiceLine.doctorMemberId, state: invoice.state })
    .from(invoiceLine)
    .innerJoin(invoice, eq(invoice.id, invoiceLine.invoiceId))
    .where(eq(invoiceLine.id, lineId));
  if (!line) throw new Error('a line charged and not found');
  if (line.state === 'draft') {
    await tx.update(invoiceLine).set({ doctorMemberId: next }).where(eq(invoiceLine.id, lineId));
    return;
  }
  const [last] = await tx
    .select({ doctorMemberId: invoiceLineDoctor.doctorMemberId, since: invoiceLineDoctor.since })
    .from(invoiceLineDoctor)
    .where(eq(invoiceLineDoctor.invoiceLineId, lineId))
    .orderBy(desc(invoiceLineDoctor.since), desc(invoiceLineDoctor.id))
    .limit(1);
  if ((last ?? line).doctorMemberId === next) return;
  const { tenantId, userId: createdBy } = scope;
  await tx.insert(invoiceLineDoctor).values({
    ...{ tenantId, invoiceLineId: lineId, doctorMemberId: next, createdBy },
    // They follow one another, whatever a device's clock said.
    since: last && last.since > since ? last.since : since,
  });
}

/**
 * A draft's line for another count of its treatment. `terms`: those of a plan's treatment, whose
 * discount the line has when it was charged at their price; a line of no plan keeps the discount it
 * was given, as far as it fits.
 */
export async function resizeTreatmentLine(
  tx: Tx,
  { invoiceId, lineId }: { readonly invoiceId: string; readonly lineId: string },
  { units, terms }: { readonly units: number; readonly terms: AgreedTerms | null },
  writer: LineWriter,
): Promise<void> {
  const [row] = await tx.select().from(invoice).where(eq(invoice.id, invoiceId));
  const [line] = await tx.select().from(invoiceLine).where(eq(invoiceLine.id, lineId));
  if (row?.state !== 'draft' || !line) throw new Error('a line changes only on a draft');
  const gross = line.unitPriceMinor * BigInt(units);
  const agreed =
    isAgreed(line) && line.discountKind !== null && line.unitPriceMinor === terms?.unitPrice;
  const own = isAgreed(line)
    ? amountOff(agreed ? lineOfTerms(terms, units).off : 0n)
    : keptLine(line).discount;
  const discount = fitting(own, [{ total: gross }]);
  const total = gross - discountOf(discount, gross);
  await tx
    .update(invoiceLine)
    .set({
      ...{ quantity: units, grossMinor: gross, totalMinor: total },
      ...{ discountKind: discount?.kind ?? null, discountValue: discount?.value ?? null },
    })
    .where(eq(invoiceLine.id, lineId));
  await restate(tx, row, writer);
}

/** What these lines cost now, by line. */
export async function lineCosts(tx: Tx, lineIds: readonly string[]): Promise<Map<string, Money>> {
  if (lineIds.length === 0) return new Map();
  const rows = await tx
    .select({ id: invoiceLine.id, invoiceId: invoiceLine.invoiceId })
    .from(invoiceLine)
    .where(inArray(invoiceLine.id, [...new Set(lineIds)]));
  const costs = await lineMoneyOf(
    tx,
    rows.map((r) => r.invoiceId),
  );
  return new Map(
    rows.flatMap(({ id }) => {
      const now = costs.get(id);
      return now ? [[id, money(now.currency, now.cost)] as const] : [];
    }),
  );
}
