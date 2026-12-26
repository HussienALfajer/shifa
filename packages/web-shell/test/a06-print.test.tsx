// Slice A-06-12: the prints as the owner approved `A06SheetReceipt` (spec A-06 criteria 25, 31,
// 47; gaps 34–36; improvements 13, 18). A receipt (58, 80 mm, A5) with every tender and change
// line in its currency and rate, the rounding, what remains, the rates and their time; offline,
// a reprint, a refund; the invoice on A5 with its plan; the Z report per currency, never netted.
// Each prints on A-05's print path: its own page sized to the paper, in Vazirmatn, then removed.
// On screen: the receipt prints once a payment is saved, the invoice from «المزيد», the Z report
// from «صندوقي» and «الصناديق».
import { createI18n } from '@shifa/i18n/runtime';
import type { ReceiptLine } from '@shifa/ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { invoiceDoc, receiptDoc } from '../src/billing/print/print-docs.ts';
import { printDoc } from '../src/billing/print/use-print.tsx';
import { zDoc } from '../src/billing/print/z-doc.ts';
import type { BillingText } from '../src/billing/text.ts';
import { accountApi, moreAction, openInvoice, paidInvoice } from './a06-account-support.ts';
import { closed, DRAWER, day, mine, SESSIONS } from './a06-drawer-support.ts';
import { dialog, INVOICE_ID, invoiceApi, openFromDueList } from './a06-invoice-support.ts';
import { invoicePrint, receiptPrint, zReport } from './a06-print-support.ts';
import {
  ACCOUNTANT,
  billingApi,
  buttonNamed,
  CASHIER,
  closePage,
  context,
  must,
  one,
  requestsTo,
  SHAHBA,
} from './a06-support.ts';
import { click, flush, type } from './render.tsx';
import { json } from './support.ts';

const i18n = createI18n();
const text: BillingText = (key, values) => i18n.t(key, { ns: 'billing', ...values });

/**
 * `print` on every window, the print page's iframe included (stubbing the page's own window does
 * not reach the iframe's).
 */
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
  vi.stubGlobal('print', print);
  return print;
}
const restore: (() => void)[] = [];

afterEach(async () => {
  for (const undo of restore.splice(0)) undo();
  vi.unstubAllGlobals();
  await closePage();
  for (const frame of document.querySelectorAll('iframe')) frame.remove();
});

/** A line as the paper reads it: «label value», a detail, a section, a note. */
function read(lines: readonly ReceiptLine[]): string[] {
  return lines.map((l) => {
    switch (l.kind) {
      case 'row':
        return `${l.label}: ${l.value}`;
      case 'rule':
        return '—';
      case 'table':
        return [l.head.join(' | '), ...l.rows.map((r) => r.cells.join(' | '))].join('\n');
      case 'detail':
      case 'note':
      case 'section':
        return l.text;
    }
  });
}

