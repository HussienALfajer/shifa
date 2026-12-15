// The payment dialog (slice A-06-11a; drawing `A06Pay`; screen contract row «الدفع»): over the
// invoice drawer, for the invoice and this branch's earlier open ones (gap 28), or a deposit on a
// draft (criterion 18). The tenders, the live remainder in every enabled currency (improvement 8),
// the change and how it was reached, where the residue goes (gaps 15–17), the patient's credit, the
// drawer's shortfall from the server's preview (never blocks), every refusal, a lost answer retried
// on the same command, and the saved state with the change shown large (improvement 10). The
// primary button reads «قبض وطباعة الإيصال»: the saved receipt prints at the branch's width (A-06-12).
import type { Currency } from '@shifa/money';
import {
  Badge,
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  Radio,
  RadioGroup,
  SegmentedControl,
  SkeletonGroup,
  SkeletonText,
  Switch,
} from '@shifa/ui';
import type { SessionView } from '../../session.ts';
import { type BillingContext, type RatesNow, useRatesNow } from '../data.ts';
import { useDeviceBilling } from '../device.ts';
import { formatMoney } from '../format.ts';
import { amountText } from '../invoice/view.ts';
import { type Invoice, invoiceAccess } from '../invoice-data.ts';
import { ratesTime } from '../offline/invoice.ts';
import { CURRENCY_SHORT, CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { TenderRows } from './rows.tsx';
import { PaySaved } from './saved.tsx';
import { type PayProblem, type PayState, usePay } from './use-pay.ts';

export function PayDialog({
  tenantId,
  session,
  inv,
  ctx,
  mode,
  patientId,
  onClose,
}: {
  tenantId: string;
  session: SessionView;
  /** Null: a deposit with no invoice, kept as the patient's credit (gap 27). */
  inv: Invoice | null;
  ctx: BillingContext;
  mode: 'pay' | 'deposit';
  patientId?: string;
  onClose: () => void;
}) {
  const text = useBillingText();
  const now = useRatesNow(tenantId, inv?.branchId ?? ctx.branchId).data;
  const title =
    inv === null
      ? text('payCreditTitle')
      : mode === 'deposit'
        ? text('payDepositTitle')
        : inv.number === null && inv.provisionalNumber !== null
          ? text('payTitleProvisional', { number: inv.provisionalNumber })
          : text('payTitle', { number: inv.number ?? '' });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={title}
        closeLabel={text('invClose')}
        className="w-(--shifa-size-command)"
      >
        {now === undefined ? (
          <SkeletonGroup label={text('invLoading')}>
            <SkeletonText lines={5} />
          </SkeletonGroup>
        ) : (
          <PayBody
            tenantId={tenantId}
            session={session}
            inv={inv}
            ctx={ctx}
            now={now}
            mode={mode}
            {...(patientId === undefined ? {} : { patientId })}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PayBody({
  tenantId,
  session,
  inv,
  ctx,
  now,
  mode,
  patientId,
  onClose,
}: {
  tenantId: string;
  session: SessionView;
  inv: Invoice | null;
  ctx: BillingContext;
  now: RatesNow;
  mode: 'pay' | 'deposit';
  patientId?: string;
  onClose: () => void;
}) {
  const text = useBillingText();
  const together =
    mode === 'pay' && inv !== null
      ? inv.openBalanceElsewhere
          .filter((o) => o.branchId === inv.branchId && o.id !== inv.id)
          .map((o) => ({ id: o.id, balance: o.balance }))
      : [];
  const pay = usePay(tenantId, ctx, now, {
    inv,
    together,
    mode,
    ...(patientId === undefined ? {} : { patientId }),
  });
  if (pay.saved !== null) {
    return <PaySaved result={pay.saved} width={ctx.receiptWidth} onClose={onClose} />;
  }
  const symbol = (c: Currency) => text(CURRENCY_SYMBOL[c]);
  const access = invoiceAccess(session);
  return (
    <div className="flex flex-col gap-4" data-testid="pay-dialog">
      {pay.onDevice && <OnDevice zone={ctx.timeZone} />}
      <p className="m-0 text-data text-text-muted">
        {mode === 'deposit'
          ? text(inv === null ? 'payCreditText' : 'payDepositText')
          : text(together.length > 0 ? 'payDueTogether' : 'payDue', {
              amount: `${formatMoney({ currency: pay.currency, minor: pay.due.toString() })} ${symbol(pay.currency)}`,
              count: together.length + 1,
            })}
      </p>
      {pay.problem !== null && <PayProblemNote problem={pay.problem} canKeep={pay.canKeep} />}
      {mode === 'pay' && pay.creditAll > 0n && (
        <Switch checked={pay.useCredit} onCheckedChange={pay.setUseCredit}>
          {text('payUseCredit', {
            amount: `${formatMoney({ currency: pay.currency, minor: pay.creditAll.toString() })} ${symbol(pay.currency)}`,
          })}
        </Switch>
      )}
      <TenderRows pay={pay} ctx={ctx} now={now} override={access.override && !pay.onDevice} />
      <Figures pay={pay} mode={mode} />
      {pay.drawerShort.length > 0 && (
        <Callout tone="warning" data-kind="drawer-short">
          {text('payDrawerShort', {
            currencies: pay.drawerShort.map((c) => text(CURRENCY_SHORT[c])).join('، '),
          })}
        </Callout>
      )}
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {text('invCancel')}
        </Button>
        {pay.canKeep && pay.problem?.kind === 'offline' && (
          <Button
            variant="secondary"
            startIcon="wifi-slash"
            disabled={pay.busy}
            onClick={() => {
              void pay.keepOnDevice();
            }}
          >
            {text('paySaveOffline')}
          </Button>
        )}
        <Button
          variant="primary"
          disabled={!pay.canPay}
          onClick={() => {
            void pay.pay();
          }}
        >
          {text(
            pay.problem?.kind === 'ratesChanged'
              ? 'payAtNewRate'
              : pay.problem?.kind === 'offline'
                ? 'payRetry'
                : 'payTakeAndPrint',
          )}
        </Button>
      </DialogActions>
    </div>
  );
}

/** The live remainder or the change, and the choices that shape the change. */
function Figures({ pay, mode }: { pay: PayState; mode: 'pay' | 'deposit' }) {
  const text = useBillingText();
  const live = pay.live;
  if (live === null) {
    return (
      <Callout tone="warning" data-kind="pay-no-rate">
        {text('payLiveNoRate')}
      </Callout>
    );
  }
  const money = (currency: string, minor: bigint) =>
    amountText(text, { currency, minor: minor.toString() });
  const over = live.overpaid > 0n;
  return (
    <section
      aria-labelledby="pay-figures"
      className="flex flex-col gap-3 rounded-control bg-bg-surface-raised px-4 py-3"
    >
      <h3 id="pay-figures" className="m-0 text-body font-semibold">
        {text(over && mode === 'pay' ? 'payChangeTitle' : 'payRemainderTitle')}
      </h3>
      {!over && (
        <ul
          data-slot="pay-remainder"
          className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-data tabular-nums"
        >
          {live.remainderIn.map((m) => (
            <li key={m.currency}>
              <bdi>{money(m.currency, m.minor)}</bdi>
            </li>
          ))}
        </ul>
      )}
      {over && mode === 'pay' && (
        <>
          <SegmentedControl
            aria-label={text('payChangeIn')}
            items={[
              ...pay.enabled.map((c) => ({ value: c, label: text(CURRENCY_SHORT[c]) })),
              ...(pay.enabled.length > 1 ? [{ value: 'mix', label: text('payChangeMix') }] : []),
            ]}
            value={pay.change}
            onValueChange={(v) => {
              pay.setChange(v as Currency | 'mix');
            }}
          />
          <ul data-slot="pay-change" className="m-0 flex list-none flex-col gap-1 p-0">
            {live.change.map((c) => (
              <li key={c.currency} className="flex items-baseline gap-3 text-data">
                <b className="text-heading-sm tabular-nums">
                  <bdi>{money(c.currency, c.minor)}</bdi>
                </b>
                <span className="text-caption text-text-muted">
                  {text(c.how === 'whole_units' ? 'payHowWhole' : 'payHowNearest')}
                </span>
              </li>
            ))}
          </ul>
          {live.rounding !== null && (
            <RadioGroup
              label={text('payResidue', {
                amount: money(
                  pay.currency,
                  live.rounding.minor < 0n ? -live.rounding.minor : live.rounding.minor,
                ),
              })}
              value={pay.residue}
              onValueChange={(v) => {
                pay.setResidue(v === 'credit' ? 'credit' : 'rounding');
              }}
              orientation="horizontal"
            >
              <Radio value="rounding">{text('payResidueRounding')}</Radio>
              <Radio value="credit">{text('payResidueCredit')}</Radio>
            </RadioGroup>
          )}
        </>
      )}
      {live.toCredit !== null && (
        <span data-slot="pay-to-credit" className="text-caption text-text-muted">
          {text('payToCredit', { amount: money(live.toCredit.currency, live.toCredit.minor) })}
        </span>
      )}
    </section>
  );
}

const PROBLEM_TEXT: Record<string, Parameters<ReturnType<typeof useBillingText>>[0]> = {
  no_open_session: 'payNoSession',
  session_awaiting_approval: 'paySessionAwaiting',
  session_not_open: 'payNoSession',
  session_past_day: 'paySessionPastDay',
  overpaid_choose: 'payOverpaidChoose',
  currency_off: 'payCurrencyOff',
  command_id_taken: 'payCommandTaken',
  no_credit: 'payNoCredit',
  credit_over_due: 'payCreditOverDue',
  no_rate_today: 'payBlockedNoRate',
  transfer_reference: 'payTransferNoRef',
  device_required: 'invDeviceText',
};

/** «دون اتصال · أسعار 09:05» and what saving on the device means (`A06Pay` offline). */
function OnDevice({ zone }: { zone: string }) {
  const text = useBillingText();
  const time = ratesTime(useDeviceBilling().local, zone);
  return (
    <>
      <Badge tone="warning" data-kind="pay-offline">
        {text('payOfflineBadge', { time })}
      </Badge>
      <Callout tone="info" icon="wifi-slash" title={text('payOfflineTitle')}>
        {text('payOfflineText', { time })}
      </Callout>
    </>
  );
}

function PayProblemNote({ problem, canKeep }: { problem: PayProblem; canKeep: boolean }) {
  const text = useBillingText();
  if (problem.kind === 'overrideBound') return null;
  if (problem.kind === 'device') {
    return (
      <Callout tone="danger" data-kind={problem.code}>
        {text(problem.code === 'no_open_session' ? 'payNoSession' : 'payOfflineCashOnly')}
      </Callout>
    );
  }
  // The reception device can keep it: the drawing's «لم يُحفظ الدفع» with «حفظ دون اتصال» (gap 20).
  if (problem.kind === 'offline' && canKeep) {
    return (
      <Callout tone="danger" icon="wifi-slash" data-kind="offline" title={text('payFailedTitle')}>
        {text('payFailedText')}
      </Callout>
    );
  }
  if (problem.kind === 'offline') {
    return (
      <Callout tone="danger" icon="wifi-slash" data-kind="offline" title={text('payLostTitle')}>
        {text('payLostText')}
      </Callout>
    );
  }
  if (problem.kind === 'ratesChanged') {
    return (
      <Callout tone="warning" data-kind="ratesChanged" title={text('payRatesChangedTitle')}>
        {text('payRatesChangedText')}
      </Callout>
    );
  }
  const key =
    problem.kind === 'notPayable' ? 'payNotPayable' : (PROBLEM_TEXT[problem.code] ?? 'invFailed');
  return (
    <Callout tone="danger" data-kind={problem.kind === 'refused' ? problem.code : problem.kind}>
      {text(key)}
    </Callout>
  );
}
