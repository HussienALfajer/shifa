// Offline cash at sync (spec A-06 criteria 27, 28, 48, 49; OD-207, OD-208; slice A-06-08): the
// billing commands of `POST /offline/commands`, applied by the queue's upload loop in the
// transaction (savepoint) it opened for the command, with references to earlier commands already
// resolved. Each answers what it wrote, the final numbers against the provisional ones, a notice,
// and a conflict it kept: the money is written and the conflict listed for review.
// * `issue_invoice`: the chart, the doctor and the appointment checked as `open` does; each line at
//   the unit price the device stored, which must be the service's price now or one it had since
//   the device's last snapshot (400 otherwise); a service made inactive since is taken at that
//   price (`service_inactive`); the discount as `update` approves it (`discount_above_limit`); then
//   issued with the clinic's next number, the provisional number and device kept.
// * `pay`: offline-billing-pay.ts.
// The device's counter of provisional numbers moves past the highest it used.
import { NotFoundException } from '@nestjs/common';
import type { OfflineCommand, OfflineInvoiceLine } from '@shifa/contracts';
import {
  billingDeviceCounter,
  billingSetup,
  invoice,
  type OfflineStoredResult,
  servicePriceEvent,
  type Tx,
} from '@shifa/db';
import type { Currency } from '@shifa/money';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { Clock } from '../../platform/clock.ts';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { findAppointment, isWaiting } from '../appointments/index.ts';
import { bookedCharts, inactiveCharts, isActiveDoctor } from '../patients/index.ts';
import { todayIn } from '../scheduling/index.ts';
import { assertChart, openReach, type Who } from './invoice-access.ts';
import { discountApproval } from './invoice-checks.ts';
import { moneyOf, numberText } from './invoices-store.ts';
import {
  auditInvoice,
  invalid,
  keepCommand,
  nextNumber,
  type PricedLine,
  priced,
  saveInvoice,
  signalInvoice,
  totalsSet,
  writeLines,
} from './invoices-writes.ts';
import { auditReplacedRates } from './offline-billing-audit.ts';
import { seenRates, snapshotAtOf } from './offline-rates.ts';
import { branchPricesOf, findService } from './services-store.ts';
import { type SessionRow, sessionPastDay } from './sessions-store.ts';
import { activeBranches, billingValues, lockSetup } from './settings-store.ts';

type IssuePayload = Extract<OfflineCommand, { type: 'issue_invoice' }>['payload'] & {
  patientId: string;
};

export interface OfflineBillingContext {
  tx: Tx;
  who: Who;
  clock: Clock;
  requestId: string;
  deviceId: string;
  commandId: string;
  deviceTime: string;
}

interface Remap {
  from: number;
  to: string;
}

export interface OfflineBillingResult {
  remaps: { invoiceNumber?: Remap; receiptNumber?: Remap };
  notice: OfflineStoredResult['notice'];
  /** A conflict met while the money was written anyway (ids only). */
  kept: {
    code: string;
    byUserId: string | null;
    at: string | null;
    deviceId: string | null;
  } | null;
  invoiceId?: string;
  receiptId?: string;
}

export const iso = (at: Date | null) => (at ? at.toISOString() : null);

/**
 * The conflict of a session the device wrote into: closed (or counted) before the device synced
 * (OD-208: late rows), or open past its day (criterion 49); null on today's open session.
 */
export function sessionConflict(
  session: SessionRow,
  zone: string,
  clock: Clock,
): OfflineBillingResult['kept'] {
  if (session.state !== 'open') {
    return {
      code: 'session_closed',
      byUserId: session.countedBy,
      at: iso(session.closedAt ?? session.countedAt),
      deviceId: null,
    };
  }
  if (sessionPastDay(session, zone, clock)) {
    return {
      code: 'session_past_day',
      byUserId: session.openedBy,
      at: iso(session.openedAt),
      deviceId: null,
    };
  }
  return null;
}