describe('the receipt (criterion 31)', () => {
  it('prints every tender and change line in its currency and rate, the rounding and the rates', () => {
    const doc = receiptDoc(text, receiptPrint());
    expect(doc.width).toBe(80);
    expect(doc.title).toBe('إيصال');
    expect(doc.number).toBe('2026-000185');
    expect(doc.copyAt).toBeUndefined();
    const lines = read(doc.lines);
    expect(lines).toContain('الفاتورة: 2026-000184');
    expect(lines).toContain('التاريخ: 2 كانون الأول 2026 · 10:52');
    expect(lines).toContain(`الكاشير: ${CASHIER}`);
    expect(lines.some((l) => l.startsWith('المريض:') && l.endsWith('· ملف 10233'))).toBe(true);
    expect(lines).toContain('معاينة: 1,500.00 ل.س');
    expect(lines).toContain('صورة شعاعية ذروية: 5.00 دولار');
    expect(lines).toContain('726.25 ل.س بسعر القبض 145.25');
    expect(lines).toContain('المجموع: 2,226.25 ل.س');
    expect(lines).toContain('المقبوض');
    expect(lines).toContain('دولار أمريكي: 10.00 دولار');
    expect(lines).toContain('بسعر 145.25، يعادل 1,452.50 ل.س');
    expect(lines).toContain('ليرة سورية جديدة: 800.00 ل.س');
    expect(lines).toContain('الباقي المُعطى · ليرة سورية: 30.00 ل.س');
    expect(lines).toContain('فرق تقريب: 3.75 ل.س');
    expect(lines).toContain('المتبقي على الفاتورة: لا شيء');
    expect(lines).toContain(
      'أسعار الساعة 09:05: دولار، نقبض 145.25 ونعطي 144.50؛ ليرة تركية، نقبض 3.47 ونعطي 3.45.',
    );
    expect(lines.at(-1)).toBe('شكرًا لزيارتكم.');
  });

  it('a part payment prints what remains with today’s equivalents and the next installment', () => {
    const lines = read(
      receiptDoc(
        text,
        receiptPrint({
          width: '58',
          change: [],
          rounding: null,
          remaining: {
            amount: { currency: 'SYP', minor: '72625' },
            equivalents: {
              items: [
                { currency: 'USD', minor: '500' },
                { currency: 'TRY', minor: '20900' },
              ],
              ratesAt: null,
            },
          },
          nextInstallment: {
            invoiceId: INVOICE_ID,
            dueDate: '2027-01-02',
            amount: { currency: 'SYP', minor: '72625' },
            state: 'upcoming',
            overdueDays: 0,
          },
        }),
      ).lines,
    );
    expect(lines).toContain('المتبقي على الفاتورة: 726.25 ل.س');
    expect(lines).toContain('يعادل الآن 5.00 دولار · 209.00 ل.ت');
    expect(lines).toContain('القسط القادم: 726.25 ل.س في 2 كانون الثاني 2027');
    expect(lines.some((l) => l.startsWith('فرق تقريب'))).toBe(false);
  });

  it('offline with a provisional number, and a reprint marked «نسخة» with its time', () => {
    const offline = receiptDoc(
      text,
      receiptPrint({
        number: null,
        provisionalNumber: 7,
        offline: { ratesAt: '2026-12-02T06:05:00.000Z' },
      }),
    );
    expect(offline.title).toBe('إيصال مؤقت');
    expect(offline.number).toBe('7');
    expect(offline.offlineRatesAt).toBe('09:05');
    const copy = receiptDoc(
      text,
      receiptPrint({ copy: { printedAt: '2026-12-02T08:20:00.000Z' } }),
    );
    expect(copy.copyAt).toBe('11:20');
  });

  it('a refund prints who gave back, the reason and every currency given back', () => {
    const doc = receiptDoc(
      text,
      receiptPrint({
        title: 'refund',
        number: '2026-000188',
        cashierName: ACCOUNTANT,
        reasonCode: 'not_provided',
        tenders: [],
        rounding: null,
        total: { currency: 'SYP', minor: '-222625' },
      }),
    );
    expect(doc.title).toBe('إيصال استرداد');
    const lines = read(doc.lines);
    expect(lines).toContain(`من أعاد: ${ACCOUNTANT}`);
    expect(lines).toContain('السبب: خدمة لم تُقدَّم');
    expect(lines).toContain('المُعاد');
    expect(lines).toContain('ليرة سورية جديدة: 30.00 ل.س');
    expect(lines).toContain('يعادل: 2,226.25 ل.س');
    expect(lines.some((l) => l.startsWith('معاينة'))).toBe(false);
  });
});

describe('the invoice on A5 (improvement 13)', () => {
  it('prints the services, the totals, what the debt is worth today and the plan', () => {
    const doc = invoiceDoc(text, invoicePrint());
    expect(doc.width).toBe('a5');
    expect(doc.title).toBe('فاتورة');
    expect(doc.number).toBe('2026-000171');
    const lines = read(doc.lines);
    expect(lines).toContain(
      'الخدمة | السعر | المبلغ\nزرعة سنية | 400.00 دولار | 400.00 دولار\nتنظيف (عدد 2) | 10.00 دولار | 20.00 دولار',
    );
    expect(lines).toContain('المجموع: 420.00 دولار');
    expect(lines).toContain('مدفوع: 200.00 دولار');
    expect(lines).toContain('الباقي: 220.00 دولار');
    expect(lines).toContain('يعادل الآن 31,955.00 ل.س · 9,196.00 ل.ت. يبقى الدين بـدولار.');
    expect(lines).toContain('خطة التقسيط');
    expect(lines).toContain('دفعة أولى: 200.00 دولار · مقبوض');
    expect(lines).toContain('القسط 1 · 2 كانون الثاني 2027: 220.00 دولار · قادم');
  });
});

