// A voided invoice's lines on a draft again (spec A-06 improvement 12; slices A-06-04b, B-02-07): at
// the prices they had, on the visit's open draft of the same currency (services a doctor added after
// it was issued), else on a new one. A treatment taken back since is left out.
import { randomUUID } from 'node:crypto';
import { invoice, type Tx } from '@shifa/db';
import type { RequestScope } from '../../access/index.ts';
import { storedDiscount } from './invoice-checks.ts';
import { draftFor, fitting, joinDraft, openDraftsOf } from './invoice-drafts.ts';
import type { BranchMoney, InvoiceRow, LineRow } from './invoices-store.ts';
import {
  keptLine,
  type PricedLine,
  priced,
  signalInvoice,
  totalsSet,
  writeLines,
} from './invoices-writes.ts';
import type { ChargedLine } from './treatment-lines-port.ts';

interface Money {
  readonly m: BranchMoney;
  readonly at: Date;
}

export async function reopened(
  tx: Tx,
  scope: RequestScope,
  row: InvoiceRow,
  lines: readonly LineRow[],
  money: Money,
): Promise<{ next: InvoiceRow; moved: ReadonlyMap<string, ChargedLine> }> {
  const pairs = lines.map((l) => ({ old: l.id, line: { ...keptLine(l), id: randomUUID() } }));
  const fresh = pairs.map((p) => p.line);
  // A draft opened already, or opened at this moment: the insert waits for it and finds it.
  const joined = async () => {
    const draft = draftFor(await openDraftsOf(tx, row), row.currency);
    return draft ? joinDraft(tx, scope, { draft, from: row }, fresh, money) : null;
  };
  const next =
    (await joined()) ?? (await newDraft(tx, scope, row, fresh, money)) ?? (await joined());
  if (!next) throw new Error('replacement not written');
  return {
    next,
    moved: new Map(pairs.map((p) => [p.old, { invoiceId: next.id, lineId: p.line.id }])),
  };
}

/** A new draft like the voided `row` (lines, currency, discount); null beside another's draft. */
async function newDraft(
  tx: Tx,
  scope: RequestScope,
  row: InvoiceRow,
  fresh: readonly PricedLine[],
  { m, at }: Money,
): Promise<InvoiceRow | null> {
  const discount = fitting(storedDiscount(row), priced(fresh, null, row.currency, m).amounts);
  const p = priced(fresh, discount, row.currency, m);
  const [next] = await tx
    .insert(invoice)
    .values({
      tenantId: scope.tenantId,
      patientId: row.patientId,
      branchId: row.branchId,
      doctorMemberId: row.doctorMemberId,
      appointmentId: row.appointmentId,
      visitId: row.visitId,
      currency: row.currency,
      currencyChosen: true,
      discountKind: discount?.kind ?? null,
      discountValue: discount?.value ?? null,
      discountReasonCode: row.discountReasonCode,
      discountApprovedBy: row.discountApprovedBy,
      discountPct: p.share.toString(),
      replacesId: row.id,
      ...totalsSet(p, m),
      createdBy: scope.userId,
      updatedBy: scope.userId,
      createdAt: at,
      updatedAt: at,
    })
    .onConflictDoNothing()
    .returning();
  if (!next) return null;
  await writeLines(tx, next, fresh, p);
  await signalInvoice(tx, next);
  return next;
}
