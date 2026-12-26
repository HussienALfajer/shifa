// «إلغاء الفاتورة» (slice A-06-11b; drawing `A06Plan` states `voidUnpaid`, `voidPaid`,
// `voidNoPerm`; criterion 13; gaps 25, 26; improvement 12): over the invoice drawer. The total and
// what was paid; with nothing paid, the reason, an optional note (kept on the invoice, never in the
// audit row) and «فتح فاتورة جديدة بنفس البنود» on by default; the invoice is voided with the
// version it was read at, and the new draft opens in the drawer. With payments (or a 409
// `has_payments`) it asks to refund them or keep them as credit first, through the refund dialog,
// then offers the void again on the invoice as it now is. What is left below a cash unit (after
// «كله بالليرة») cannot go back in cash: only the credit is offered, with the reason. Opened from
// the refund of a service not given, it starts with that reason and without a new draft. A 409
// `voided` reads the invoice again: after a void whose answer was lost it goes on to the new draft
// like the answer would have; otherwise it says that it is voided already. Without `billing.void`
// it says who can.
// Online only: offline (A-06-13) the drawer already refuses every write.
import {
  Button,
  Callout,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  Select,
  Textarea,
} from '@shifa/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { useText } from '../../text.ts';
import { accountWrites, settleInvoices, type VoidReasonCode } from '../account-data.ts';
import { type AccountProblem, AccountProblemNote, accountProblemOf } from '../account-problem.tsx';
import { QUIET } from '../data.ts';
import { sendBilling } from '../errors.ts';
import { staleInvoice } from '../invoice/use-editor.ts';
import { amountText } from '../invoice/view.ts';
import { type Invoice, invoiceKey } from '../invoice-data.ts';
import { RefundDialog } from '../refund/refund-dialog.tsx';
import type { RefundTo } from '../refund/use-refund.ts';
import { useBillingText } from '../text.ts';

const REASONS = [
  ['wrong_service', 'invVoidWrongService'],
  ['wrong_patient', 'invVoidWrongPatient'],
  ['wrong_doctor', 'invVoidWrongDoctor'],
  ['duplicate', 'invVoidDuplicate'],
  ['other', 'invVoidOther'],
] as const;

/**
 * Whether nothing of what is left can go back in cash. The server's own preview says it
 * (`refund_exceeds_paid` for a refund that names no lines: each currency's rest is below its cash
 * unit). Another refusal (no open drawer) is not this one: the refund dialog explains it.
 */
function useCashRefusal(tenantId: string, inv: Invoice, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...invoiceKey(tenantId, inv.id), 'cash-refusal', inv.version],
    queryFn: async (): Promise<boolean> => {
      const outcome = await accountWrites(shell.api).refundPreview({
        invoiceId: inv.id,
        to: 'cash',
      });
      return (
        !outcome.ok &&
        outcome.failure.kind === 'refused' &&
        outcome.failure.code === 'refund_exceeds_paid'
      );
    },
    enabled,
    ...QUIET,
  });
}

