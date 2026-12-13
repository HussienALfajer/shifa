// An offline `pay` at sync (spec A-06 criteria 28, 48, 49; OD-208; slice A-06-08), split from
// offline-billing-apply.ts: `paymentPlan` with the session the device held and the rates it saw,
// worked out against what it saw due (payments-offline.ts); then `writePayment` with the
// provisional number, `late` on a session not open any more. Kept conflicts, first met first:
// `invoice_voided_online`, `session_closed`, `session_past_day`; notices, first met first:
// `overpaid_to_credit` (with the credit), `allocated_oldest` (a plan changed since the device's
// last snapshot), `rate_superseded`.
import type { OfflineCommand } from '@shifa/contracts';
import { installmentPlan } from '@shifa/db';
import { and, gte, inArray } from 'drizzle-orm';
import {
  advanceCounter,
  iso,
  type OfflineBillingContext,
  type OfflineBillingResult,
} from './offline-billing-apply.ts';
import { seenRates, snapshotAtOf } from './offline-rates.ts';
import { paymentPlan } from './payments-plan.ts';
import { writePayment } from './payments-writes.ts';
import { findReceipt, receiptNumber } from './receipts-store.ts';
import { sessionPastDay } from './sessions-store.ts';

type PayPayload = Omit<Extract<OfflineCommand, { type: 'pay' }>['payload'], 'invoiceRefs'> & {
  invoiceIds: string[];
};

export async function offlinePay(
  ctx: OfflineBillingContext,
  p: PayPayload,
): Promise<OfflineBillingResult> {
  const { tx, who, clock } = ctx;
  // Set by the rates check inside the plan.
  const rates = { superseded: false };
  const plan = await paymentPlan(
    { tx, who, clock },
    {
      kind: 'payment',
      invoiceIds: p.invoiceIds,
      useCredit: p.useCredit,
      tenders: p.tenders,
      changeCurrencies: p.changeCurrencies,
      residue: p.residue,
    },
    {
      lock: true,
      pay: true,
      offline: {
        sessionId: p.sessionId,
        dueSeen: BigInt(p.dueSeen),
        money: async (m, branchId) => {
          const seen = await seenRates(
            tx,
            { money: m, branchId, deviceId: ctx.deviceId, seen: p.ratesSeen },
            clock,
          );
          rates.superseded = seen.superseded;
          return seen.money;
        },
      },
    },
  );
  const session = plan.session;
  const late = session.state !== 'open';
  const receiptId = await writePayment(
    tx,
    who.scope,
    plan,
    {
      commandId: ctx.commandId,
      deviceTime: ctx.deviceTime,
      requestId: ctx.requestId,
      offline: { provisionalNumber: p.provisionalNumber, deviceId: ctx.deviceId, late },
    },
    clock,
  );
  await advanceCounter(ctx, 'receipt', p.provisionalNumber);
  const saved = await findReceipt(tx, receiptId);
  const voided = plan.rows.find((r) => r.state === 'voided');
  const kept: OfflineBillingResult['kept'] = voided
    ? {
        code: 'invoice_voided_online',
        byUserId: voided.voidedBy,
        at: iso(voided.voidedAt),
        deviceId: null,
      }
    : late
      ? {
          code: 'session_closed',
          byUserId: session.countedBy,
          at: iso(session.closedAt ?? session.countedAt),
          deviceId: null,
        }
      : sessionPastDay(session, plan.money.zone, clock)
        ? {
            code: 'session_past_day',
            byUserId: session.openedBy,
            at: iso(session.openedAt),
            deviceId: null,
          }
        : null;
  const since = (await snapshotAtOf(tx, ctx.deviceId)) ?? clock.now();
  const replanned = await tx
    .select({ id: installmentPlan.id })
    .from(installmentPlan)
    .where(
      and(
        inArray(
          installmentPlan.invoiceId,
          plan.rows.map((r) => r.id),
        ),
        gte(installmentPlan.updatedAt, since),
      ),
    );
  const credit = plan.result.toCredit;
  const notice: OfflineBillingResult['notice'] =
    plan.excess > 0n && credit
      ? {
          code: 'overpaid_to_credit',
          credit: { currency: credit.currency, minor: credit.minor.toString() },
        }
      : replanned.length > 0
        ? { code: 'allocated_oldest' }
        : rates.superseded
          ? { code: 'rate_superseded' }
          : null;
  return {
    remaps: {
      receiptNumber: { from: p.provisionalNumber, to: (saved && receiptNumber(saved)) ?? '' },
    },
    notice,
    kept,
    ...(plan.rows[0] ? { invoiceId: plan.rows[0].id } : {}),
    receiptId,
  };
}
