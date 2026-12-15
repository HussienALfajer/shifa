// Slice A-06-13, review findings B1 and B2 (spec A-06 criteria 20, 28; gap 20): a payment whose
// online answer was lost stays the same command when the device then goes offline, whichever
// button the cashier presses; and a cash refund on the device offline never gives back more than
// the invoice holds as paid. Security review 4: sign-out counts the billing rows not yet reviewed,
// a double payment among those that hold it.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { unreviewedOf } from '../src/offline/lifetime.ts';
import {
  deleteStore,
  enqueue,
  openStore,
  pendingCommands,
  putSnapshot,
  settle,
} from '../src/offline/store.ts';
import { moreAction } from './a06-account-support.ts';
import { invoice, paid } from './a06-invoice-support.ts';
import { BILLING, buttonNamed, closePage, ID, must, openPage } from './a06-support.ts';
import {
  applied,
  atFixtureTime,
  type CashBench,
  cashBench,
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

function primary(root: HTMLElement): HTMLButtonElement {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('button')];
  return must(buttons.at(-1));
}

describe('a lost payment, then the device goes offline (review B1)', () => {
  it('the main button keeps the same command, never a second payment', async () => {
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
    window.dispatchEvent(new Event('offline'));
    await until(() => document.querySelector('[data-device-billing="true"]') !== null, 'offline');
    await flush(100);
    expect(buttonNamed(payDialog(), 'حفظ دون اتصال')).toBeTruthy();
    await click(primary(payDialog()));
    await until(() => document.querySelector('[data-testid="pay-saved"]') !== null, 'saved');
    const list = await queued();
    expect(list).toHaveLength(1);
    expect(list[0]?.commandId).toBe(lost?.commandId);
  });
});

describe('a cash refund on the device offline (review B2)', () => {
  it('refuses more than the invoice holds as paid and queues nothing', async () => {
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
    const bench = cashBench(['billing.refund']);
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
    const line = must(
      refund.querySelector<HTMLElement>('[data-slot="refund-line"][data-currency="SYP"]'),
    );
    await type(must(line.querySelector<HTMLInputElement>('input')), '10000');
    await flush(100);
    await click(buttonNamed(refund, 'استرداد'));
    await until(() => refund.textContent.includes('المبلغ أكبر مما دُفع'), 'the refusal');
    expect(await queued()).toEqual([]);
  });
});

describe('sign-out and the billing rows (security review 4)', () => {
  it('counts a double payment not yet reviewed as one that holds the sign-out', async () => {
    const db = await openStore(KEY);
    const commandId = crypto.randomUUID();
    await enqueue(
      db,
      {
        commandId,
        type: 'pay',
        deviceTime: new Date().toISOString(),
        payload: {
          invoiceRefs: [ID(70)],
          sessionId: SESSION_ID,
          provisionalNumber: 8,
          tenders: [],
        },
      },
      { number: '8' },
    );
    const sent = await pendingCommands(db);
    await settle(db, sent, [
      applied(commandId, {
        remaps: { receiptNumber: { from: 8, to: '2026-000194' } },
        notice: { code: 'overpaid_to_credit', credit: { currency: 'SYP', minor: '75000' } },
        created: { receiptId: ID(82), invoiceId: ID(70) },
      }),
    ]);
    db.close();
    const found = await unreviewedOf(KEY.userId, KEY.tenantId, KEY.branchId);
    expect(found.blocking).toBeGreaterThan(0);
    expect(found.rows).toBeGreaterThan(0);
  });
});
