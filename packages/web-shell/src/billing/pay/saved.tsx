// The payment dialog once saved (slice A-06-11a; drawing `A06Pay`; improvement 10): the change to
// hand back shown large, from the server's receipt, with the receipt number. The receipt prints
// once on save at the branch's width (A-06-12; criterion 47); «طباعة نسخة» prints it again, which
// the server marks «نسخة». A print that failed says so and offers the print again.
import { Button, Callout, DialogActions } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { amountText } from '../invoice/view.ts';
import type { PaymentResult } from '../invoice-data.ts';
import { type ReceiptPrintWidth, useBillingPrint } from '../print/use-print.tsx';
import { useBillingText } from '../text.ts';

export function PaySaved({
  result,
  width,
  onClose,
}: {
  result: PaymentResult;
  width: ReceiptPrintWidth;
  onClose: () => void;
}) {
  const text = useBillingText();
  const receipt = result.receipt;
  const change = receipt.lines.filter((l) => l.direction === 'out');
  const prints = useBillingPrint();
  const [printFailed, setPrintFailed] = useState(false);
  const printed = useRef(false);
  const print = async () => {
    setPrintFailed(false);
    setPrintFailed(!(await prints.receipt(receipt.id, width)));
  };
  // Once, on save: a re-render never prints a second receipt.
  useEffect(() => {
    if (printed.current) return;
    printed.current = true;
    void print();
  });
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
      {printFailed && (
        <Callout tone="danger" data-kind="print-failed">
          {text('printFailed')}
        </Callout>
      )}
      <DialogActions>
        <Button variant="ghost" startIcon="printer" onClick={() => void print()}>
          {text(printFailed ? 'printReceipt' : 'printReceiptAgain')}
        </Button>
        <Button variant="primary" onClick={onClose}>
          {text('payDone')}
        </Button>
      </DialogActions>
    </div>
  );
}
