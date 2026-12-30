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
import { type Currency, Decimal, dec } from '@shifa/money';
import { and, desc, eq, inArray, isNull, ne, notInArray, or } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { storedDiscount } from './invoice-checks.ts';
import {
  approvalLeft,
  draftFor,
  fitting,
  type InvoiceSubject,
  insertDraft,
  lineOf,
  type NewDraft,
  ofSubject,
  openDraftsOf,
  typeService,
} from './invoice-drafts.ts';
import {
  baseTotalOf,
  type Discount,
  discountOf,
  discountShare,
  totalsOf,
} from './invoice-rules.ts';
import {
  type BranchMoney,
  type InvoiceRow,
  type LineRow,
  linesOf,
  money,
  moneyOf,
} from './invoices-store.ts';
import { isAgreed, keptLine, type PricedLine, saveInvoice, totalsSet } from './invoices-writes.ts';
import { type LabCost, labCostOn, labCostsGone, labCostsIn } from './lab-costs.ts';
import { lineMoneyOf } from './plan-accounts.ts';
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
/** Who writes, and when. */
export interface LineWriter {
  readonly requestId: string;
  readonly scope: RequestScope;
  readonly clock: Clock;
  readonly at: Date;
}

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

/** The draft's totals from its lines as they are stored: nothing is priced or converted again. */
function restated(row: InvoiceRow, lines: readonly LineRow[], m: BranchMoney) {
  const amounts = lines.map((l) => {
    const [gross, total] = [l.grossMinor, l.totalMinor];
    const off = dec(gross - total);
    return {
      ...{ gross, total, agreed: isAgreed(l), exactGross: dec(gross), exactTotal: dec(total) },
      ownShare: gross === 0n ? new Decimal(0) : off.times(100).dividedBy(dec(gross)),
    };
  });
  // An amount larger than the lines it was given on is what is left of them.
  const discount = fitting(storedDiscount(row), amounts);
  const totals = totalsOf(amounts, discount);
  return {
    p: {
      totals,
      share: discountShare(amounts, discount),
      base: baseTotalOf(m.base, m.rates, row.currency, totals.total),
    },
    discount,
  };
}

async function restate(
  tx: Tx,
  row: InvoiceRow,
  { scope, clock, at }: LineWriter,
  currency = row.currency,
): Promise<InvoiceRow> {
  const m = await moneyOf(tx, row.tenantId, row.branchId, clock);
  const lines = await linesOf(tx, [row.id]);
  const { p, discount } = restated({ ...row, currency }, lines, m);
  return saveInvoice(tx, row, scope, at, {
    currency,
    // An empty draft takes the currency of its next line, unless a payment fixed it.
    currencyChosen: lines.length > 0 || row.currencyLock !== null || row.paidMinor > 0n,
    discountKind: discount?.kind ?? null,
    discountValue: discount?.value ?? null,
    discountPct: p.share.toString(),
    ...approvalLeft(row, p),
    ...totalsSet(p, m),
  });
}

