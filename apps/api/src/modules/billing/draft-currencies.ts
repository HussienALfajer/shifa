// The drafts of a visit in several currencies, as the drawer writes them (spec B-02b criterion 3;
// slice B-02-07): the lines of treatments stay as they are (409 `line_of_plan`) and hold their
// draft's currency; a service of another one added beside them goes on the visit's draft of its own;
// and a draft never takes the currency another of them has (409 `draft_exists` with its id).
import type { Tx } from '@shifa/db';
import type { Currency } from '@shifa/money';
import { ApiError } from '../../platform/errors.ts';
import type { Who } from './invoice-access.ts';
import { insertDraft, openDraftsOf } from './invoice-drafts.ts';
import { type BranchMoney, type InvoiceRow, type LineRow, linesOf } from './invoices-store.ts';
import { keptLine, type PricedLine } from './invoices-writes.ts';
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

/** The lines that stay on `row`, once the new ones of another currency are on drafts of theirs. */
export async function ownCurrencyOnly(
  tx: Tx,
  who: Who,
  { row, existing }: { readonly row: InvoiceRow; readonly existing: readonly LineRow[] },
  lines: readonly PricedLine[],
  { m, at }: { readonly m: BranchMoney; readonly at: Date },
): Promise<PricedLine[]> {
  if (existing.every((l) => l.treatment === null)) return [...lines];
  const stays = (l: PricedLine) => l.id !== undefined || l.unitCurrency === row.currency;
  const { appointmentId, visitId, patientId, branchId, doctorMemberId } = row;
  for (const line of lines.filter((l) => !stays(l))) {
    const draft = await draftOfService(tx, { appointmentId, id: visitId }, line.unitCurrency);
    if (draft) {
      const held = (await linesOf(tx, [draft.id])).map(keptLine);
      await saveLines(tx, who.scope, draft, [...held, line], { m, at });
      continue;
    }
    const beside = { appointmentId, visitId, patientId, branchId, doctorMemberId };
    const opened = await insertDraft(tx, who.scope, beside, [line], { m, at });
    if (!opened) throw new ApiError(409, 'stale');
  }
  return lines.filter(stays);
}
