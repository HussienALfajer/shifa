// Writes of invoices (slice A-06-04b), for the invoice services inside their transaction: command
// ids kept for replay, lines priced from the branch's price list (or kept as added: criterion 51)
// and converted at the receive rates in force, the totals and base total stored, the yearly
// number taken, and the audit rows (codes only) and the `billing.invoice` signal.
import type { InvoiceLineInput, ValidationIssueReason } from '@shifa/contracts';
import {
  auditEvent,
  billingCommand,
  invoice,
  invoiceCounter,
  invoiceLine,
  offlineCommand,
  queueCommand,
  type Tx,
} from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, eq, notInArray, sql } from 'drizzle-orm';
import type { RequestScope } from '../../access/index.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { ApiError } from '../../platform/errors.ts';
import { signal } from '../realtime/index.ts';
import {
  baseTotalOf,
  type Discount,
  discountableOf,
  discountFits,
  discountShare,
  type LineAmounts,
  lineAmounts,
  NoRateError,
  totalsOf,
} from './invoice-rules.ts';
import type { BranchMoney, InvoiceRow, LineRow } from './invoices-store.ts';
import { branchServices } from './services-store.ts';

export function invalid(path: string, reason: ValidationIssueReason): RequestValidationError {
  return new RequestValidationError([{ path, code: 'custom', reason }]);
}

export type CommandKind = typeof billingCommand.$inferSelect.kind;

/**
 * One command id space (A-06-08, backlog A-06-04b): 409 `command_id_taken` when a queue write or
 * an uploaded offline command holds the id. Under the command's lock, which the queue's claim
 * takes too, so the two cannot both keep one id.
 */
