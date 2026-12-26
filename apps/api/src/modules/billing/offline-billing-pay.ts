// An offline `pay` or `deposit` at sync (spec A-06 criteria 28, 48, 49; OD-208; slice A-06-08), split from
// offline-billing-apply.ts: `paymentPlan` with the session the device held and the rates it saw,
// worked out against what it saw due (payments-offline.ts); then `writePayment` with the
// provisional number, `late` on a session not open any more. Kept conflicts, first met first:
// `invoice_voided_online`, `session_closed`, `session_past_day`; notices, first met first:
// `overpaid_to_credit` (with the credit), `credit_gone` (the credit it counted on was spent
// elsewhere; with what is still owed), `allocated_oldest` (a plan changed since the device's last
// snapshot), `rate_superseded`.
import type { OfflineCommand } from '@shifa/contracts';
import { installmentPlan } from '@shifa/db';
import { and, gte, inArray } from 'drizzle-orm';
import {
  advanceCounter,
  iso,
  type OfflineBillingContext,
  type OfflineBillingResult,
  sessionConflict,
} from './offline-billing-apply.ts';
import { auditReplacedRates } from './offline-billing-audit.ts';
import { type ReplacedRate, seenRates, snapshotOf } from './offline-rates.ts';
import { paymentPlan } from './payments-plan.ts';
import { writePayment } from './payments-writes.ts';
import { findReceipt, receiptNumber } from './receipts-store.ts';

type Pay = Extract<OfflineCommand, { type: 'pay' }>['payload'];
type Deposit = Extract<OfflineCommand, { type: 'deposit' }>['payload'];

/** A payment's or a deposit's payload, references resolved. */
export type ReceivePayload =
  | ({ kind: 'payment'; invoiceIds: string[] } & Omit<Pay, 'invoiceRefs'>)
  | ({ kind: 'deposit'; invoiceIds: string[]; patientId?: string | undefined } & Omit<
      Deposit,
      'invoiceRefs' | 'patientRef'
    >);

/** A `pay` or a `deposit` taken offline. */
export async function offlineReceive(
  ctx: OfflineBillingContext,
  p: ReceivePayload,
): Promise<OfflineBillingResult> {
  const { tx, who, clock } = ctx;
  // Filled by the rates check inside the plan.
  const replaced: ReplacedRate[] = [];
  const snapshot = await snapshotOf(tx, ctx.deviceId, clock.now());
  const plan = await paymentPlan(
    { tx, who, clock },
    {
      kind: p.kind,
      invoiceIds: p.invoiceIds,
      tenders: p.tenders,
      ...(p.kind === 'payment'
        ? { useCredit: p.useCredit, changeCurrencies: p.changeCurrencies, residue: p.residue }
        : { patientId: p.patientId, changeCurrencies: [] }),
    },
    {
      lock: true,
      pay: true,
      offline: {
        sessionId: p.sessionId,
        snapshot,
        takenAt: new Date(ctx.deviceTime),
        ...(p.kind === 'payment' ? { dueSeen: BigInt(p.dueSeen) } : {}),
        money: async (m, branchId) => {
          const seen = await seenRates(
            tx,
            { money: m, branchId, deviceId: ctx.deviceId, seen: p.ratesSeen },
            clock,
          );
          replaced.push(...seen.replaced);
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
  await auditReplacedRates(tx, who.scope, {
    requestId: ctx.requestId,
    targetId: receiptId,
    type: p.kind === 'payment' ? 'pay' : 'deposit',
    replaced,
  });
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
    : sessionConflict(session, plan.money.zone, clock);
  const since = snapshot.at;
  const ids = plan.rows.map((r) => r.id);
  const replanned =
    ids.length === 0
      ? []
      : await tx
          .select({ id: installmentPlan.id })
          .from(installmentPlan)
          .where(
            and(inArray(installmentPlan.invoiceId, ids), gte(installmentPlan.updatedAt, since)),
          );
  // Net of the credit this receipt spent: what the patient gained, never their own credit again.
  const gained = (plan.result.toCredit?.minor ?? 0n) - plan.credit;
  const owed = plan.due - plan.result.applied;
  const notice: OfflineBillingResult['notice'] =
    plan.excess > 0n && gained > 0n
      ? {
          code: 'overpaid_to_credit',
          credit: { currency: plan.money.base, minor: gained.toString() },
        }
      : plan.creditGone > 0n && owed > 0n
        ? { code: 'credit_gone', owed: { currency: plan.currency, minor: owed.toString() } }
        : replanned.length > 0
          ? { code: 'allocated_oldest' }
          : replaced.length > 0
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