/** The line on its draft; null: that draft is full. `lab`: of the line it takes the place of. */
export async function addTreatmentLine(
  tx: Tx,
  visit: BilledVisit,
  line: TreatmentLine,
  writer: LineWriter,
  lab: readonly LabCost[] = [],
): Promise<{ invoiceId: string; lineId: string } | null> {
  const { doctorMemberId, patientId, branchId, appointmentId } = visit;
  const subject = { appointmentId, visitId: visit.id };
  const m = await moneyOf(tx, writer.scope.tenantId, branchId, writer.clock);
  const labs = [await takeTypeLine(tx, subject, line.serviceId, writer), ...lab];
  const { minor: labCostMinor, gone } = labCostsIn(labs, line.currency, m);
  await labCostsGone(tx, writer, gone);
  const priced = { ...pricedTreatment(line, doctorMemberId), labCostMinor };
  const draft: NewDraft = { ...subject, patientId, branchId, doctorMemberId };
  const opening = (first: PricedLine) =>
    insertDraft(tx, writer.scope, draft, [first], { m, at: writer.at });
  if (await isFirst(tx, visit)) {
    // A consultation is charged once, whoever opens the visit's first invoice; a treatment that is
    // the type's own service is that charge.
    const type = await typeService(tx, branchId, visit.typeId);
    const own = { source: 'appointment_type', quantity: 1, addedByMemberId: null } as const;
    if (type && type.id !== line.serviceId) {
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
  const gross = line.unitPrice * BigInt(line.units);
  const [written] = await tx
    .insert(invoiceLine)
    .values({
      ...{ tenantId: row.tenantId, invoiceId: row.id },
      position: Math.max(-1, ...held.map((l) => l.position)) + 1,
      ...{ serviceId: line.serviceId, name: line.name, source: 'visit' },
      ...{ priceSource: line.priceSource, unitCurrency: line.currency },
      ...{ unitPriceMinor: line.unitPrice, quantity: line.units },
      discountKind: priced.discount?.kind ?? null,
      discountValue: priced.discount?.value ?? null,
      ...{ grossMinor: gross, totalMinor: gross - line.off, labCostMinor },
      ...{ doctorMemberId, addedByMemberId: doctorMemberId, treatment: line.treatment },
    })
    .returning({ id: invoiceLine.id });
  if (!written) throw new Error('a treatment’s line not written');
  await restate(tx, row, writer, line.currency);
  return { invoiceId: row.id, lineId: written.id };
}

const isTypesOwn = (serviceId: string) =>
  and(
    eq(invoiceLine.serviceId, serviceId),
    eq(invoiceLine.source, 'appointment_type'),
    isNull(invoiceLine.treatment),
  );

/**
 * The line a visit's type put on its draft for the very service that was done goes: it is charged once,
 * as it was done. What reception wrote as its lab cost, for the line that takes its place.
 */
async function takeTypeLine(
  tx: Tx,
  subject: InvoiceSubject,
  serviceId: string,
  writer: LineWriter,
): Promise<LabCost | null> {
  const drafts = await openDraftsOf(tx, subject);
  if (drafts.length === 0) return null;
  const ids = drafts.map((d) => d.id);
  const [own] = await tx
    .select()
    .from(invoiceLine)
    .where(and(inArray(invoiceLine.invoiceId, ids), isTypesOwn(serviceId)))
    .orderBy(invoiceLine.id)
    .limit(1);
  const draft = drafts.find((d) => d.id === own?.invoiceId);
  if (!own || !draft) return null;
  await tx.delete(invoiceLine).where(eq(invoiceLine.id, own.id));
  await restate(tx, draft, writer);
  return labCostOn(draft, own.labCostMinor);
}

/** Whether an issued invoice of the visit charges this service as the one of the visit's type. */
export async function issuedAsType(
  tx: Tx,
  visit: Pick<BilledVisit, 'id' | 'appointmentId'>,
  serviceId: string,
): Promise<boolean> {
  const own = ofSubject({ appointmentId: visit.appointmentId, visitId: visit.id });
  const [line] = await tx
    .select({ id: invoiceLine.id })
    .from(invoiceLine)
    .innerJoin(invoice, eq(invoice.id, invoiceLine.invoiceId))
    .where(and(own, notInArray(invoice.state, ['draft', 'voided']), isTypesOwn(serviceId)))
    .limit(1);
  return line !== undefined;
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

/** Off a draft the caller holds; whatever it charged was let go before. Its lab cost is the caller's. */
export async function removeTreatmentLine(
  tx: Tx,
  { invoiceId, lineId }: { readonly invoiceId: string; readonly lineId: string },
  writer: LineWriter,
): Promise<LabCost | null> {
  const [row] = await tx.select().from(invoice).where(eq(invoice.id, invoiceId));
  if (row?.state !== 'draft') throw new Error('a line leaves only a draft');
  const [gone] = await tx
    .delete(invoiceLine)
    .where(eq(invoiceLine.id, lineId))
    .returning({ lab: invoiceLine.labCostMinor });
  await restate(tx, row, writer);
  return labCostOn(row, gone?.lab ?? null);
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
