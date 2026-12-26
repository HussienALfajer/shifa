// «سعر جديد أثناء الانقطاع» and what works offline (walk of 2026-12-26). The notice is for a rate
// entered during the outage: it is judged once, at the pull after the sync, and a rate entered
// later says nothing. «ما يعمل الآن» names the refund only for whoever may refund. The other rows
// of «بعد المزامنة»: a06o-after-sync.test.tsx.
import 'fake-indexeddb/auto';
import type { Schemas } from '@shifa/api-client-ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore, enqueue, openStore, putSnapshot } from '../src/offline/store.ts';
import { invoice } from './a06-invoice-support.ts';
import {
  at,
  closePage,
  ID,
  must,
  NOW,
  openPage,
  PATIENT_A,
  rate,
  ratesNow,
  tile,
} from './a06-support.ts';
import {
  applied,
  atFixtureTime,
  type CashBench,
  type CommandResult,
  cashBench,
  DATE,
  INVOICE_ID,
  KEY,
  offlineSnapshot,
  PATIENT_ID,
  SESSION_ID,
  until,
} from './a06o-support.ts';
import { flush } from './render.tsx';
import { json } from './support.ts';

/** The rate the device holds for the Syrian pound (`offlineBilling`). */
const HELD_RATE = must(ratesNow().rates[0]?.current);

beforeEach(() => {
  atFixtureTime();
});

afterEach(async () => {
  await closePage();
  await deleteStore(KEY);
  vi.useRealTimers();
});

const PAYMENT: Schemas['OfflineCommand'] = {
  commandId: ID(70),
  type: 'pay',
  payload: {
    invoiceRefs: [INVOICE_ID],
    sessionId: SESSION_ID,
    provisionalNumber: 7,
    tenders: [],
    ratesSeen: [
      { rateId: HELD_RATE.id, receive: must(HELD_RATE.receive), give: must(HELD_RATE.give) },
    ],
  },
  deviceTime: at('10:49'),
};

/** What a pull brings once a rate was entered on another device. */
const newRate = () =>
  json(200, {
    cursor: `${DATE}.b.12`,
    now: NOW,
    changes: [
      {
        entity: 'rate',
        id: ID(29),
        op: 'upsert',
        data: { ...ratesNow({ rates: [tile(rate(9))] }), syncedAt: NOW },
      },
    ],
    more: false,
  });

/** A payment priced offline with the held rate, sent and answered with `extra`. */
async function synced(
  extra: Partial<CommandResult> = {},
  changes?: () => Response,
): Promise<CashBench> {
  const db = await openStore(KEY);
  await putSnapshot(db, offlineSnapshot());
  const patient = { id: PATIENT_ID, displayName: PATIENT_A, fileNumber: 1042 };
  await enqueue(db, PAYMENT, {
    number: '7',
    billing: { invoices: [invoice({ patient })], receipt: null },
  });
  db.close();
  const bench = cashBench(['billing.refund']);
  if (changes) bench.api.answers['/api/offline/changes'] = changes;
  bench.api.answers['/api/offline/commands'] = () =>
    json(200, {
      serverTime: NOW,
      results: [
        applied(PAYMENT.commandId, {
          remaps: { receiptNumber: { from: 7, to: '2026-000193' } },
          created: { receiptId: ID(81), invoiceId: INVOICE_ID },
          ...extra,
        }),
      ],
    });
  await open(bench);
  return bench;
}

async function open(bench: CashBench): Promise<void> {
  await openPage(bench.api, '/queue/offline');
  await until(() => document.querySelector('[data-testid="after-sync-billing"]') !== null, 'rows');
  await flush(100);
}

const billing = () =>
  must(document.querySelector<HTMLElement>('[data-testid="after-sync-billing"]')).textContent;

describe('«سعر جديد أثناء الانقطاع»', () => {
  it('says nothing of a rate entered after the sync', async () => {
    const bench = await synced();
    expect(billing()).not.toContain('سعر جديد أثناء الانقطاع');
    let pulled = 0;
    bench.api.answers['/api/offline/changes'] = () => {
      pulled += 1;
      return newRate();
    };
    window.dispatchEvent(new Event('online'));
    await until(() => pulled > 0, 'the later pull');
    await flush(200);
    expect(billing()).toContain('أرقام صارت نهائية · 1');
    expect(billing()).not.toContain('سعر جديد أثناء الانقطاع');
  });

  it('says a newer rate the sync itself found behind another notice (A-06-08 N1)', async () => {
    const credit = { currency: 'USD' as const, minor: '5050' };
    const bench = await synced({ notice: { code: 'overpaid_to_credit', credit } }, newRate);
    expect(billing()).toContain('سعر جديد أثناء الانقطاع');
    // Still said to whoever opens the page again on this device.
    await closePage();
    await open(bench);
    expect(billing()).toContain('سعر جديد أثناء الانقطاع');
  });
});

it('names the refund among what works offline only for whoever may refund', async () => {
  const works = async (extra: readonly string[]) => {
    await openPage(cashBench(extra).api, '/queue/offline');
    const words = () =>
      [...document.querySelectorAll('section[aria-labelledby="works"] li')].map(
        (li) => li.textContent,
      );
    await until(() => words().includes('إصدار فاتورة برقم مؤقت'), 'the billing works');
    return words();
  };
  expect(await works([])).not.toContain('الاسترداد');
  await closePage();
  expect(await works(['billing.refund'])).toContain('الاسترداد');
});
