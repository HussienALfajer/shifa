// Slice A-09-06: the invitation on a ticket and a receipt, as the owner approved `A09Papers` on
// 2026-12-24 (spec A-09 criterion 42): printed only for who never wrote to the clinic, as the server
// says, and offline as the device's own day says; never on a paper whose patient already did.
import 'fake-indexeddb/auto';
import { createI18n } from '@shifa/i18n/runtime';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { receiptDoc } from '../src/billing/print/print-docs.ts';
import type { BillingText } from '../src/billing/text.ts';
import { deleteStore } from '../src/offline/store.ts';
import { nationalPhone } from '../src/patients/format.ts';
import { printTicket, ticketView } from '../src/tickets/ticket-print.tsx';
import { ticket } from './a05t-support.tsx';
import { receiptPrint } from './a06-print-support.ts';
import { BILLING, buttonNamed, closePage, must, openPage } from './a06-support.ts';
import {
  atFixtureTime,
  KEY as CASH_KEY,
  cashBench,
  offlineSnapshot,
  until,
} from './a06o-support.ts';
import { CLINIC_PHONE, POSTER } from './a09-support.ts';
import { click, flush, type } from './render.tsx';
import { json } from './support.ts';

const TZ = 'Asia/Damascus';
const INVITE = { link: POSTER.link, phone: CLINIC_PHONE, keyword: 'اشتراك' };
const i18n = createI18n();
const text: BillingText = (key, values) => i18n.t(key, { ns: 'billing', ...values });

/** What each print page held when it was sent to the printer. */
function printed(): string[] {
  const pages: string[] = [];
  const proto = HTMLIFrameElement.prototype;
  const before = must(Object.getOwnPropertyDescriptor(proto, 'contentWindow'));
  Object.defineProperty(proto, 'contentWindow', {
    configurable: true,
    get(this: HTMLIFrameElement) {
      const win = before.get?.call(this) as Window | null;
      if (win) {
        Object.defineProperty(win, 'print', {
          configurable: true,
          value: () => pages.push(win.document.body.innerHTML),
        });
      }
      return win;
    },
  });
  undo.push(() => {
    Object.defineProperty(proto, 'contentWindow', before);
  });
  return pages;
}
const undo: (() => void)[] = [];

afterEach(async () => {
  for (const back of undo.splice(0)) back();
  await closePage();
  for (const frame of document.querySelectorAll('iframe')) frame.remove();
});

describe('the ticket', () => {
  it('carries the invitation the server gave, with the phone as it is read', async () => {
    expect(ticketView(ticket({ optIn: INVITE }), TZ).optIn).toEqual({
      ...INVITE,
      phone: nationalPhone(CLINIC_PHONE),
    });
    expect(ticketView(ticket(), TZ).optIn).toBeUndefined();
    const pages: string[] = [];
    const print = (win: Window) => {
      pages.push(win.document.body.innerHTML);
    };
    await printTicket(ticket({ optIn: INVITE }), TZ, { print });
    await printTicket(ticket(), TZ, { print });
    expect(pages[0]).toContain('paper-invite');
    expect(pages[0]).toContain('تذكيرات مواعيدك على واتساب');
    expect(pages[1]).not.toContain('paper-invite');
  });
});

describe('the receipt', () => {
  it('carries it only when the server gave one', () => {
    expect(receiptDoc(text, receiptPrint({ optIn: INVITE })).optIn).toEqual({
      ...INVITE,
      phone: nationalPhone(CLINIC_PHONE),
    });
    expect(receiptDoc(text, receiptPrint()).optIn).toBeUndefined();
  });
});

describe('a receipt made on the device', () => {
  beforeEach(atFixtureTime);
  afterEach(async () => {
    await deleteStore(CASH_KEY);
    vi.useRealTimers();
  });

  it.each([
    ['who never wrote', INVITE, true],
    ['who did', null, false],
  ])('for %s', async (_, optIn, there) => {
    const pages = printed();
    const bench = cashBench();
    const day = offlineSnapshot();
    bench.api.answers['/api/offline/snapshot'] = () =>
      json(200, { ...day, patients: day.patients.map((p) => ({ ...p, optIn })) });
    await openPage(bench.api, BILLING);
    await until(() => bench.api.calls.includes('GET /api/offline/snapshot'), 'the pull');
    await flush(150);
    const row = must(
      [...document.querySelectorAll('tbody tr')].find((tr) =>
        tr.textContent.includes('2026-000181'),
      ),
    );
    await click(must(row.querySelector('button')));
    const pay = () => must(document.querySelector<HTMLElement>('[data-testid="pay-dialog"]'));
    await until(() => document.querySelector('[data-testid="pay-dialog"]') !== null, 'the dialog');
    await flush(50);
    const cash = '[data-slot="tender"][data-currency="SYP"]:not([data-non-cash]) input';
    await type(must(pay().querySelector<HTMLInputElement>(cash)), '2300');
    await flush(500);
    bench.net.cut = true;
    await click(buttonNamed(pay(), 'قبض وطباعة الإيصال'));
    await until(() => pay().textContent.includes('لم يُحفظ الدفع:'), 'the failure');
    await click(buttonNamed(pay(), 'حفظ دون اتصال'));
    await until(() => pages.length > 0, 'the print');
    expect(pages[0]?.includes('paper-invite')).toBe(there);
  });
});
