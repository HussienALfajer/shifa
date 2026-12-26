// «استرداد» (slice A-06-11b; drawing `A06Plan` states `refundFull`, `refundPart`, `refundCredit`,
// `refundDrawer`, `refundNoPerm`; criteria 20, 44; gaps 22–24): over the invoice drawer, or from
// «إلغاء الفاتورة» when the invoice has payments (gap 25). What was paid and how, the reason, cash
// now or the patient's credit, a field per original tender currency filled from the server's cap
// at today's give rates, what it comes to, the drawer's shortfall with «كله بالليرة», every refusal
// and a lost answer retried as the same refund. Without `billing.refund` the dialog says who can,
// and sends nothing. The refund's receipt prints once saved at the branch's width (A-06-12;
// criterion 47), also when the void dialog takes the result.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { type Currency, isCurrency } from '@shifa/money';
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  NumberInput,
  Radio,
  RadioGroup,
  Select,
} from '@shifa/ui';
import type { RefundReasonCode, RefundResult } from '../account-data.ts';
import { AccountProblemNote, receiptNumber } from '../account-problem.tsx';
import { useBillingContext } from '../data.ts';
import { timeIn } from '../format.ts';
import { amountText } from '../invoice/view.ts';
import type { Invoice } from '../invoice-data.ts';
import { fieldOf, minorOf } from '../pay/amounts.ts';
import { useReceiptOnce } from '../print/receipt-once.tsx';
import { useBillingPrint } from '../print/use-print.tsx';
import { CURRENCY_NAME, CURRENCY_SHORT, CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { type RefundState, type RefundTo, useRefund } from './use-refund.ts';

const REASONS = [
  ['not_provided', 'refundReasonNotProvided'],
  ['wrong_charge', 'refundReasonWrongCharge'],
  ['patient_request', 'refundReasonPatient'],
  ['other', 'refundReasonOther'],
] as const;

export function RefundDialog({
  tenantId,
  inv,
  allowed,
  to = 'cash',
  fromCredit,
  onRefunded,
  onSaved,
  onVoid,
  onClose,
}: {
  tenantId: string;
  inv: Invoice;
  /** `billing.refund`, not a support session. */
  allowed: boolean;
  to?: RefundTo;
  /** The patient's credit given back in cash (A-06-13 «استرداد الزيادة»), starting at `excess`. */
  fromCredit?: {
    excess: bigint | null;
    /** Why less than the excess goes back in cash, or null. */
    note: string | null;
  };
  /** Called once the refund is recorded; without it the dialog shows the receipt. */
  onRefunded?: (result: RefundResult) => void;
  /** Told that the refund is recorded, while the dialog shows its receipt. */
  onSaved?: () => void;
  /** Opens the invoice's void, for whoever may; the saved state leads there when it still stands. */
  onVoid?: (() => void) | undefined;
  onClose: () => void;
}) {
  const text = useBillingText();
  const r = useRefund(tenantId, inv, { allowed, to, fromCredit });
  const context = useBillingContext(tenantId, inv.branchId).data;
  const width = context?.receiptWidth ?? null;
  const zone = context?.timeZone ?? DEFAULT_TIME_ZONE;
  // Shown here: printed once on the saved state. Taken by the void dialog: printed as it is handed
  // over (the dialog closes at once, so a failed print is not reported there).
  const receiptPrint = useReceiptOnce(
    onRefunded === undefined ? (r.saved?.receipt.id ?? null) : null,
    width,
  );
  const prints = useBillingPrint();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('refundTitle')}
        description={[inv.patient.displayName, inv.number ?? ''].filter(Boolean).join(' · ')}
        closeLabel={text('invClose')}
        className="w-(--shifa-size-command)"
      >
        {r.saved !== null && onRefunded === undefined ? (
          <Saved
            result={r.saved}
            printFailed={receiptPrint.printFailed}
            stands={r.stands}
            onVoid={onVoid}
            onPrint={() => void receiptPrint.print()}
            onClose={onClose}
          />
        ) : (
          <div data-testid="refund-dialog" className="flex flex-col gap-4">
            <Body r={r} inv={inv} allowed={allowed} fromCredit={fromCredit} zone={zone} />
            <DialogActions>
              <Button variant="ghost" onClick={onClose}>
                {text('invCancel')}
              </Button>
              <Button
                variant="primary"
                disabled={!r.canRefund}
                onClick={() => {
                  void r.refund().then((done) => {
                    if (done === null) return;
                    onSaved?.();
                    if (onRefunded === undefined) return;
                    if (width !== null) void prints.receipt(done.receipt.id, width);
                    onRefunded(done);
                  });
                }}
              >
                {text(r.lost ? 'payRetry' : r.to === 'credit' ? 'refundToCredit' : 'refundGo')}
              </Button>
            </DialogActions>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Body({
  r,
  inv,
  allowed,
  fromCredit,
  zone,
}: {
  r: RefundState;
  inv: Invoice;
  allowed: boolean;
  fromCredit: { note: string | null } | undefined;
  zone: string;
}) {
  const text = useBillingText();
  const paid = fromCredit
    ? []
    : inv.payments.filter((p) => p.kind === 'payment' || p.kind === 'deposit');
  const preview = r.preview;
  const shown = Object.keys(r.lines).filter(isCurrency);
  return (
    <>
      {!allowed && (
        <Callout tone="warning" data-kind="refund-denied" title={text('refundDeniedTitle')}>
          {text('refundDeniedText')}
        </Callout>
      )}
      {r.problem !== null && <AccountProblemNote problem={r.problem} />}
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-data">
        {paid.map((p) => (
          <li key={`${p.receiptId}-${p.kind}`} className="flex justify-between gap-3">
            <span className="text-text-muted">
              {/* Taken on this device and not sent yet: no number to name it by. */}
              {p.number === null
                ? text('refundPaidOffline', { time: timeIn(p.at, zone) })
                : text('refundPaidIn', { number: p.number })}
            </span>
            <b className="tabular-nums">
              <bdi>{amountText(text, p.amount)}</bdi>
            </b>
          </li>
        ))}
      </ul>
      {fromCredit?.note && <p className="m-0 text-data text-text-muted">{fromCredit.note}</p>}
      <Select
        label={text('refundReason')}
        required
        items={REASONS.map(([value, key]) => ({ value, label: text(key) }))}
        value={r.reason}
        onValueChange={(v) => {
          if (v !== null) r.setReason(v as RefundReasonCode);
        }}
        disabled={!allowed || r.locked}
      />
      {!fromCredit && (
        <RadioGroup
          label={text('refundHow')}
          orientation="horizontal"
          value={r.to}
          disabled={!allowed || r.locked}
          onValueChange={(v) => {
            r.setTo(v === 'credit' ? 'credit' : 'cash');
          }}
        >
          <Radio value="cash">{text('refundCash')}</Radio>
          <Radio value="credit">{text('refundCredit')}</Radio>
        </RadioGroup>
      )}
      {r.to === 'cash' && allowed && (
        <>
          <span className="text-caption text-text-muted">{text('refundLinesNote')}</span>
          {shown.map((c: Currency) => (
            <div key={c} data-slot="refund-line" data-currency={c} className="flex items-end gap-3">
              <strong className="flex-1 self-center text-data">{text(CURRENCY_NAME[c])}</strong>
              <NumberInput
                label={text('refundGiven')}
                // Or it runs out of the dialog on a phone.
                className="min-w-0"
                unit={text(CURRENCY_SYMBOL[c])}
                min={0}
                disabled={r.locked}
                value={(() => {
                  const minor = r.lines[c];
                  return minor === undefined || minor === null ? null : fieldOf(c, minor);
                })()}
                onValueChange={(v) => {
                  r.setLine(c, minorOf(c, v));
                }}
              />
            </div>
          ))}
        </>
      )}
      {preview !== null && preview.drawerShort.length > 0 && r.to === 'cash' && (
        <Callout
          tone="warning"
          data-kind="drawer-short"
          title={text('refundShortTitle')}
          action={
            preview.sypOffer === null ? undefined : (
              <Button size="sm" variant="secondary" disabled={r.locked} onClick={r.takeSyp}>
                {text('refundAllSyp', { amount: amountText(text, preview.sypOffer) })}
              </Button>
            )
          }
        >
          {text('refundShortText', {
            currencies: preview.drawerShort.map((c) => text(CURRENCY_SHORT[c])).join('، '),
          })}
        </Callout>
      )}
      {preview !== null && (
        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-1 rounded-control bg-bg-surface-raised px-4 py-3 text-data">
          <dt className="text-text-muted">{text('refundCap')}</dt>
          <dd className="m-0 tabular-nums">
            <bdi>{amountText(text, preview.cap.base)}</bdi>
          </dd>
          <dt className="font-semibold">
            {text(r.to === 'credit' ? 'refundKeptAsCredit' : 'refundComesTo')}
          </dt>
          <dd className="m-0 font-semibold tabular-nums">
            <bdi>{amountText(text, preview.toCredit ?? preview.total)}</bdi>
          </dd>
        </dl>
      )}
    </>
  );
}

function Saved({
  result,
  printFailed,
  stands,
  onVoid,
  onPrint,
  onClose,
}: {
  result: RefundResult;
  printFailed: boolean;
  stands: boolean;
  onVoid: (() => void) | undefined;
  onPrint: () => void;
  onClose: () => void;
}) {
  const text = useBillingText();
  const out = result.receipt.lines.filter((l) => l.direction === 'out');
  return (
    <div className="flex flex-col gap-4" data-testid="refund-saved">
      <Callout
        tone="success"
        icon="check-circle"
        title={text('refundSaved', { number: receiptNumber(text, result.receipt) })}
      >
        {text(out.length > 0 ? 'refundSavedGive' : 'refundSavedCredit')}
      </Callout>
      {out.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {out.map((l) => (
            <li key={l.currency} className="text-heading-lg font-semibold tabular-nums">
              <bdi>{amountText(text, l.amount)}</bdi>
            </li>
          ))}
        </ul>
      )}
      {stands && (
        <Callout
          tone="info"
          data-kind="refund-stands"
          action={
            onVoid === undefined ? undefined : (
              <Button size="sm" variant="secondary" onClick={onVoid}>
                {text('voidMenu')}
              </Button>
            )
          }
        >
          {text('refundStands')}
        </Callout>
      )}
      {printFailed && (
        <Callout tone="danger" data-kind="print-failed">
          {text('printFailed')}
        </Callout>
      )}
      <DialogActions>
        <Button variant="ghost" startIcon="printer" onClick={onPrint}>
          {text(printFailed ? 'printReceipt' : 'printReceiptAgain')}
        </Button>
        <Button variant="primary" onClick={onClose}>
          {text('payDone')}
        </Button>
      </DialogActions>
    </div>
  );
}