export function VoidDialog({
  tenantId,
  inv,
  allowed,
  refundAllowed,
  canCharge,
  notProvided = false,
  onVoided,
  onClose,
}: {
  tenantId: string;
  inv: Invoice;
  /** `billing.void`, not a support session. */
  allowed: boolean;
  refundAllowed: boolean;
  /** `billing.charge`: the server opens a new draft only for a member who may charge. */
  canCharge: boolean;
  /** Opened from a refund of a service not given: that is the reason, and no new draft is opened. */
  notProvided?: boolean;
  /** The voided invoice, and the new draft when one was opened. */
  onVoided: (replacementId: string | null) => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const shellText = useText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState<VoidReasonCode>(notProvided ? 'other' : 'wrong_service');
  const [note, setNote] = useState(notProvided ? text('refundReasonNotProvided') : '');
  const [reopen, setReopen] = useState(canCharge && !notProvided);
  const [problem, setProblem] = useState<AccountProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const [refunding, setRefunding] = useState<RefundTo | null>(null);
  /** A void was sent and no answer came: it may have been kept. */
  const unanswered = useRef(false);
  const hasPaid = inv.totals.paid.minor !== '0' || problem?.kind === 'has_payments';
  const paid =
    problem?.kind === 'has_payments' && problem.amount !== null ? problem.amount : inv.totals.paid;
  const cash = useCashRefusal(tenantId, inv, allowed && refundAllowed && hasPaid);
  const belowUnit = hasPaid && cash.data === true;

  if (refunding !== null) {
    return (
      <RefundDialog
        tenantId={tenantId}
        inv={inv}
        allowed={refundAllowed}
        to={refunding}
        onRefunded={() => {
          setProblem(null);
          setRefunding(null);
        }}
        onClose={() => {
          setRefunding(null);
        }}
      />
    );
  }

  /** The invoice as the server has it now, or null when that cannot be read. */
  const readAgain = async (): Promise<Invoice | null> => {
    const read = await sendBilling(() =>
      shell.api.GET('/billing/invoices/{id}', { params: { path: { id: inv.id } } }),
    );
    return read.ok ? read.data : null;
  };

  const send = async () => {
    setBusy(true);
    const outcome = await accountWrites(shell.api).void(inv, {
      reasonCode: reason,
      ...(note.trim() === '' ? {} : { note: note.trim() }),
      reopenWithLines: reopen,
    });
    const failure = outcome.ok ? null : outcome.failure;
    if (failure?.kind === 'offline') unanswered.current = true;
    const already =
      failure?.kind === 'refused' && failure.code === 'voided' ? await readAgain() : null;
    setBusy(false);
    if (already !== null) {
      settleInvoices(queryClient, tenantId, [already]);
      if (unanswered.current) {
        onVoided(already.voided?.replacedById ?? null);
        return;
      }
    }
    if (outcome.ok) {
      const next = outcome.data.replacement;
      settleInvoices(
        queryClient,
        tenantId,
        next === null ? [outcome.data.invoice] : [outcome.data.invoice, next],
      );
      onVoided(next?.id ?? null);
      return;
    }
    const fresh = staleInvoice(outcome.failure);
    if (fresh) queryClient.setQueryData(invoiceKey(tenantId, inv.id), fresh);
    setProblem(accountProblemOf(outcome.failure));
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('voidTitle', { number: inv.number ?? '' })}
        description={[inv.patient.displayName, inv.doctor.name ?? ''].filter(Boolean).join(' · ')}
        closeLabel={text('invClose')}
        className="w-(--shifa-size-command)"
      >
        <div data-testid="void-dialog" className="flex flex-col gap-4">
          {!allowed ? (
            <Callout tone="warning" data-kind="void-denied" title={text('voidDeniedTitle')}>
              {text('voidDeniedText')}
            </Callout>
          ) : hasPaid ? (
            <Callout tone="warning" data-kind="void-paid" title={text('voidHasPaymentsTitle')}>
              {text(belowUnit ? 'voidBelowUnitText' : 'voidHasPaymentsText', {
                amount: amountText(text, paid),
              })}
            </Callout>
          ) : (
            <Callout tone="info" title={text('voidKeepsTitle')}>
              {text('voidKeepsText')}
            </Callout>
          )}
          {problem !== null && problem.kind !== 'has_payments' && (
            <AccountProblemNote problem={problem} />
          )}
          <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-1 rounded-control bg-bg-surface-raised px-4 py-3 text-data">
            <dt className="font-semibold">{text('invTotal')}</dt>
            <dd className="m-0 font-semibold tabular-nums">
              <bdi>{amountText(text, inv.totals.total)}</bdi>
            </dd>
            <dt className="text-text-muted">{text('invPaid')}</dt>
            <dd className="m-0 tabular-nums">
              <bdi>{amountText(text, paid)}</bdi>
            </dd>
          </dl>
          {allowed && !hasPaid && (
            <>
              <Select
                label={text('voidReason')}
                required
                items={REASONS.map(([value, key]) => ({ value, label: text(key) }))}
                value={reason}
                onValueChange={(v) => {
                  if (v !== null) setReason(v as VoidReasonCode);
                }}
              />
              <Textarea
                label={text('voidNote')}
                hint={text('voidNoteHint')}
                dir="auto"
                maxLength={200}
                value={note}
                onValueChange={setNote}
              />
              <Checkbox
                checked={reopen}
                disabled={!canCharge}
                onCheckedChange={(v) => {
                  setReopen(v);
                }}
              >
                {text('voidReopen')}
              </Checkbox>
            </>
          )}
          <DialogActions>
            <Button variant="ghost" onClick={onClose}>
              {shellText('back')}
            </Button>
            {allowed && hasPaid ? (
              <>
                <Button
                  variant={belowUnit ? 'primary' : 'secondary'}
                  onClick={() => {
                    setRefunding('credit');
                  }}
                >
                  {text('voidCreditFirst')}
                </Button>
                {!belowUnit && (
                  <Button
                    variant="primary"
                    loading={cash.isLoading}
                    onClick={() => {
                      setRefunding('cash');
                    }}
                  >
                    {text('voidRefundFirst')}
                  </Button>
                )}
              </>
            ) : (
              <Button variant="danger" disabled={!allowed || busy} onClick={() => void send()}>
                {text('voidGo')}
              </Button>
            )}
          </DialogActions>
        </div>
      </DialogContent>
    </Dialog>
  );
}
