// The drafts of a visit in several currencies, as the drawer writes them (spec B-02b criterion 3;
// slice B-02-07): the lines of treatments stay as they are (409 `line_of_plan`) and hold their
// draft's currency; a service of another one added beside them goes on the visit's draft of its own;
// and a draft never takes the currency another of them has (409 `draft_exists` with its id).
import { type DiscountReasonCode, INVOICE_RULES } from '@shifa/contracts';
import { invoice, type Tx } from '@shifa/db';
import { type Currency, dec } from '@shifa/money';
import { eq } from 'drizzle-orm';
import { ApiError } from '../../platform/errors.ts';
import type { Reach, Who } from './invoice-access.ts';
import { checkLabCosts, discountApproval } from './invoice-checks.ts';
import { insertDraft, openDraftsOf } from './invoice-drafts.ts';
import { type BranchMoney, type InvoiceRow, type LineRow, linesOf } from './invoices-store.ts';
import { keptLine, movedAmount, type PricedLine } from './invoices-writes.ts';
import { draftOfService, saveLines } from './visit-services.ts';

const lineOfPlan = (): ApiError => new ApiError(409, 'line_of_plan');

const sameDiscount = (a: PricedLine['discount'], b: PricedLine['discount']): boolean =>
  (a === null && b === null) ||
  (a !== null && b !== null && a.kind === b.kind && Number(a.value) === Number(b.value));

/** Each treatment's line is there with its count, and a plan's with the discount it was offered. */
export function assertTreatmentsKept(
  existing: readonly LineRow[],
  lines: readonly PricedLine[],
): void {
  for (const old of existing) {
    if (old.treatment === null) continue;
    const now = lines.find((l) => l.id === old.id);
    if (now?.quantity !== old.quantity) throw lineOfPlan();
    if (old.treatment === 'plan' && !sameDiscount(now.discount, keptLine(old).discount)) {
      throw lineOfPlan();
    }
  }
}

/** 409 `draft_exists` when another draft of the visit is in `currency` already. */
export async function assertCurrencyFree(
  tx: Tx,
  row: InvoiceRow,
  currency: Currency,
): Promise<void> {
  const other = (await openDraftsOf(tx, row)).find(
    (d) => d.id !== row.id && d.currency === currency,
  );
  if (!other) return;
  const error = new ApiError(409, 'draft_exists');
  error.figures = { invoiceId: other.id };
  throw error;
}

/** The drawer that saves: who, and what it says of the discounts and lab costs it brings. */
export interface Saving {
  readonly who: Who;
  readonly reach: Reach;
  readonly reasonCode: DiscountReasonCode | null;
  readonly requestId: string;
  readonly m: BranchMoney;
  readonly at: Date;
}

/** The lines that stay on `row`, once the new ones of another currency are on drafts of theirs. */
export async function ownCurrencyOnly(
  tx: Tx,
  saving: Saving,
  { row, existing }: { readonly row: InvoiceRow; readonly existing: readonly LineRow[] },
  lines: readonly PricedLine[],
): Promise<PricedLine[]> {
  if (existing.every((l) => l.treatment === null)) return [...lines];
  const stays = (l: PricedLine) => l.id !== undefined || l.unitCurrency === row.currency;
  for (const line of lines.filter((l) => !stays(l))) await onItsOwn(tx, saving, row, line);
  return lines.filter(stays);
}

/** One of them on its draft: a discount and a lab cost need there what they need on any draft. */
async function onItsOwn(
  tx: Tx,
  { who, reach, reasonCode, requestId, m, at }: Saving,
  from: InvoiceRow,
  asked: PricedLine,
): Promise<void> {
  const { appointmentId, visitId, patientId, branchId, doctorMemberId } = from;
  const { labCostMinor: lab, unitCurrency: currency } = asked;
  const found = await draftOfService(tx, { appointmentId, id: visitId }, currency);
  // An empty draft whose currency nobody chose takes that of its first line.
  const to = found?.currencyChosen ? found.currency : currency;
  // Typed in the currency of the draft it was added to.
  const labCostMinor = lab === null ? null : movedAmount(lab, from.currency, to, m);
  const line = { ...asked, labCostMinor };
  const bare = { ...line, discount: null, labCostMinor: null };
  const beside = { appointmentId, visitId, patientId, branchId, doctorMemberId };
  const draft = found ?? (await insertDraft(tx, who.scope, beside, [bare], { m, at }));
  if (!draft) throw new ApiError(409, 'stale');
  const existing = found ? await linesOf(tx, [found.id]) : [];
  const lines = [...existing.map(keptLine), line];
  if (lines.length > INVOICE_RULES.linesMax) throw new ApiError(409, 'invoice_full');
  await checkLabCosts(tx, who, reach, {
    ...{ row: draft, lines, existing, currency: to, requestId },
  });
  const saved = await saveLines(tx, who.scope, draft, lines, { m, at });
  if (line.discount === null) return;
  const share = dec(saved.discountPct);
  const approval = await discountApproval(tx, who, {
    ...{ row: saved, share, reasonCode, currency: saved.currency, requestId },
  });
  await tx.update(invoice).set(approval).where(eq(invoice.id, saved.id));
}
