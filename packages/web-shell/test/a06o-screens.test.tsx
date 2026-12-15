// Slice A-06-13 checkpoint 2 (spec A-06 criterion 27; gap 46; drawings `A06Rates` offline,
// `A06Drawer` `offline`, `A06Invoice` `offline`): offline, the screens around the sale say what
// still works and what needs the connection. «صندوقي» on «الحسابات» reads «دون اتصال» with the
// session held on the device; the drawer page keeps its figures from the last read and disables
// the expense, the safe deposit, the float adjustment and the close with the drawn callout; the
// board's rate strip reads «دون اتصال · سعر الساعة 09:05»; an invoice's «المزيد» keeps the refund
// and shows the void disabled, «الإلغاء يحتاج اتصالًا».
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore } from '../src/offline/store.ts';
import { invoice } from './a06-invoice-support.ts';
import { BILLING, buttonNamed, closePage, must, openPage, routerOf } from './a06-support.ts';
import {
  atFixtureTime,
  type CashBench,
  cashBench,
  KEY,
  offlineBilling,
  offlineSnapshot,
  until,
} from './a06o-support.ts';
import { click, flush } from './render.tsx';
import { json } from './support.ts';

beforeEach(() => {
  atFixtureTime();
});

afterEach(async () => {
  await closePage();
  await deleteStore(KEY);
  vi.useRealTimers();
});

/** A page opened online (the device takes today), then the internet drops. */
async function offlineOn(path: string, bench: CashBench = cashBench()): Promise<CashBench> {
  await openPage(bench.api, path);
  await until(() => bench.api.calls.includes('GET /api/offline/snapshot'), 'the snapshot');
  await flush(150);
  bench.net.cut = true;
  window.dispatchEvent(new Event('offline'));
  await flush(150);
  return bench;
}

const drawerTile = () =>
  must(document.querySelector<HTMLElement>('section[aria-labelledby="billing-drawer"]'));

describe('«صندوقي» offline', () => {
  it('reads «دون اتصال» on «الحسابات» with the session the device holds', async () => {
    await offlineOn(BILLING);
    await until(() => drawerTile().textContent.includes('العمل دون اتصال'), 'the offline tile');
    expect(drawerTile().textContent).toContain('دون اتصال');
  });

  it('keeps the drawer page and disables what needs the connection, as drawn', async () => {
    await offlineOn(BILLING);
    await routerOf().navigate({ to: '/billing/drawer' });
    await flush(150);
    await until(
      () =>
        document.body.textContent.includes(
          'القبض والاسترداد يعملان على هذا الجهاز. المصروف والإيداع والإغلاق وتعديل الرصيد الافتتاحي تحتاج اتصالًا.',
        ),
      'the offline callout',
    );
    expect(buttonNamed(document.body, 'إغلاق الصندوق').disabled).toBe(true);
    expect(buttonNamed(document.body, 'مصروف').disabled).toBe(true);
  });
});

describe('the board’s rate strip offline', () => {
  it('says the rates are the last synced ones', async () => {
    await offlineOn('/queue');
    await until(
      () => document.body.textContent.includes('دون اتصال · سعر الساعة 09:05'),
      'the offline strip',
    );
  });
});

describe('an invoice’s «المزيد» offline', () => {
  it('keeps the refund and shows the void disabled', async () => {
    // A stored invoice partly paid: something to refund.
    const bench = cashBench();
    const partly = invoice({
      state: 'partly_paid',
      totals: {
        ...invoice().totals,
        paid: { currency: 'SYP', minor: '100000' },
        balance: { currency: 'SYP', minor: '122625' },
      },
    });
    bench.api.answers['/api/offline/snapshot'] = () =>
      json(200, offlineSnapshot({ billing: offlineBilling({ openInvoices: [partly] }) }));
    await offlineOn(BILLING, bench);
    await until(() => document.querySelector('[data-device-billing="true"]') !== null, 'offline');
    const row = must(
      [...document.querySelectorAll<HTMLTableRowElement>('tbody tr')].find((tr) =>
        tr.textContent.includes('2026-000184'),
      ),
    );
    await click(must(row.querySelector('button')));
    await until(() => document.querySelector('[data-testid="pay-dialog"]') !== null, 'pay');
    await click(
      buttonNamed(must(document.querySelector<HTMLElement>('[data-testid="pay-dialog"]')), 'إلغاء'),
    );
    await flush(50);
    await click(buttonNamed(document.body, 'المزيد'));
    await flush(50);
    const items = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const voidItem = must(items.find((i) => i.textContent.includes('الإلغاء يحتاج اتصالًا')));
    expect(voidItem.getAttribute('aria-disabled') ?? voidItem.dataset['disabled']).toBeTruthy();
    expect(items.some((i) => i.textContent.includes('استرداد'))).toBe(true);
  });
});
