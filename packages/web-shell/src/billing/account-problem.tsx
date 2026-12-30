// What a plan, refund or void write answered, as one note (slice A-06-11b; screen contract rows
// «التقسيط والاسترداد والإلغاء»): the code or the validation reason, and the amount some carry
// (`difference` with `plan_sum_mismatch`, `cap.base` with `refund_exceeds_paid`, `paid` with
// `has_payments`). A lost answer is `offline`: the write keeps its command for the retry.
import { Callout } from '@shifa/ui';
import type { BillingFailure } from './errors.ts';
import type { WireMoney } from './format.ts';
import { amountText } from './invoice/view.ts';
import { type BillingText, useBillingText } from './text.ts';

export interface AccountProblem {
  kind: string;
  amount: WireMoney | null;
}

const isMoney = (v: unknown): v is WireMoney =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as WireMoney).currency === 'string' &&
  typeof (v as WireMoney).minor === 'string';

export function accountProblemOf(f: BillingFailure): AccountProblem {
  if (f.kind === 'offline') return { kind: 'offline', amount: null };
  const kind = f.reason ?? f.code;
  const cap = f.figures['cap'];
  const amount = [
    f.figures['difference'],
    f.figures['paid'],
    typeof cap === 'object' && cap !== null ? (cap as { base?: unknown }).base : undefined,
  ].find(isMoney);
  return { kind, amount: amount ?? null };
}

const WORDS: Record<string, Parameters<BillingText>[0]> = {
  stale: 'accStale',
  plan_sum_mismatch: 'planSumMismatch',
  past_due_date: 'planPastDue',
  paid_installment_locked: 'planPaidLocked',
  not_issued: 'planNotIssued',
  refund_exceeds_paid: 'refundExceeds',
  no_open_session: 'payNoSession',
  session_not_open: 'payNoSession',
  session_awaiting_approval: 'paySessionAwaiting',
  session_past_day: 'paySessionPastDay',
  command_id_taken: 'payCommandTaken',
  has_payments: 'voidHasPaymentsText',
  has_reductions: 'voidHasReductions',
  voided: 'voidAlready',
  forbidden: 'accForbidden',
  device_required: 'invDeviceText',
  offline_cash_only: 'payOfflineCashOnly',
};

/** A signed amount as text, without its sign. */
function unsigned(text: BillingText, m: WireMoney): string {
  return amountText(text, { ...m, minor: m.minor.replace(/^-/, '') });
}

export function AccountProblemNote({ problem }: { problem: AccountProblem }) {
  const text = useBillingText();
  if (problem.kind === 'offline') {
    return (
      <Callout tone="danger" icon="wifi-slash" data-kind="offline" title={text('accLostTitle')}>
        {text('accLostText')}
      </Callout>
    );
  }
  const words = WORDS[problem.kind] ?? 'invFailed';
  const amount = problem.amount === null ? '' : unsigned(text, problem.amount);
  const over = problem.amount?.minor.startsWith('-') === true;
  return (
    <Callout tone={problem.kind === 'stale' ? 'warning' : 'danger'} data-kind={problem.kind}>
      {text(words, { amount, over: over ? 'yes' : 'no' })}
    </Callout>
  );
}

/** A receipt's number, or «مؤقت 7» for one the device saved offline (A-06-13). */
export function receiptNumber(
  text: BillingText,
  receipt: { number: string | null; provisionalNumber?: number | null },
): string {
  if (receipt.number !== null) return receipt.number;
  return receipt.provisionalNumber === undefined || receipt.provisionalNumber === null
    ? ''
    : text('provisionalReceipt', { number: receipt.provisionalNumber });
}