describe('the Z report (criterion 25)', () => {
  it('prints a column per currency, never netted, who approved and the day’s rounding', () => {
    const doc = zDoc(text, zReport());
    expect(doc.width).toBe(80);
    expect(doc.title).toBe(`تقرير Z · صندوق ${CASHIER}`);
    const lines = read(doc.lines);
    expect(lines).toContain('المدة: 2 كانون الأول 2026 · 08:32 حتى 17:52');
    expect(lines).toContain(`الموافقة: ${ACCOUNTANT} · فرق ليرة تركية`);
    const table = must(lines.find((l) => l.startsWith(' | ل.س')));
    expect(table.split('\n')).toEqual([
      ' | ل.س | دولار | ل.ت',
      'الافتتاحي | 5,000.00 | 50.00 | 500.00',
      'المبيعات | 14,220.00 | 230.00 | 1,700.00',
      'الاسترداد | 730.00 | 10.00 | 0.00',
      'مصروف | 1,500.00 | 0.00 | 0.00',
      'إلى الخزنة | 10,000.00 | 200.00 | 0.00',
      'المتوقع | 6,990.00 | 70.00 | 2,200.00',
      'المعدود | 6,980.00 | 70.00 | 2,180.00',
      'الفرق | ناقص 10.00 | 0.00 | ناقص 20.00',
    ]);
    expect(lines).toContain('فروق التقريب: 12.40 ل.س على العيادة');
    expect(lines).toContain('تحويل / محفظة (خارج النقد): 2,226.25 ل.س');
    expect(lines).toContain('عدد الإيصالات: 23');
  });

  it('adds up when change went out in another currency, and with an expected below zero', () => {
    const z = zReport();
    const [syp, usd] = z.perCurrency;
    const zero = { currency: 'SYP' as const, minor: '0' };
    const none = {
      ...must(syp),
      float: zero,
      sales: zero,
      refunds: zero,
      expenses: zero,
      safeDeposits: zero,
      difference: zero,
    };
    const minor = (value: string) => ({ currency: 'SYP' as const, minor: value });
    const rowsOf = (first: typeof none) => {
      const lines = read(zDoc(text, { ...z, perCurrency: [first, must(usd)] }).lines);
      return must(lines.find((l) => l.startsWith(' | ل.س'))).split('\n');
    };
    // The float 5,000.00 less the change 450.00 is 4,550.00.
    const change = rowsOf({
      ...none,
      float: minor('500000'),
      sales: minor('-45000'),
      expected: minor('455000'),
      counted: minor('455000'),
    });
    // The minus stays on its number's left inside the right-to-left table.
    expect(change).toContain('المبيعات | \u2066-450.00\u2069 | 230.00');
    expect(change).toContain('المتوقع | 4,550.00 | 70.00');
    const below = rowsOf({
      ...none,
      sales: minor('-45000'),
      floatAdjustments: minor('-5000'),
      expected: minor('-50000'),
      counted: zero,
      difference: minor('50000'),
    });
    expect(below).toContain('تعديل الافتتاحي | \u2066-50.00\u2069 | 0.00');
    expect(below).toContain('المتوقع | \u2066-500.00\u2069 | 70.00');
    expect(below).toContain('الفرق | زائد 500.00 | 0.00');
  });

  it('says whose the rounding was: kept by the clinic, given by it, or none', () => {
    const line = (value: string) =>
      read(zDoc(text, zReport({ roundingTotal: { currency: 'SYP', minor: value } })).lines).find(
        (l) => l.startsWith('فروق التقريب'),
      );
    expect(line('1240')).toBe('فروق التقريب: 12.40 ل.س لصالح العيادة');
    expect(line('-1240')).toBe('فروق التقريب: 12.40 ل.س على العيادة');
    expect(line('0')).toBe('فروق التقريب: 0.00 ل.س');
  });

  it('A4, and a count awaiting approval says so', () => {
    const doc = zDoc(
      text,
      zReport({ width: 'a4', state: 'awaiting_approval', closedAt: null, approval: null }),
    );
    expect(doc.width).toBe('a4');
    const lines = read(doc.lines);
    expect(lines).toContain('الحالة: بانتظار الموافقة');
    expect(lines).toContain('المدة: 2 كانون الأول 2026 · 08:32 حتى 17:40');
  });
});

