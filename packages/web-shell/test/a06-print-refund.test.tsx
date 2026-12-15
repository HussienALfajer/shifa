// Slice A-06-12, the review's findings on the prints (written after the code): a refund's receipt
// prints once saved at the branch's width, also when the void dialog takes the refund (criterion
// 47); with the SYP display (criterion 32) what is owed reads in Syrian pounds first, on the
// receipt and the A5 invoice (criterion 31).
import { createI18n } from '@shifa/i18n/runtime';
import type { ReceiptLine } from '@shifa/ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { invoiceDoc, receiptDoc } from '../src/billing/print/print-docs.ts';
import type { BillingText } from '../src/billing/text.ts';
import { accountApi, moreAction, openInvoice, paidInvoice } from './a06-account-support.ts';
import { invoicePrint, receiptPrint } from './a06-print-support.ts';
import { buttonNamed, closePage, ID, must, one, requestsTo } from './a06-support.ts';
import { click, flush } from './render.tsx';
import { json } from './support.ts';

const i18n = createI18n();
const text: BillingText = (key, values) => i18n.t(key, { ns: 'billing', ...values });
const restore: (() => void)[] = [];

/** `print` on the print page's iframe window too. */
function stubPrint() {
  const print = vi.fn();
  const proto = HTMLIFrameElement.prototype;
  const before = must(Object.getOwnPropertyDescriptor(proto, 'contentWindow'));
  Object.defineProperty(proto, 'contentWindow', {
    configurable: true,
    get(this: HTMLIFrameElement) {
      const win = before.get?.call(this) as Window | null;
      if (win) Object.defineProperty(win, 'print', { value: print, configurable: true });
      return win;
    },
  });
  restore.push(() => {
    Object.defineProperty(proto, 'contentWindow', before);
  });
  return print;
}

afterEach(async () => {
  for (const undo of restore.splice(0)) undo();
  await closePage();
  for (const frame of document.querySelectorAll('iframe')) frame.remove();
});

const rows = (lines: readonly ReceiptLine[]) =>
  lines.flatMap((l) =>
    l.kind === 'row' ? [`${l.label}: ${l.value}`] : l.kind === 'detail' ? [l.text] : [],
  );

const RECEIPT_PRINT = `/billing/receipts/${ID(92)}/print`;

describe('the refund’s receipt (criterion 47)', () => {
  it('prints once the refund is saved, at the branch’s width, and again on «طباعة نسخة»', async () => {
    const print = stubPrint();
    const api = accountApi('accountant', paidInvoice());
    api.answers[`/api${RECEIPT_PRINT}`] = () =>
      json(200, receiptPrint({ title: 'refund', reasonCode: 'not_provided' }));
    await openInvoice(api);
    await moreAction('استرداد');
    await flush(500);
    await click(buttonNamed(one('[data-testid="refund-dialog"]'), 'استرداد'));
    await flush(2000);
    expect(requestsTo(api, RECEIPT_PRINT)).toEqual([`/api${RECEIPT_PRINT}?width=80`]);
    const saved = one('[data-testid="refund-saved"]');
    expect(saved.querySelector('[data-kind="print-failed"]')).toBeNull();
    expect(print).toHaveBeenCalledOnce();
    await click(buttonNamed(saved, 'طباعة نسخة'));
    await flush(2000);
    expect(requestsTo(api, RECEIPT_PRINT)).toHaveLength(2);
  });

  it('says so when the refund’s print data did not come', async () => {
    stubPrint();
    const api = accountApi('accountant', paidInvoice());
    api.answers[`/api${RECEIPT_PRINT}`] = () => json(503, {});
    await openInvoice(api);
    await moreAction('استرداد');
    await flush(500);
    await click(buttonNamed(one('[data-testid="refund-dialog"]'), 'استرداد'));
    await flush(2000);
    const saved = one('[data-testid="refund-saved"]');
    expect(saved.querySelector('[data-kind="print-failed"]')).not.toBeNull();
    expect(buttonNamed(saved, 'طباعة الإيصال')).toBeDefined();
  });
});

describe('the SYP display on the prints (criteria 31, 32)', () => {
  const owed = {
    amount: { currency: 'USD' as const, minor: '500' },
    equivalents: {
      items: [
        { currency: 'SYP' as const, minor: '72625' },
        { currency: 'TRY' as const, minor: '20900' },
      ],
      ratesAt: null,
    },
  };

  it('a receipt puts the pound first in what remains, the other currencies after', () => {
    const on = rows(receiptDoc(text, receiptPrint({ remaining: owed, sypDisplay: true })).lines);
    expect(on).toContain('المتبقي على الفاتورة: 726.25 ل.س · 5.00 دولار');
    expect(on).toContain('يعادل الآن 209.00 ل.ت');
    const off = rows(receiptDoc(text, receiptPrint({ remaining: owed, sypDisplay: false })).lines);
    expect(off).toContain('المتبقي على الفاتورة: 5.00 دولار');
    expect(off).toContain('يعادل الآن 726.25 ل.س · 209.00 ل.ت');
  });

  it('the A5 invoice puts the pound first in the balance', () => {
    const p = invoicePrint();
    const usd = invoicePrint({
      totals: {
        ...p.totals,
        balance: owed.amount,
        total: owed.amount,
        paid: { currency: 'USD', minor: '0' },
      },
      equivalents: owed.equivalents,
      sypDisplay: true,
    });
    const lines = rows(invoiceDoc(text, usd).lines);
    expect(lines).toContain('الباقي: 726.25 ل.س · 5.00 دولار');
  });
});