/** The device's next provisional number moved past `used`. */
export async function advanceCounter(
  ctx: OfflineBillingContext,
  kind: 'invoice' | 'receipt',
  used: number,
): Promise<void> {
  const next = used + 1;
  const now = ctx.clock.now();
  const col =
    kind === 'invoice' ? billingDeviceCounter.nextInvoice : billingDeviceCounter.nextReceipt;
  const field = kind === 'invoice' ? 'nextInvoice' : 'nextReceipt';
  await ctx.tx
    .insert(billingDeviceCounter)
    .values({
      tenantId: ctx.who.scope.tenantId,
      deviceId: ctx.deviceId,
      [field]: next,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [billingDeviceCounter.tenantId, billingDeviceCounter.deviceId],
      set: { [field]: sql`greatest(${col}, ${next})`, updatedAt: now },
    });
}

/** A line at the price the device stored: the service's now, or one it had since `since`. */
async function offlineLine(
  tx: Tx,
  input: { branchId: string; doctorMemberId: string; since: Date },
  line: OfflineInvoiceLine,
  i: number,
): Promise<{ line: PricedLine; inactive: boolean }> {
  const wrong = (field: string) =>
    new RequestValidationError([
      { path: `body.lines.${String(i)}.${field}`, code: 'invalid_value' },
    ]);
  const svc = await findService(tx, line.serviceId);
  if (!svc) throw wrong('serviceId');
  const own = (await branchPricesOf(tx, [svc.id])).find((p) => p.branchId === input.branchId);
  const price = BigInt(line.unitPrice);
  let currency: Currency | null =
    (own ? own.priceMinor : svc.priceMinor) === price ? svc.currency : null;
  if (currency === null) {
    // A price changed since the snapshot: the device held the one before the change.
    const events = await tx
      .select()
      .from(servicePriceEvent)
      .where(
        and(eq(servicePriceEvent.serviceId, svc.id), gte(servicePriceEvent.createdAt, input.since)),
      );
    const held = events.find(
      (e) =>
        e.fromMinor === price &&
        e.fromCurrency !== null &&
        (e.branchId === null || e.branchId === input.branchId),
    );
    currency = held?.fromCurrency ?? null;
  }
  if (currency === null) throw wrong('unitPrice');
  return {
    inactive: !svc.active,
    line: {
      serviceId: svc.id,
      name: svc.name,
      source: 'price_list',
      priceSource: own ? 'branch' : 'clinic',
      unitCurrency: currency,
      unitPriceMinor: price,
      quantity: line.quantity,
      discount: line.discount ?? null,
      labCostMinor: null,
      doctorMemberId: input.doctorMemberId,
      addedByMemberId: null,
    },
  };
}

/**
 * The chart and doctor of an offline invoice, checked as `open` checks them, and its appointment:
 * null when it changed online meanwhile (cancelled, waiting for approval, another doctor), because
 * the money is already in the drawer and an invoice needs no appointment (audit BIL-2).
 */
async function assertParties(tx: Tx, who: Who, p: IssuePayload): Promise<string | null> {
  const reach = await openReach(tx, who, p.branchId);
  if (!(await activeBranches(tx)).some((b) => b.id === p.branchId)) throw new NotFoundException();
  const chart = (await bookedCharts(tx, [p.patientId])).get(p.patientId);
  if (!chart || (await inactiveCharts(tx, [p.patientId])).has(p.patientId)) {
    throw new NotFoundException();
  }
  await assertChart(tx, reach, p.patientId);
  if (!(await isActiveDoctor(tx, p.doctorMemberId))) throw new NotFoundException();
  if (reach.limited && p.doctorMemberId !== reach.me) throw new NotFoundException();
  if (p.appointmentId === null) return null;
  const a = await findAppointment(tx, p.appointmentId);
  if (a?.patientId !== p.patientId || a.branchId !== p.branchId) throw new NotFoundException();
  const usable = a.memberId === p.doctorMemberId && a.status !== 'cancelled' && !isWaiting(a);
  return usable ? a.id : null;
}