export async function assertBillingId(tx: Tx, scope: RequestScope, commandId: string) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${scope.tenantId}), hashtext(${commandId}))`,
  );
  const [queue] = await tx
    .select({ id: queueCommand.id })
    .from(queueCommand)
    .where(eq(queueCommand.id, commandId));
  const [offline] = await tx
    .select({ id: offlineCommand.id })
    .from(offlineCommand)
    .where(eq(offlineCommand.id, commandId));
  if (queue || offline) throw new ApiError(409, 'command_id_taken');
}

/**
 * The invoice a kept command id acted on: null when the id is new; 409 `command_id_taken` when
 * another member or another kind of write holds it, or the queue or an offline upload does.
 */
export async function replayOf(
  tx: Tx,
  scope: RequestScope,
  commandId: string,
  kind: CommandKind,
  targetId?: string,
): Promise<string | null> {
  await assertBillingId(tx, scope, commandId);
  const [held] = await tx.select().from(billingCommand).where(eq(billingCommand.id, commandId));
  if (!held) return null;
  const same =
    held.kind === kind &&
    held.userId === scope.userId &&
    (targetId === undefined || held.targetId === targetId);
  if (!same) throw new ApiError(409, 'command_id_taken');
  return held.targetId;
}

/**
 * What an online billing write kept under `commandId` (A-06-08): an offline command sent online
 * first, its answer lost, then queued, answers that write (the same member's, the same kind).
 */
export async function heldBillingCommand(
  tx: Tx,
  commandId: string,
): Promise<{ kind: CommandKind; targetId: string; userId: string } | null> {
  const [held] = await tx
    .select({
      kind: billingCommand.kind,
      targetId: billingCommand.targetId,
      userId: billingCommand.userId,
    })
    .from(billingCommand)
    .where(eq(billingCommand.id, commandId));
  return held ?? null;
}

export async function keepCommand(
  tx: Tx,
  scope: RequestScope,
  input: { commandId: string; deviceTime: string; kind: CommandKind; targetId: string },
): Promise<void> {
  const [kept] = await tx
    .insert(billingCommand)
    .values({
      tenantId: scope.tenantId,
      id: input.commandId,
      kind: input.kind,
      targetId: input.targetId,
      userId: scope.userId,
      deviceTime: new Date(input.deviceTime),
    })
    .onConflictDoNothing()
    .returning({ id: billingCommand.id });
  // Another request took the id between the lookup and here.
  if (!kept) throw new ApiError(409, 'command_id_taken');
}

/** A line about to be written: what it is and what it costs. */
export interface PricedLine {
  /** A stored line's id, kept on rewrite; none for a new line. */
  id?: string | undefined;
  serviceId: string;
  name: string;
  source: LineRow['source'];
  priceSource: LineRow['priceSource'];
  unitCurrency: Currency;
  unitPriceMinor: bigint;
  quantity: number;
  discount: Discount | null;
  labCostMinor: bigint | null;
  doctorMemberId: string;
  /** The doctor who added it in the visit (A-07-06), only with the source `visit`. */
  addedByMemberId: string | null;
  /** Done on the teeth or in an agreement (B-02-07). */
  treatment?: LineRow['treatment'];
}

/** A dental plan's line: its price was agreed whole (`AgreedPrice` of @shifa/money). */
export const isAgreed = ({ treatment }: Pick<PricedLine, 'treatment'>): boolean =>
  treatment === 'plan';

const discountOfRow = (kind: LineRow['discountKind'], value: string | null): Discount | null =>
  kind === null || value === null ? null : { kind, value };

/** A stored line as it is priced again (its price kept). */
export function keptLine(line: LineRow): PricedLine {
  return {
    id: line.id,
    serviceId: line.serviceId,
    name: line.name,
    source: line.source,
    priceSource: line.priceSource,
    unitCurrency: line.unitCurrency,
    unitPriceMinor: line.unitPriceMinor,
    quantity: line.quantity,
    discount: discountOfRow(line.discountKind, line.discountValue),
    labCostMinor: line.labCostMinor,
    doctorMemberId: line.doctorMemberId,
    addedByMemberId: line.addedByMemberId,
    treatment: line.treatment,
  };
}

/**
 * The drawer's lines priced: a line naming one already on the draft with the same service keeps
 * its price; any other takes the branch's active price now (400 when the service is not active).
 */
export async function pricedLines(
  tx: Tx,
  row: { branchId: string; doctorMemberId: string },
  inputs: readonly InvoiceLineInput[],
  existing: readonly LineRow[],
): Promise<PricedLine[]> {
  const services = new Map((await branchServices(tx, row.branchId)).map((s) => [s.id, s]));
  return inputs.map((input, i) => {
    const old = existing.find((l) => l.id === input.id && l.serviceId === input.serviceId);
    const discount = input.discount ?? null;
    if (old) {
      return {
        ...keptLine(old),
        quantity: input.quantity,
        discount,
        labCostMinor:
          input.labCost === undefined
            ? old.labCostMinor
            : input.labCost === null
              ? null
              : BigInt(input.labCost),
      };
    }
    const svc = services.get(input.serviceId);
    if (!svc) {
      throw new RequestValidationError([
        { path: `body.lines.${String(i)}.serviceId`, code: 'invalid_value' },
      ]);
    }
    return {
      serviceId: svc.id,
      name: svc.name,
      // The drawer adds from the price list or a chip; the other sources are the server's own.
      source: input.source === 'frequent' ? 'frequent' : 'price_list',
      priceSource: svc.priceSource,
      unitCurrency: svc.currency,
      unitPriceMinor: BigInt(svc.price.minor),
      quantity: input.quantity,
      discount,
      labCostMinor:
        input.labCost === undefined || input.labCost === null ? null : BigInt(input.labCost),
      doctorMemberId: row.doctorMemberId,
      addedByMemberId: null,
    };
  });
}

/** What the lines and the invoice's discount come to (400 `discount_value`, 409 `no_rate_today`). */
export function priced(
  lines: readonly PricedLine[],
  discount: Discount | null,
  currency: Currency,
  m: BranchMoney,
) {
  let amounts: (LineAmounts & { agreed: boolean })[];
  try {
    amounts = lines.map((l, i) => {
      const gross = l.unitPriceMinor * BigInt(l.quantity);
      if (l.discount && !discountFits(l.discount, gross)) {
        throw invalid(`body.lines.${String(i)}.discount.value`, 'discount_value');
      }
      return { ...lineAmounts(l, currency, m.base, m.rates), agreed: isAgreed(l) };
    });
  } catch (err) {
    if (err instanceof NoRateError) throw new ApiError(409, 'no_rate_today');
    throw err;
  }
  if (discount && !discountFits(discount, discountableOf(amounts))) {
    throw invalid('body.discount.value', 'discount_value');
  }
  const totals = totalsOf(amounts, discount);
  return {
    amounts,
    totals,
    share: discountShare(amounts, discount),
    base: baseTotalOf(m.base, m.rates, currency, totals.total),
  };
}

export type Priced = ReturnType<typeof priced>;

/** `minor` of `from` in `to` at the receive rates in force (409 `no_rate_today`). */
export function movedAmount(minor: bigint, from: Currency, to: Currency, m: BranchMoney): bigint {
  try {
    const line = { unitCurrency: from, unitPriceMinor: minor, quantity: 1, discount: null };
    return lineAmounts(line, to, m.base, m.rates).total;
  } catch (err) {
    if (err instanceof NoRateError) throw new ApiError(409, 'no_rate_today');
    throw err;
  }
}

/** The invoice's lines are `lines` now, those kept in their rows: a treatment's charge names its own. */
export async function writeLines(
  tx: Tx,
  row: InvoiceRow,
  lines: readonly PricedLine[],
  p: Priced,
): Promise<void> {
  const kept = lines.flatMap((l) => l.id ?? []);
  await tx
    .delete(invoiceLine)
    .where(
      and(
        eq(invoiceLine.invoiceId, row.id),
        kept.length > 0 ? notInArray(invoiceLine.id, kept) : undefined,
      ),
    );
  for (const [i, l] of lines.entries()) {
    const a = p.amounts[i];
    if (!a) continue;
    const values = {
      position: i,
      serviceId: l.serviceId,
      name: l.name,
      source: l.source,
      priceSource: l.priceSource,
      unitCurrency: l.unitCurrency,
      unitPriceMinor: l.unitPriceMinor,
      quantity: l.quantity,
      discountKind: l.discount?.kind ?? null,
      discountValue: l.discount?.value ?? null,
      grossMinor: a.gross,
      totalMinor: a.total,
      rateId: a.rate?.id ?? null,
      rate: a.rate?.value ?? null,
      labCostMinor: l.labCostMinor,
      doctorMemberId: l.doctorMemberId,
      addedByMemberId: l.addedByMemberId,
      treatment: l.treatment ?? null,
    };
    const { tenantId, id: invoiceId } = row;
    await tx
      .insert(invoiceLine)
      .values({ tenantId, ...(l.id ? { id: l.id } : {}), invoiceId, ...values })
      .onConflictDoUpdate({
        target: [invoiceLine.tenantId, invoiceLine.id],
        set: values,
        setWhere: eq(invoiceLine.invoiceId, invoiceId),
      });
  }
}

/** The stored totals of `p` in `currency`. */
export function totalsSet(p: Pick<Priced, 'totals' | 'base'>, m: BranchMoney) {
  return {
    subtotalMinor: p.totals.subtotal,
    discountMinor: p.totals.discount,
    totalMinor: p.totals.total,
    baseCurrency: m.base,
    baseTotalMinor: p.base?.minor ?? null,
    baseRateId: p.base?.rate?.id ?? null,
    baseRate: p.base?.rate?.receive ?? null,
  };
}

/** The clinic's next number of `year` (the caller holds the clinic's setup lock). */
export async function nextNumber(tx: Tx, tenantId: string, year: number): Promise<number> {
  const [row] = await tx
    .insert(invoiceCounter)
    .values({ tenantId, year, lastNumber: 1 })
    .onConflictDoUpdate({
      target: [invoiceCounter.tenantId, invoiceCounter.year],
      set: { lastNumber: sql`${invoiceCounter.lastNumber} + 1` },
    })
    .returning({ n: invoiceCounter.lastNumber });
  if (!row) throw new Error('invoice counter not written');
  return row.n;
}

export async function auditInvoice(
  tx: Tx,
  scope: RequestScope,
  input: {
    requestId: string;
    targetId: string;
    event:
      | 'billing.invoice_issued'
      | 'billing.invoice_voided'
      | 'billing.discount_above_limit'
      | 'billing.lab_cost_set';
    data: Record<string, string | number | boolean>;
  },
): Promise<void> {
  await tx.insert(auditEvent).values({
    tenantId: scope.tenantId,
    actorId: scope.userId,
    targetId: input.targetId,
    event: input.event,
    requestId: input.requestId,
    data: input.data,
  });
}

/** The `billing.invoice` signal on the invoice's branch channel (ids and a number only). */
export async function signalInvoice(tx: Tx, row: InvoiceRow): Promise<void> {
  await signal(tx, row.tenantId, row.branchId, {
    kind: 'billing.invoice',
    invoiceId: row.id,
    version: row.version,
    appointmentId: row.appointmentId,
  });
}

/** Saves the invoice's changed columns with the next version. */
export async function saveInvoice(
  tx: Tx,
  row: InvoiceRow,
  scope: RequestScope,
  at: Date,
  set: Partial<typeof invoice.$inferInsert>,
): Promise<InvoiceRow> {
  const [saved] = await tx
    .update(invoice)
    .set({
      ...set,
      version: row.version + 1,
      updatedBy: scope.userId,
      updatedAt: at < row.createdAt ? row.createdAt : at,
    })
    .where(eq(invoice.id, row.id))
    .returning();
  if (!saved) throw new Error('invoice not saved');
  await signalInvoice(tx, saved);
  return saved;
}
