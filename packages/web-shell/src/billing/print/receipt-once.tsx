// A receipt printed once when it is saved (slice A-06-12; criterion 47): the payment and the refund
// dialogs print the new receipt at the branch's width as soon as the server returns it, and offer
// it again («طباعة نسخة», which the server marks «نسخة»); a print that failed says so.
import { useEffect, useRef, useState } from 'react';
import { type ReceiptPrintWidth, useBillingPrint } from './use-print.tsx';

export function useReceiptOnce(receiptId: string | null, width: ReceiptPrintWidth | null) {
  const prints = useBillingPrint();
  const [printFailed, setPrintFailed] = useState(false);
  const printed = useRef<string | null>(null);
  const print = async () => {
    if (receiptId === null || width === null) return;
    setPrintFailed(false);
    setPrintFailed(!(await prints.receipt(receiptId, width)));
  };
  // Once per receipt: a re-render never prints a second one.
  useEffect(() => {
    if (receiptId === null || width === null || printed.current === receiptId) return;
    printed.current = receiptId;
    void print();
  });
  return { printFailed, print };
}
