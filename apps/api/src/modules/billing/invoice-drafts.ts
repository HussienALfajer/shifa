// Opening and finding an appointment's or a visit's draft invoice (spec A-06 criterion 12; A-07
// criterion 17), for the drawer's `open`, a void that opens its lines again, and the services a
// doctor adds in the visit (visit-services.ts). One open draft per appointment and per visit in each
// currency (B-02b criterion 3): partial unique indexes, so of two writers at once the second takes
// the first one's draft.
import type { BranchService } from '@shifa/contracts';
import { INVOICE_RULES } from '@shifa/contracts';
import { invoice, type Tx } from '@shifa/db';
import { type Currency, dec } from '@shifa/money';
import { and, desc, eq, notInArray, or, type SQL } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { type Discount, discountableOf } from './invoice-rules.ts';
import { type BranchMoney, type InvoiceRow, type LineRow, linesOf } from './invoices-store.ts';
import {
  keptLine,
  type Priced,
  type PricedLine,
  priced,
  saveInvoice,
  signalInvoice,
  totalsSet,
  writeLines,
} from './invoices-writes.ts';
import { branchServices } from './services-store.ts';

/** What an invoice is for: an appointment, a visit, or both. */
export interface InvoiceSubject {
  readonly appointmentId: string | null;
  readonly visitId: string | null;
}

/** The invoices of the appointment or of the visit; undefined for neither. */
export function ofSubject({ appointmentId, visitId }: InvoiceSubject): SQL | undefined {
  return or(
    appointmentId === null ? undefined : eq(invoice.appointmentId, appointmentId),
    visitId === null ? undefined : eq(invoice.visitId, visitId),
  );
}

/** Its open drafts, one for each currency, the oldest first; locked until the transaction ends. */
export async function openDraftsOf(tx: Tx, subject: InvoiceSubject): Promise<InvoiceRow[]> {
  const of = ofSubject(subject);
  if (!of) return [];
  const rows = await tx
    .select()
    .from(invoice)
    .where(and(of, eq(invoice.state, 'draft')))
    .orderBy(invoice.id)
    .for('update');
  return rows.toSorted(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.id < b.id ? -1 : 1),
  );
}
export const openDraftOf = async (
  tx: Tx,
  subject: InvoiceSubject,
): Promise<InvoiceRow | undefined> => (await openDraftsOf(tx, subject))[0];

/**
 * The draft a line of `currency` goes on: the one that has it, empty or not (a visit has one in each
 * currency), else one that is empty and of none yet.
 */
export const draftFor = (
  drafts: readonly InvoiceRow[],
  currency: Currency,
): InvoiceRow | undefined =>
  drafts.find((d) => d.currency === currency) ?? drafts.find((d) => !d.currencyChosen);

/** The appointment's newest invoice that stands (issued, partly paid or paid; never a voided one). */
export async function standingInvoiceOf(
  tx: Tx,
  appointmentId: string | null,
): Promise<InvoiceRow | undefined> {
  if (appointmentId === null) return undefined;
  const [row] = await tx
    .select()
    .from(invoice)
    .where(
      and(eq(invoice.appointmentId, appointmentId), notInArray(invoice.state, ['draft', 'voided'])),
    )
    .orderBy(desc(invoice.createdAt), desc(invoice.id))
    .limit(1);
  return row;
}

/** A line of `svc` at its price in the branch now. */
export function lineOf(
  svc: BranchService,
  line: Pick<PricedLine, 'source' | 'quantity' | 'doctorMemberId' | 'addedByMemberId'>,
): PricedLine {
  return {
    serviceId: svc.id,
    name: svc.name,
    priceSource: svc.priceSource,
    unitCurrency: svc.currency,
    unitPriceMinor: BigInt(svc.price.minor),
    discount: null,
    labCostMinor: null,
    ...line,
  };
}

/** The service an appointment type starts an invoice with, null when it has none. */
export async function typeService(
  tx: Tx,
  branchId: string,
  typeId: string,
): Promise<BranchService | null> {
  const services = await branchServices(tx, branchId);
  return services.find((s) => s.appointmentTypeIds.includes(typeId)) ?? null;
}

export interface NewDraft extends InvoiceSubject {
  readonly patientId: string;
  readonly branchId: string;
  readonly doctorMemberId: string;
}

/**
 * A new draft with `lines`, in the first one's currency, or null when another write opened the
 * subject's draft at the same moment (this waits for it): `openDraftOf` finds it then.
 */
