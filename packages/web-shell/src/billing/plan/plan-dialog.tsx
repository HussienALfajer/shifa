// «خطة تقسيط» (slice A-06-11b; drawing `A06Plan` states `planNew`, `planMismatch`, `planView`,
// `planEdit`; criteria 19, 43; gap 21; improvements 11, 13): over the invoice drawer. With no plan
// it opens on a new one (a down payment and three monthly installments for what is left); with one
// it shows the plan read only, each row's state and days late, and «دفع القسط المتأخر», and
// «تعديل الخطة» edits it with what was paid kept. The rows add up to the plan's total or neither
// save is offered. Saving sends minor units with the invoice's version; «حفظ وقبض الدفعة الأولى»
// then opens the payment dialog. The schedule's print waits for A-06-12.
import {
  Badge,
  Button,
  Callout,
  DatePicker,
  Dialog,
  DialogActions,
  DialogContent,
  IconButton,
  NumberInput,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useShell } from '../../providers.tsx';
import { accountWrites, settleInvoices } from '../account-data.ts';
import { type AccountProblem, AccountProblemNote, accountProblemOf } from '../account-problem.tsx';
import { dayIn } from '../format.ts';
import { staleInvoice } from '../invoice/use-editor.ts';
import { amountText } from '../invoice/view.ts';
import { type Invoice, invoiceKey } from '../invoice-data.ts';
import { fieldOf, minorOf } from '../pay/amounts.ts';
import { CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { PlanView } from './plan-view.tsx';
import {
  addRow,
  checkRows,
  type PlanRow,
  planBody,
  planTarget,
  spread,
  startRows,
} from './rows.ts';

export function PlanDialog({
  tenantId,
  inv,
  timeZone,
  canPay,
  onPay,
  onClose,
}: {
  tenantId: string;
  inv: Invoice;
  timeZone: string;
  /** The member's own drawer is open. */
  canPay: boolean;
  /** Close and open the payment dialog over the invoice. */
  onPay: () => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const [editing, setEditing] = useState(inv.plan === null);
  const overdue = inv.plan?.installments.some((i) => i.state === 'overdue') === true;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('planTitle')}
        description={[inv.patient.displayName, inv.number ?? '', inv.doctor.name ?? '']
          .filter((s) => s !== '')
          .join(' · ')}
        closeLabel={text('invClose')}
        className="w-(--shifa-size-command)"
      >
        <div data-testid="plan-dialog" className="flex flex-col gap-4">
          <div>
            <Badge tone={overdue && !editing ? 'warning' : 'info'}>
              {text(overdue && !editing ? 'planBadgeOverdue' : 'planBadgeNoInterest')}
            </Badge>
          </div>
          {editing ? (
            <PlanEditor
              tenantId={tenantId}
              inv={inv}
              timeZone={timeZone}
              canPay={canPay}
              onPay={onPay}
              onClose={onClose}
            />
          ) : (
            <PlanView
              tenantId={tenantId}
              inv={inv}
              timeZone={timeZone}
              canPay={canPay}
              onEdit={() => {
                setEditing(true);
              }}
              onPay={onPay}
              onClose={onClose}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PlanEditor({
  tenantId,
  inv,
  timeZone,
  canPay,
  onPay,
  onClose,
}: {
  tenantId: string;
  inv: Invoice;
  timeZone: string;
  canPay: boolean;
  onPay: () => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const today = dayIn(new Date().toISOString(), timeZone);
  const [rows, setRows] = useState<PlanRow[]>(() => startRows(inv, today));
  const [problem, setProblem] = useState<AccountProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const currency = inv.currency;
  const target = planTarget(inv);
  const check = checkRows(rows, target);
  const edit = inv.plan !== null;
  const money = (minor: bigint) => amountText(text, { currency, minor: minor.toString() });

  const set = (key: string, change: Partial<PlanRow>) => {
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));
  };

  const save = async (pay: boolean) => {
    setBusy(true);
    const outcome = await accountWrites(shell.api).plan(inv, planBody(rows));
    setBusy(false);
    if (outcome.ok) {
      settleInvoices(queryClient, tenantId, [outcome.data]);
      if (pay) onPay();
      else onClose();
      return;
    }
    const fresh = staleInvoice(outcome.failure);
    if (fresh) {
      // The fresh plan is drawn at once (improvement 7): a second save never sends the old rows.
      queryClient.setQueryData(invoiceKey(tenantId, inv.id), fresh);
      setRows(startRows(fresh, today));
    }
    setProblem(accountProblemOf(outcome.failure));
  };

  let n = 0;
  return (
    <>
      {edit && (
        <Callout tone="info" title={text('planEditTitle')}>
          {text('planEditText')}
        </Callout>
      )}
      {problem !== null && <AccountProblemNote problem={problem} />}
      <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-1 rounded-control bg-bg-surface-raised px-4 py-3 text-data">
        <dt className="font-semibold">{text('planInvoiceTotal')}</dt>
        <dd className="m-0 font-semibold tabular-nums">
          <bdi>{amountText(text, inv.totals.total)}</bdi>
        </dd>
        <dt className="text-text-muted">{text('planPaidSoFar')}</dt>
        <dd className="m-0 tabular-nums">
          <bdi>{amountText(text, inv.totals.paid)}</bdi>
        </dd>
      </dl>
      <div role="group" aria-label={text('planRows')} className="flex flex-col gap-2">
        {rows.map((r) => {
          if (r.kind === 'installment') n += 1;
          const name = r.kind === 'down' ? text('planDown') : text('planInstallmentN', { n });
          return (
            <div
              key={r.key}
              data-slot="plan-row"
              data-locked={r.locked ? 'true' : undefined}
              className="flex flex-wrap items-end gap-x-3 gap-y-1"
            >
              <span className="basis-full text-data font-semibold">{name}</span>
              <DatePicker
                className="min-w-0 flex-1"
                label={text('planDate')}
                value={r.dueDate}
                min={r.locked ? undefined : today}
                disabled={r.locked}
                onValueChange={(v) => {
                  if (v !== null) set(r.key, { dueDate: v });
                }}
              />
              <div data-slot="plan-amount" className="min-w-0 flex-1">
                <NumberInput
                  label={text('planAmount')}
                  unit={text(CURRENCY_SYMBOL[currency])}
                  value={r.minor === null ? null : fieldOf(currency, r.minor)}
                  min={0}
                  disabled={r.locked}
                  onValueChange={(v) => {
                    set(r.key, { minor: minorOf(currency, v) });
                  }}
                />
              </div>
              {r.locked ? (
                <Badge tone="success">{text('planPaidBadge')}</Badge>
              ) : r.kind === 'installment' && rows.length > 2 ? (
                <IconButton
                  icon="trash"
                  variant="ghost"
                  label={text('planRemove', { name })}
                  onClick={() => {
                    setRows((all) => all.filter((x) => x.key !== r.key));
                  }}
                />
              ) : (
                <span className="w-(--shifa-size-control-md)" />
              )}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          startIcon="plus"
          onClick={() => {
            setRows((all) => addRow(all, today));
          }}
        >
          {text('planAdd')}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setRows((all) => spread(all, target, today));
          }}
        >
          {text('planSpread')}
        </Button>
      </div>
      <p
        data-slot="plan-check"
        data-state={check.state === 'ok' ? 'ok' : 'bad'}
        aria-live="polite"
        className={`m-0 rounded-control px-4 py-2 text-data ${
          check.state === 'ok' ? 'bg-status-success-bg' : 'bg-status-danger-bg'
        }`}
      >
        {check.state === 'ok'
          ? text('planCheckOk', { sum: money(check.sum) })
          : check.state === 'empty'
            ? text('planCheckEmpty')
            : text(check.state === 'short' ? 'planCheckShort' : 'planCheckOver', {
                sum: money(check.sum),
                by: money(check.by),
              })}
        <span className="ms-2 text-caption text-text-muted">{text('planRateNote')}</span>
      </p>
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          {text('invCancel')}
        </Button>
        {edit ? (
          <Button
            variant="primary"
            disabled={check.state !== 'ok' || busy}
            onClick={() => void save(false)}
          >
            {text('planSaveEdit')}
          </Button>
        ) : (
          <>
            <Button
              variant="secondary"
              disabled={check.state !== 'ok' || busy}
              onClick={() => void save(false)}
            >
              {text('planSave')}
            </Button>
            <Button
              variant="primary"
              disabled={check.state !== 'ok' || busy || !canPay}
              onClick={() => void save(true)}
            >
              {text('planSaveAndPay')}
            </Button>
          </>
        )}
      </DialogActions>
    </>
  );
}