export async function offlineIssue(
  ctx: OfflineBillingContext,
  p: IssuePayload,
): Promise<OfflineBillingResult> {
  const { tx, who, clock } = ctx;
  const { scope } = who;
  const appointmentId = await assertParties(tx, who, p);
  const now = clock.now();
  const since = await snapshotAtOf(tx, ctx.deviceId, now);
  const today = await moneyOf(tx, scope.tenantId, p.branchId, clock);
  const seen = await seenRates(
    tx,
    { money: today, branchId: p.branchId, deviceId: ctx.deviceId, seen: p.ratesSeen },
    clock,
  );
  const m = seen.money;
  if (!m.enabled.includes(p.currency)) throw invalid('body.currency', 'currency_off');
  const priced_ = [];
  for (const [i, l] of p.lines.entries()) {
    priced_.push(await offlineLine(tx, { ...p, since }, l, i));
  }
  const lines = priced_.map((x) => x.line);
  const discount = p.discount ?? null;
  const totals = priced(lines, discount, p.currency, m);
  // The clinic's issues run one at a time: numbers follow one another, the base stays put.
  const setup = await lockSetup(tx, scope.tenantId);
  const [row] = await tx
    .insert(invoice)
    .values({
      tenantId: scope.tenantId,
      patientId: p.patientId,
      branchId: p.branchId,
      doctorMemberId: p.doctorMemberId,
      // Set at issue: a draft of the same appointment opened online may still be open.
      appointmentId: null,
      currency: p.currency,
      currencyChosen: true,
      discountKind: discount?.kind ?? null,
      discountValue: discount?.value ?? null,
      provisionalNumber: p.provisionalNumber,
      provisionalDeviceId: ctx.deviceId,
      ...totalsSet(totals, m),
      createdBy: scope.userId,
      updatedBy: scope.userId,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  if (!row) throw new Error('invoice not written');
  await writeLines(tx, row, lines, totals);
  const approval = await discountApproval(tx, who, {
    row,
    share: totals.share,
    reasonCode: p.discountReasonCode ?? null,
    currency: p.currency,
    requestId: ctx.requestId,
  });
  const year = Number.parseInt(todayIn(m.zone, clock).slice(0, 4), 10);
  const number = await nextNumber(tx, scope.tenantId, year);
  if (setup.firstPostingAt === null) {
    const values = await billingValues(tx, scope.tenantId);
    await tx
      .update(billingSetup)
      .set({ firstPostingAt: now, lockedBase: values.base })
      .where(eq(billingSetup.tenantId, scope.tenantId));
  }
  const saved = await saveInvoice(tx, row, scope, now, {
    state: row.totalMinor === 0n ? 'paid' : 'issued',
    numberYear: year,
    number,
    issuedAt: now,
    issuedBy: scope.userId,
    appointmentId,
    ...approval,
  });
  await keepCommand(tx, scope, {
    commandId: ctx.commandId,
    deviceTime: ctx.deviceTime,
    kind: 'invoice_issue',
    targetId: row.id,
  });
  await auditInvoice(tx, scope, {
    requestId: ctx.requestId,
    targetId: row.id,
    event: 'billing.invoice_issued',
    data: {
      currency: row.currency,
      lines: lines.length,
      discounted: row.discountMinor > 0n,
      offline: true,
      ...(approval.discountReasonCode ? { discountReasonCode: approval.discountReasonCode } : {}),
    },
  });
  await signalInvoice(tx, saved);
  await advanceCounter(ctx, 'invoice', p.provisionalNumber);
  await auditReplacedRates(tx, scope, {
    requestId: ctx.requestId,
    targetId: row.id,
    type: 'issue_invoice',
    replaced: seen.replaced,
  });
  const code =
    seen.replaced.length > 0
      ? 'rate_superseded'
      : priced_.some((x) => x.inactive)
        ? 'service_inactive'
        : null;
  return {
    remaps: { invoiceNumber: { from: p.provisionalNumber, to: numberText(saved) ?? '' } },
    notice: code ? { code } : null,
    kept: null,
    invoiceId: row.id,
  };
}
