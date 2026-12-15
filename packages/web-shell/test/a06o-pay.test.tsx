// Slice A-06-13 checkpoint 1 (spec A-06 criteria 27, 28; gap 20; drawing `A06Pay` `failed`;
// screen contract «حفظ على هذا الجهاز»): a payment made online whose answer never came is not
// lost: the dialog says nothing was recorded for sure, offers «حفظ دون اتصال» beside «إعادة
// المحاولة», and the payment saved on the device is the same command (the server answers
// `replayed` if the first one landed, A-06-08). A refund on the device offline gives back cash
// from the held session, behind the outbox, at the stored give rates.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore, openStore, pendingCommands, putSnapshot } from '../src/offline/store.ts';
import { moreAction } from './a06-account-support.ts';
import { invoice, paid } from './a06-invoice-support.ts';
import { BILLING, buttonNamed, closePage, ID, must, openPage } from './a06-support.ts';
import {
  atFixtureTime,
  type CashBench,
  cashBench,
  INVOICE_ID,
  KEY,
  offlineBilling,
  offlineSnapshot,
  SESSION_ID,
  until,
} from './a06o-support.ts';
import { click, flush, type } from './render.tsx';

beforeEach(() => {
  atFixtureTime();
});

afterEach(async () => {
  await closePage();
  for (const frame of document.querySelectorAll('iframe')) frame.remove();
  await deleteStore(KEY);
  vi.useRealTimers();
});

async function queued() {
  const db = await openStore(KEY);
  const list = await pendingCommands(db);
  db.close();
  return list.map((e) => e.command);
}

const payDialog = () => must(document.querySelector<HTMLElement>('[data-testid="pay-dialog"]'));

async function opened(bench: CashBench) {
  await openPage(bench.api, BILLING);
  // A store kept from before pulls the changes since its cursor, an empty one the snapshot.
  await until(
    () =>
      bench.api.calls.includes('GET /api/offline/snapshot') ||
      bench.api.calls.includes('GET /api/offline/changes'),
    'the pull',
  );
  await flush(150);
}

async function payRow(number: string) {
  const row = must(
    [...document.querySelectorAll<HTMLTableRowElement>('tbody tr')].find((tr) =>
      tr.textContent.includes(number),
    ),
  );
  await click(must(row.querySelector('button')));
  await until(() => document.querySelector('[data-testid="pay-dialog"]') !== null, 'the dialog');
  await flush(50);
}

describe('a payment whose answer was lost (gap 20)', () => {
  it('offers «حفظ دون اتصال», which queues the same command', async () => {
    const bench = cashBench();
    await opened(bench);
    await payRow('2026-000181');
    const row = must(
      payDialog().querySelector<HTMLElement>(
        '[data-slot="tender"][data-currency="SYP"]:not([data-non-cash])',
      ),
    );
    await type(must(row.querySelector<HTMLInputElement>('input')), '2300');
    await flush(500);
    bench.net.cut = true;
    await click(buttonNamed(payDialog(), 'قبض وطباعة الإيصال'));
    await until(() => payDialog().textContent.includes('لم يُحفظ الدفع:'), 'the failure');
    expect(payDialog().textContent).toContain('لا تُعطِ الباقي بعد');
    const [lost] = (bench.lost['/api/billing/payments'] ?? []) as { commandId: string }[];
    await click(buttonNamed(payDialog(), 'حفظ دون اتصال'));
    await until(() => document.querySelector('[data-testid="pay-saved"]') !== null, 'saved');
    const [pay] = await queued();
    expect(pay?.type).toBe('pay');
    expect(pay?.commandId).toBe(lost?.commandId);
    expect(pay?.payload).toMatchObject({ sessionId: SESSION_ID, provisionalNumber: 7 });
  });

  it('keeps «إعادة المحاولة», which sends the same payment again online', async () => {
    const bench = cashBench();
    await opened(bench);
    await payRow('2026-000181');
    const row = must(
      payDialog().querySelector<HTMLElement>(
        '[data-slot="tender"][data-currency="SYP"]:not([data-non-cash])',
      ),
    );
    await type(must(row.querySelector<HTMLInputElement>('input')), '2300');
    await flush(500);
    bench.net.cut = true;
    await click(buttonNamed(payDialog(), 'قبض وطباعة الإيصال'));
    await until(() => payDialog().textContent.includes('لم يُحفظ الدفع:'), 'the failure');
    const [lost] = (bench.lost['/api/billing/payments'] ?? []) as { commandId: string }[];
    bench.net.cut = false;
    await click(buttonNamed(payDialog(), 'إعادة المحاولة'));
    await until(() => document.querySelector('[data-testid="pay-saved"]') !== null, 'saved');
    const sent = (bench.api.bodies['/api/billing/payments'] ?? []) as { commandId: string }[];
    expect(sent.at(-1)?.commandId).toBe(lost?.commandId);
    expect(await queued()).toEqual([]);
  });
});

describe('a refund on the device offline', () => {
  it('gives cash back from the held session at the stored rates, queued as `refund`', async () => {
    const partly = invoice({
      state: 'partly_paid',
      totals: {
        ...invoice().totals,
        paid: { currency: 'SYP', minor: '100000' },
        balance: { currency: 'SYP', minor: '122625' },
      },
      payments: [
        {
          receiptId: ID(90),
          number: '2026-000012',
          at: paid().receipt.at,
          amount: { currency: 'SYP', minor: '100000' },
          kind: 'payment',
        },
      ],
    });
    const db = await openStore(KEY);
    await putSnapshot(db, offlineSnapshot({ billing: offlineBilling({ openInvoices: [partly] }) }));
    db.close();
    // A cashier the clinic lets refund (`billing.refund`).
    const bench = cashBench(['billing.refund']);
    bench.api.answers['/api/offline/snapshot'] = () =>
      new Response(
        JSON.stringify(offlineSnapshot({ billing: offlineBilling({ openInvoices: [partly] }) })),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    await opened(bench);
    bench.net.cut = true;
    window.dispatchEvent(new Event('offline'));
    await until(() => document.querySelector('[data-device-billing="true"]') !== null, 'offline');
    await payRow('2026-000184');
    await click(buttonNamed(payDialog(), 'إلغاء'));
    await flush(50);
    await moreAction('استرداد');
    const refund = must(document.querySelector<HTMLElement>('[data-testid="refund-dialog"]'));
    await until(() => !buttonNamed(refund, 'استرداد').disabled, 'the refund lines');
    await click(buttonNamed(refund, 'استرداد'));
    await until(() => document.body.textContent.includes('إيصال مؤقت 7'), 'the saved refund');
    const [sent] = await queued();
    expect(sent?.type).toBe('refund');
    expect(sent?.payload).toMatchObject({
      invoiceRef: INVOICE_ID,
      refundTo: 'cash',
      sessionId: SESSION_ID,
      refundLines: [{ currency: 'SYP', amount: '100000' }],
      provisionalNumber: 7,
      reasonCode: 'not_provided',
    });
  });
});