describe('the print path (gap 34)', () => {
  it('prints a roll as long as the receipt, in Vazirmatn, then removes the page', async () => {
    const printed: { css: string; body: string }[] = [];
    await printDoc(receiptDoc(text, receiptPrint({ width: '58' })), {
      print: (win) => {
        printed.push({
          css: [...win.document.querySelectorAll('style')].map((s) => s.textContent).join('\n'),
          body: win.document.body.textContent,
        });
      },
    });
    expect(printed).toHaveLength(1);
    expect(printed[0]?.css).toMatch(/@page \{ size: 58mm \d+mm; margin: 0; \}/);
    expect(printed[0]?.css).toContain("font-family: 'Vazirmatn'");
    expect(printed[0]?.body).toContain('2026-000185');
    expect(document.querySelectorAll('iframe')).toHaveLength(0);
  });

  it('the receipt and the invoice carry the logo and the printed name (A-08 criterion 32)', async () => {
    const branding = { printedName: 'عيادة الطباعة', logo: 'data:image/png;base64,AAAA' };
    const seen: { src: string | null; body: string }[] = [];
    const decode = vi.fn(() => Promise.resolve());
    const proto = HTMLImageElement.prototype;
    const before = Object.getOwnPropertyDescriptor(proto, 'decode');
    Object.defineProperty(proto, 'decode', { configurable: true, value: decode });
    restore.push(() => {
      if (before) Object.defineProperty(proto, 'decode', before);
      else Reflect.deleteProperty(proto, 'decode');
    });
    const print = (win: Window) => {
      // Drawn only once the picture can be: measured and printed without it, the paper is wrong.
      expect(decode).toHaveBeenCalledTimes(seen.length + 1);
      seen.push({
        src: win.document.querySelector('img')?.getAttribute('src') ?? null,
        body: win.document.body.textContent,
      });
    };
    await printDoc(receiptDoc(text, receiptPrint({ branding })), { print });
    await printDoc(invoiceDoc(text, invoicePrint({ branding })), { print });
    expect(seen.map((s) => s.src)).toEqual([branding.logo, branding.logo]);
    for (const s of seen) expect(s.body).toContain(branding.printedName);
    expect(receiptDoc(text, receiptPrint()).logo).toBeUndefined();
  });

  it('prints A5 and A4 by name', async () => {
    let css = '';
    const keep = (win: Window) => {
      css = [...win.document.querySelectorAll('style')].map((s) => s.textContent).join('\n');
    };
    await printDoc(invoiceDoc(text, invoicePrint()), { print: keep });
    expect(css).toContain('@page { size: A5; margin: 0; }');
    await printDoc(zDoc(text, zReport({ width: 'a4' })), { print: keep });
    expect(css).toContain('@page { size: A4; margin: 0; }');
  });
});