export async function insertDraft(
  tx: Tx,
  scope: RequestScope,
  draft: NewDraft,
  lines: readonly PricedLine[],
  { m, at }: { m: BranchMoney; at: Date },
): Promise<InvoiceRow | null> {
  const currency: Currency = lines[0]?.unitCurrency ?? m.base;
  const p = priced(lines, null, currency, m);
  const [row] = await tx
    .insert(invoice)
    .values({
      tenantId: scope.tenantId,
      ...draft,
      currency,
      currencyChosen: lines.length > 0,
      // What the issue measures by the clinic's limit.
      discountPct: p.share.toString(),
      ...totalsSet(p, m),
      createdBy: scope.userId,
      updatedBy: scope.userId,
      createdAt: at,
      updatedAt: at,
    })
    .onConflictDoNothing()
    .returning();
  if (!row) return null;
  await writeLines(tx, row, lines, p);
  await signalInvoice(tx, row);
  return row;
}

/** An invoice's discount on the lines it has now: an amount is never more than what they come to. */
export function fitting(
  discount: Discount | null,
  amounts: Parameters<typeof discountableOf>[0],
): Discount | null {
  const most = discountableOf(amounts);
  if (discount?.kind !== 'amount' || BigInt(discount.value) <= most) return discount;
  return most > 0n ? { kind: 'amount', value: most.toString() } : null;
}

/** Whether the lines' discounts take a larger share than `row` had (a moved amount's rounding aside). */
const shareGrew = (row: InvoiceRow, p: Pick<Priced, 'share'>): boolean =>
  p.share.greaterThan(dec(row.discountPct).plus('0.01'));

/**
 * What an approved discount becomes once the draft's lines changed outside the drawer: the approval
 * was of an amount and a share, so more money given off (a percentage over more services) or a
 * larger share (an amount over fewer) clears it. Who may approve saves the discount again, audited,
 * before the issue (A-06 criteria 12, 36).
 */
export function approvalLeft(
  row: InvoiceRow,
  p: Pick<Priced, 'totals' | 'share'>,
): { discountApprovedBy?: null } {
  const grew = p.totals.discount > row.discountMinor || shareGrew(row, p);
  return grew ? { discountApprovedBy: null } : {};
}

/** What the invoice's own discount took off its lines. */
const takenOff = (row: InvoiceRow, lines: readonly LineRow[]): bigint =>
  lines.reduce((sum, l) => sum + l.totalMinor, 0n) - row.totalMinor;

/**
 * The discount of two invoices made one: what each took off its own lines, as one amount, so
 * neither's percentage reaches the other's services and neither is lost. An approval stands when
 * only one of them gave anything and it is no larger a share now; else the discount is saved again.
 */
function joinedDiscount(
  { draft, from }: { draft: InvoiceRow; from: InvoiceRow },
  taken: bigint,
  price: (discount: Discount | null) => Priced,
) {
  // Rates may have moved since: never more than the lines come to now.
  const most = discountableOf(price(null).amounts);
  const amount = taken < most ? taken : most;
  const discount: Discount | null =
    amount > 0n ? { kind: 'amount', value: amount.toString() } : null;
  const p = price(discount);
  const givers = [draft, from].filter((r) => r.discountMinor > 0n);
  const only = givers.length === 1 ? givers[0] : undefined;
  return {
    p,
    set: {
      discountKind: discount?.kind ?? null,
      discountValue: discount?.value ?? null,
      discountReasonCode:
        givers.find((r) => r.discountReasonCode !== null)?.discountReasonCode ?? null,
      discountApprovedBy: only && !shareGrew(only, p) ? only.discountApprovedBy : null,
      discountPct: p.share.toString(),
    },
  };
}

/**
 * The lines of a voided invoice joined to the open draft of its currency that its visit has already
 * (services a doctor added after it was issued), each with the discount it had.
 */
export async function joinDraft(
  tx: Tx,
  scope: RequestScope,
  { draft, from }: { draft: InvoiceRow; from: InvoiceRow },
  lines: readonly PricedLine[],
  { m, at }: { m: BranchMoney; at: Date },
): Promise<InvoiceRow> {
  const [mine, theirs] = [await linesOf(tx, [draft.id]), await linesOf(tx, [from.id])];
  const { currency } = from;
  const all = [...mine.map(keptLine), ...lines];
  if (all.length > INVOICE_RULES.linesMax) throw new ApiError(409, 'invoice_full');
  const { p, set } = joinedDiscount(
    { draft, from },
    takenOff(draft, mine) + takenOff(from, theirs),
    (discount) => priced(all, discount, currency, m),
  );
  await writeLines(tx, draft, all, p);
  return saveInvoice(tx, draft, scope, at, {
    currency,
    currencyChosen: true,
    ...set,
    ...totalsSet(p, m),
  });
}
