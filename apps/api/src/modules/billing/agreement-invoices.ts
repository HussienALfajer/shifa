// The invoices of «اتفاق تقسيط» (spec B-02b criteria 9, 12, 13, 22; slice B-02-07), for the module of
// the plans inside its transaction, which holds the mouth and the plan: accepted treatments charged
// before they are done, one issued invoice for each currency at the terms agreed, each with a down
// payment and dated installments that make its sum. No interest, and no rate is needed. What was
// approved off the offer is not asked again: a plan's line is outside the clinic's limit.
import { type AgreementPart, INVOICE_RULES } from '@shifa/contracts';
import { auditEvent, type Tx } from '@shifa/db';
import { scheduleGap } from '@shifa/dental-plans';
import type { Currency } from '@shifa/money';
import type { RequestScope } from '../../access/index.ts';
import type { Clock } from '../../platform/clock.ts';
import { ApiError } from '../../platform/errors.ts';
import { insertDraft } from './invoice-drafts.ts';
import { type Issuing, issueDraft } from './invoice-issue.ts';
import { linesOf, money, moneyOf } from './invoices-store.ts';
import { invalid } from './invoices-writes.ts';
import { insertSchedule } from './plans-writes.ts';
import { lockSetup } from './settings-store.ts';
import { pricedTreatment, type TreatmentLine } from './treatment-lines.ts';

export interface AgreementOf {
  readonly patientId: string;
  readonly branchId: string;
  /** The plan's dentist: the share is theirs until another one does the work. */
  readonly doctorMemberId: string;
}
export interface Agreed {
  readonly invoiceId: string;
  /** Of the lines given, in their order. */
  readonly lineIds: readonly string[];
}

const totalOf = (lines: readonly TreatmentLine[]) =>
  lines.reduce((sum, l) => sum + l.unitPrice * BigInt(l.units) - l.off, 0n);

/** 400 unless each currency of the lines has a schedule that makes its sum, and nothing else has. */
function assertAddsUp(
  lines: ReadonlyMap<Currency, readonly TreatmentLine[]>,
  parts: readonly AgreementPart[],
): void {
  for (const currency of new Set([...lines.keys(), ...parts.map((p) => p.currency)])) {
    const part = parts.find((p) => p.currency === currency);
    const rows = (part?.installments ?? []).map((i) => ({ amount: BigInt(i.amount) }));
    const total = totalOf(lines.get(currency) ?? []);
    const gap = scheduleGap(total, BigInt(part?.downPayment ?? '0'), rows);
    if (gap === 0n && part && lines.has(currency)) continue;
    const error = new ApiError(400, 'does_not_add_up');
    error.figures = { difference: money(currency, gap) };
    throw error;
  }
}

/** The invoices, in the currencies' order. */
export async function issueAgreement(
  tx: Tx,
  { scope, clock, requestId }: { scope: RequestScope; clock: Clock; requestId: string },
  of: AgreementOf,
  lines: readonly TreatmentLine[],
  parts: readonly AgreementPart[],
): Promise<Map<Currency, Agreed>> {
  // Numbers follow one another, and no currency is switched off meanwhile.
  const setup = await lockSetup(tx, scope.tenantId);
  const m = await moneyOf(tx, scope.tenantId, of.branchId, clock);
  const byCurrency = Map.groupBy(lines, (l) => l.currency);
  if ([...byCurrency.keys()].some((c) => !m.enabled.includes(c))) {
    throw new ApiError(409, 'currency_off');
  }
  if ([...byCurrency.values()].some((own) => own.length > INVOICE_RULES.linesMax)) {
    throw new ApiError(409, 'invoice_full');
  }
  assertAddsUp(byCurrency, parts);
  for (const [i, part] of parts.entries()) {
    const at = part.installments.findIndex((row) => row.dueDate < m.today);
    const path = `body.perCurrency.${String(i)}.installments.${String(at)}.dueDate`;
    if (at >= 0) throw invalid(path, 'past_due_date');
  }
  const issuing: Issuing = { scope, clock, requestId, setup, m };
  const made = new Map<Currency, Agreed>();
  let first = setup.firstPostingAt;
  for (const part of parts) {
    const own = byCurrency.get(part.currency) ?? [];
    const agreed = await issueOne(
      tx,
      { ...issuing, setup: { firstPostingAt: first } },
      of,
      own,
      part,
    );
    first ??= clock.now();
    made.set(part.currency, agreed);
  }
  return made;
}

async function issueOne(
  tx: Tx,
  issuing: Issuing,
  { patientId, branchId, doctorMemberId }: AgreementOf,
  lines: readonly TreatmentLine[],
  { downPayment, installments }: AgreementPart,
): Promise<Agreed> {
  const { scope, clock, requestId, m } = issuing;
  const at = clock.now();
  const priced = lines.map((l) => ({
    ...pricedTreatment(l, doctorMemberId),
    ...({ source: 'price_list', addedByMemberId: null } as const),
  }));
  const none = { appointmentId: null, visitId: null };
  const draft = { ...none, patientId, branchId, doctorMemberId };
  const row = await insertDraft(tx, scope, draft, priced, { m, at });
  if (!row) throw new Error('an agreement’s invoice not written');
  const written = await linesOf(tx, [row.id]);
  const saved = await issueDraft(tx, row, written, issuing);
  const planId = await insertSchedule(tx, { ...scope, at }, saved.id, {
    ...{ downPayment: BigInt(downPayment), paidBefore: 0n },
    // An installment is paid after the one due before it, in whatever order they were sent.
    rows: installments
      .map((i) => ({ dueDate: i.dueDate, amount: BigInt(i.amount) }))
      .toSorted((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0)),
  });
  await tx.insert(auditEvent).values({
    ...{ tenantId: scope.tenantId, actorId: scope.userId, targetId: row.id, requestId },
    event: 'billing.plan_changed',
    data: { planId, installments: installments.length, edit: false },
  });
  return { invoiceId: row.id, lineIds: written.map((l) => l.id) };
}