describe('on screen', () => {
  it('prints the receipt once the payment is saved, at the branch’s width (criterion 47)', async () => {
    const print = stubPrint();
    const api = invoiceApi();
    api.answers['/api/billing/context'] = (_b, url) =>
      json(
        200,
        context(url.searchParams.get('branchId') ?? SHAHBA, {
          receiptWidth: '58',
          session: { id: closed().id, state: 'open' },
        }),
      );
    api.answers[`/api/billing/receipts/6c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e90/print`] = () =>
      json(200, receiptPrint({ width: '58' }));
    await openFromDueList(api, '2026-000181');
    const pay = must(dialog());
    const usd = must(
      pay.querySelector<HTMLInputElement>(
        '[data-slot="tender"][data-currency="USD"]:not([data-non-cash]) input',
      ),
    );
    await type(usd, '10');
    const syp = must(
      pay.querySelector<HTMLInputElement>(
        '[data-slot="tender"][data-currency="SYP"]:not([data-non-cash]) input',
      ),
    );
    await type(syp, '800');
    await flush(50);
    await click(buttonNamed(pay, 'قبض وطباعة الإيصال'));
    await flush(2000);
    const asked = requestsTo(api, '/billing/receipts/6c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e90/print');
    expect(asked).toEqual([
      '/api/billing/receipts/6c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e90/print?width=58',
    ]);
    const saved = one('[data-testid="pay-saved"]');
    expect(buttonNamed(saved, 'طباعة نسخة')).toBeDefined();
    expect(saved.querySelector('[data-kind="print-failed"]')).toBeNull();
    expect(print).toHaveBeenCalledOnce();
  });

  it('says so when the receipt’s print data did not come', async () => {
    const api = invoiceApi();
    await openFromDueList(api, '2026-000181');
    const pay = must(dialog());
    const usd = must(
      pay.querySelector<HTMLInputElement>(
        '[data-slot="tender"][data-currency="USD"]:not([data-non-cash]) input',
      ),
    );
    await type(usd, '10');
    const syp = must(
      pay.querySelector<HTMLInputElement>(
        '[data-slot="tender"][data-currency="SYP"]:not([data-non-cash]) input',
      ),
    );
    await type(syp, '800');
    await flush(50);
    await click(buttonNamed(pay, 'قبض وطباعة الإيصال'));
    await flush(200);
    const saved = one('[data-testid="pay-saved"]');
    expect(saved.querySelector('[data-kind="print-failed"]')?.textContent).toContain(
      'تعذّرت الطباعة',
    );
    expect(buttonNamed(saved, 'طباعة الإيصال')).toBeDefined();
  });

  it('prints the invoice on A5 from «المزيد», with its plan', async () => {
    stubPrint();
    const inv = paidInvoice();
    const api = accountApi('receptionist', inv);
    api.answers[`/api/billing/invoices/${inv.id}/print`] = () => json(200, invoicePrint());
    await openInvoice(api);
    await moreAction('طباعة الفاتورة A5');
    await flush(2000);
    expect(requestsTo(api, `/billing/invoices/${inv.id}/print`)).toHaveLength(1);
  });

  it('prints the Z report from «صندوقي» at 80 mm and A4', async () => {
    stubPrint();
    const api = billingApi('receptionist');
    const session = closed();
    api.answers['/api/billing/sessions/mine'] = () => json(200, mine({ session }));
    api.answers[`/api/billing/sessions/${session.id}/z-report`] = (_b, url) =>
      json(200, zReport({ width: url.searchParams.get('width') === 'a4' ? 'a4' : '80' }));
    const { openPage } = await import('./a06-support.ts');
    const root = await openPage(api, DRAWER);
    await click(buttonNamed(root, 'طباعة تقرير Z'));
    await flush(2000);
    await click(buttonNamed(root, 'تقرير Z بحجم A4'));
    await flush(2000);
    expect(requestsTo(api, `/billing/sessions/${session.id}/z-report`)).toEqual([
      `/api/billing/sessions/${session.id}/z-report?width=80`,
      `/api/billing/sessions/${session.id}/z-report?width=a4`,
    ]);
    expect(root.querySelector('[data-kind="print-failed"]')).toBeNull();
  });

  it('prints a closed session’s Z report from «الصناديق»', async () => {
    stubPrint();
    const api = billingApi('accountant');
    const d = day();
    const done = must(d.sessions.at(-1));
    api.answers['/api/billing/sessions'] = () => json(200, d);
    api.answers[`/api/billing/sessions/${done.id}/z-report`] = () => json(200, zReport());
    const { openPage } = await import('./a06-support.ts');
    const root = await openPage(api, SESSIONS);
    const row = must(
      [...root.querySelectorAll<HTMLElement>('[data-slot="record-row"]')].find((r) =>
        r.textContent.includes(ACCOUNTANT),
      ),
    );
    await click(buttonNamed(row, 'تقرير Z'));
    await flush(2000);
    expect(requestsTo(api, `/billing/sessions/${done.id}/z-report`)).toEqual([
      `/api/billing/sessions/${done.id}/z-report?width=80`,
    ]);
  });
});
