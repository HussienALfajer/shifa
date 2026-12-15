// The payment dialog once saved (slice A-06-11a; drawing `A06Pay`; improvement 10): the change to
// hand back shown large, from the server's receipt, with the receipt number. The print and its
// button come with A-06-12.
import { Button, Callout, DialogActions } from '@shifa/ui';
import { amountText } from '../invoice/view.ts';
import type { PaymentResult } from '../invoice-data.ts';
import { useBillingText } from '../text.ts';

export function PaySaved({ result, onClose }: { result: PaymentResult; onClose: () => void }) {
  const text = useBillingText();
  const receipt = result.receipt;
  const change = receipt.lines.filter((l) => l.direction === 'out');
  return (
    <div className="flex flex-col gap-4" data-testid="pay-saved">
      <Callout
        tone="success"
        icon="check-circle"
        title={text(receipt.kind === 'deposit' ? 'paySavedDeposit' : 'paySaved', {
          number: receipt.number ?? '',
        })}
      >
        {text(change.length > 0 ? 'paySavedGiveChange' : 'paySavedNoChange')}
      </Callout>
      {change.length > 0 && (
        <ul data-slot="pay-saved-change" className="m-0 flex list-none flex-col gap-2 p-0">
          {change.map((l) => (
            <li
              key={`${l.currency}-${l.amount.minor}`}
              className="text-heading-lg font-semibold tabular-nums"
            >
              <bdi>{amountText(text, l.amount)}</bdi>
            </li>
          ))}
        </ul>
      )}
      {receipt.toCredit !== null && (
        <span className="text-data text-text-muted">
          {text('payToCredit', { amount: amountText(text, receipt.toCredit) })}
        </span>
      )}
      <DialogActions>
        <Button variant="primary" onClick={onClose}>
          {text('payDone')}
        </Button>
      </DialogActions>
    </div>
  );
}
