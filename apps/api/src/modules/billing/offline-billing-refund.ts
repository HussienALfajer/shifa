// An offline `refund` at sync (spec A-06 criteria 20, 48; OD-208; slice A-06-08): `refundPlan` from
// the receipt, the invoice or the patient's credit the device named, with the session it held and
// the give rates it saw; the cap is read now, so a refund already made online leaves nothing to
// give back (409 `refund_exceeds_paid`: the command's conflict, nothing saved). Then `writeRefund`
// with the provisional number, `late` rows on a session closed meanwhile. Kept conflicts:
// `session_closed`, `session_past_day`; notice `rate_superseded`.
import type { OfflineCommand } from '@shifa/contracts';
import {
  advanceCounter,
  type OfflineBillingContext,
  type OfflineBillingResult,
  sessionConflict,
} from './offline-billing-apply.ts';
import { seenRates, snapshotOf } from './offline-rates.ts';
import { findReceipt, receiptNumber } from './receipts-store.ts';
import { refundPlan } from './refunds-plan.ts';
import { writeRefund } from './refunds-writes.ts';

type Refund = Extract<OfflineCommand, { type: 'refund' }>['payload'];

/** A refund's payload, references resolved. */
export type RefundPayload = Omit<Refund, 'receiptRef' | 'invoiceRef'> & {
  receiptId?: string | undefined;
  invoiceId?: string | undefined;
};

export async function offlineRefund(
  ctx: OfflineBillingContext,
  p: RefundPayload,
): Promise<OfflineBillingResult> {
  const { tx, who, clock } = ctx;
  const rates = { superseded: false };
  const snapshot = await snapshotOf(tx, ctx.deviceId, clock.now());
  const plan = await refundPlan(
    { tx, who, clock },
    {
      receiptId: p.receiptId,
      invoiceId: p.invoiceId,
      patientId: p.patientId,
      to: p.refundTo,
      lines: p.refundLines,
    },
    true,
    {
      sessionId: p.sessionId,
      snapshot,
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
  );
  const late = plan.session !== null && plan.session.state !== 'open';
  const receiptId = await writeRefund(
    tx,
    who.scope,
    plan,
    {
      commandId: ctx.commandId,
      deviceTime: ctx.deviceTime,
      requestId: ctx.requestId,
      reasonCode: p.reasonCode,
      note: p.note ?? null,
      offline: { provisionalNumber: p.provisionalNumber, deviceId: ctx.deviceId, late },
    },
    clock,
  );
  await advanceCounter(ctx, 'receipt', p.provisionalNumber);
  const saved = await findReceipt(tx, receiptId);
  return {
    remaps: {
      receiptNumber: { from: p.provisionalNumber, to: (saved && receiptNumber(saved)) ?? '' },
    },
    notice: rates.superseded ? { code: 'rate_superseded' } : null,
    kept: plan.session ? sessionConflict(plan.session, plan.money.zone, clock) : null,
    ...(plan.invoice ? { invoiceId: plan.invoice.id } : {}),
    receiptId,
  };
}
