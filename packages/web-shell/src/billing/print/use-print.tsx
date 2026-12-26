// The billing prints (slice A-06-12; criteria 25, 31, 47; gap 34): read a print route, build the
// Receipt component's props and print them on A-05's print path (`../../print/print-page.tsx`):
// a roll (58 or 80 mm) as long as the document, A5 and A4 by name. A receipt prints at the
// branch's width (`BillingContext.receiptWidth`, the ticket printer's) unless asked for A5; the
// server marks a second print «نسخة». Each print answers whether it printed: a route that did not
// answer prints nothing and the screen says so.
import { Receipt, receiptPrintCss } from '@shifa/ui';
import { useSameMember } from '../../clinical/same-member.ts';
import { type PrintOptions, printPage } from '../../print/print-page.tsx';
import { useShell } from '../../providers.tsx';
import { useDeviceBilling } from '../device.ts';
import { useBillingText } from '../text.ts';
import { invoiceDoc, type PrintDoc, receiptDoc } from './print-docs.ts';
import { zDoc } from './z-doc.ts';

/** The shortest roll printed, in millimetres. */
const MIN_ROLL_MM = 80;

export type ReceiptPrintWidth = '58' | '80' | 'a5';
export type ZWidth = '80' | 'a4';

/** Prints one document on its paper. */
export function printDoc(doc: PrintDoc, options: PrintOptions = {}): Promise<void> {
  const width = doc.width ?? 80;
  return printPage(
    {
      title: doc.number === undefined ? doc.title : `${doc.title} ${doc.number}`,
      node: <Receipt {...doc} />,
      slot: 'receipt',
      minMm: MIN_ROLL_MM,
      css: (length) =>
        typeof width === 'number' ? receiptPrintCss(width, length) : receiptPrintCss(width),
      frameWidth: width === 'a4' ? '230mm' : width === 'a5' ? '170mm' : '120mm',
    },
    options,
  );
}

export function useBillingPrint() {
  const { shell } = useShell();
  const text = useBillingText();
  const api = shell.api;
  // A receipt made on the device offline prints from the device (A-06-13: «دون اتصال»).
  const device = useDeviceBilling();
  const sameMember = useSameMember();
  const attempt = async (run: () => Promise<PrintDoc | null>): Promise<boolean> => {
    const here = sameMember();
    try {
      const doc = await run();
      if (doc === null) return false;
      // Whoever sits here now is not who asked: nothing opens over their page.
      if (!here()) return true;
      await printDoc(doc, { stillHere: here });
      return true;
    } catch {
      return false;
    }
  };
  return {
    receipt: (receiptId: string, width: ReceiptPrintWidth) =>
      attempt(async () => {
        const held = device.local?.prints.get(receiptId);
        if (held) return receiptDoc(text, { ...held, width });
        const { data } = await api.GET('/billing/receipts/{id}/print', {
          params: { path: { id: receiptId }, query: { width } },
        });
        return data ? receiptDoc(text, data) : null;
      }),
    invoice: (invoiceId: string, plan: boolean) =>
      attempt(async () => {
        const { data } = await api.GET('/billing/invoices/{id}/print', {
          params: { path: { id: invoiceId }, query: plan ? { plan: 'true' } : {} },
        });
        return data ? invoiceDoc(text, data) : null;
      }),
    z: (sessionId: string, width: ZWidth) =>
      attempt(async () => {
        const { data } = await api.GET('/billing/sessions/{id}/z-report', {
          params: { path: { id: sessionId }, query: { width } },
        });
        return data ? zDoc(text, data) : null;
      }),
  };
}
