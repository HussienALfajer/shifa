// Slice A-06-13 checkpoint 2 (spec A-06 criteria 28, 48; gaps 37–39; drawing `A06Sync` `pending`,
// `results`, `clean`; contract rows "Offline: what works, pending" and "After sync"): on
// «العمل دون اتصال» the billing changes waiting are named («فاتورة مؤقتة 12: name»), and once sent
// the server's answers are grouped as drawn: «أرقام صارت نهائية» with «إعادة طباعة» (the server's
// print of the final receipt) and «إعادة طباعة الإيصالات المتغيّرة (n)»; «دُفعت مرتين» with
// «استرداد الزيادة» (a refund from the patient's credit); «تعارضات» with «فتح صندوقي»; «للعلم».
// Each row stays until «تمّت المراجعة». A-05's own groups do not repeat them.
import 'fake-indexeddb/auto';
import type { Schemas } from '@shifa/api-client-ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteStore, enqueue, openStore, putSnapshot } from '../src/offline/store.ts';
import { refundPreview } from './a06-account-support.ts';
import { invoice } from './a06-invoice-support.ts';
import { receiptPrint } from './a06-print-support.ts';
import {
  at,
  buttonNamed,
  closePage,
  ID,
  must,
  NOW,
  OTHER_CASHIER,
  openPage,
  PATIENT_A,
  routerOf,
} from './a06-support.ts';
import {
  applied,
  atFixtureTime,
  type CashBench,
  type CommandResult,
  cashBench,
  INVOICE_ID,
  KEY,
  offlineSnapshot,
  PATIENT_ID,
  SESSION_ID,
  until,
} from './a06o-support.ts';
import { click, flush } from './render.tsx';
import { json } from './support.ts';

type Command = Schemas['OfflineCommand'];

const FINAL_INVOICE = ID(80);
const RECEIPT_7 = ID(81);
const RECEIPT_8 = ID(82);
const RECEIPT_10 = ID(83);

beforeEach(() => {
  atFixtureTime();
  vi.stubGlobal('print', vi.fn());
});

afterEach(async () => {
  await closePage();
  for (const frame of document.querySelectorAll('iframe')) frame.remove();
  await deleteStore(KEY);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const patient = { id: PATIENT_ID, displayName: PATIENT_A, fileNumber: 1042 };

function command(type: Command['type'], payload: Record<string, unknown>, time: string): Command {
  return {
    commandId: crypto.randomUUID(),
    type,
    payload: payload,
    deviceTime: at(time),
  };
}

/** A billing change made on the device, with the invoice it shows (its patient's name). */
interface Made {
  command: Command;
  number: number;
  answer: (commandId: string) => CommandResult;
}

const issue = command(
  'issue_invoice',
  { patientRef: PATIENT_ID, currency: 'SYP', provisionalNumber: 12, lines: [], ratesSeen: [] },
  '10:48',
);
const pay7 = command(
  'pay',
  { invoiceRefs: [issue.commandId], sessionId: SESSION_ID, provisionalNumber: 7, tenders: [] },
  '10:49',
);
const pay8 = command(
  'pay',
  { invoiceRefs: [INVOICE_ID], sessionId: SESSION_ID, provisionalNumber: 8, tenders: [] },
  '10:50',
);
const refund9 = command(
  'refund',
  { invoiceRef: INVOICE_ID, refundTo: 'cash', provisionalNumber: 9, reasonCode: 'not_provided' },
  '10:55',
);
const pay10 = command(
  'pay',
  { invoiceRefs: [INVOICE_ID], sessionId: SESSION_ID, provisionalNumber: 10, tenders: [] },
  '10:58',
);

const MADE: Made[] = [
  {
    command: issue,
    number: 12,
    answer: (id) =>
      applied(id, {
        remaps: { invoiceNumber: { from: 12, to: '2026-000192' } },
        created: { invoiceId: FINAL_INVOICE },
      }),
  },
  {
    command: pay7,
    number: 7,
    answer: (id) =>
      applied(id, {
        remaps: { receiptNumber: { from: 7, to: '2026-000193' } },
        created: { receiptId: RECEIPT_7, invoiceId: FINAL_INVOICE },
      }),
  },
  {
    command: pay8,
    number: 8,
    answer: (id) =>
      applied(id, {
        remaps: { receiptNumber: { from: 8, to: '2026-000194' } },
        notice: { code: 'overpaid_to_credit', credit: { currency: 'SYP', minor: '75000' } },
        created: { receiptId: RECEIPT_8, invoiceId: INVOICE_ID },
      }),
  },
  {
    command: refund9,
    number: 9,
    answer: (id) => ({
      ...applied(id),
      outcome: 'conflict',
      conflict: {
        code: 'refund_exceeds_paid',
        detail: { byName: OTHER_CASHIER, at: at('10:52'), deviceLabel: null },
      },
    }),
  },
  {
    command: pay10,
    number: 10,
    answer: (id) =>
      applied(id, {
        remaps: { receiptNumber: { from: 10, to: '2026-000195' } },
        notice: { code: 'rate_superseded' },
        created: { receiptId: RECEIPT_10, invoiceId: INVOICE_ID },
      }),
  },
];

/** The store as the device left it: today, and the billing changes made offline in order. */
async function madeOffline(): Promise<void> {
  const db = await openStore(KEY);
  await putSnapshot(db, offlineSnapshot());
  for (const m of MADE) {
    const shown =
      m.command.type === 'issue_invoice'
        ? invoice({ id: m.command.commandId, number: null, provisionalNumber: 12, patient })
        : invoice({ patient });
    await enqueue(db, m.command, {
      number: String(m.number),
      billing: { invoices: [shown], receipt: null },
    });
  }
  db.close();
}

async function synced(): Promise<CashBench> {
  await madeOffline();
  const bench = cashBench(['billing.refund']);
  bench.api.answers['/api/offline/commands'] = (body) => {
    const sent = body as { commands: { commandId: string }[] };
    return json(200, {
      serverTime: NOW,
      results: sent.commands.map((c) =>
        must(MADE.find((m) => m.command.commandId === c.commandId)).answer(c.commandId),
      ),
    });
  };
  bench.api.answers['/api/billing/refunds/preview'] = () => json(200, refundPreview());
  for (const id of [RECEIPT_7, RECEIPT_8, RECEIPT_10]) {
    bench.api.answers[`/api/billing/receipts/${id}/print`] = () => json(200, receiptPrint());
  }
  await openPage(bench.api, '/queue/offline');
  await until(() => document.querySelector('[data-testid="after-sync-billing"]') !== null, 'rows');
  await flush(100);
  return bench;
}

const billing = () =>
  must(document.querySelector<HTMLElement>('[data-testid="after-sync-billing"]'));
const rowWith = (words: string) =>
  must(
    [...billing().querySelectorAll<HTMLElement>('[role="listitem"]')].find((li) =>
      li.textContent.includes(words),
    ),
    words,
  );

describe('«بانتظار المزامنة» with billing changes', () => {
  it('names each billing change with its provisional number and patient', async () => {
    await madeOffline();
    const bench = cashBench();
    bench.api.answers['/api/offline/commands'] = () =>
      json(503, { error: { code: 'unavailable', message: 'Error' } });
    await openPage(bench.api, '/queue/offline');
    await until(() => document.querySelector('[data-testid="pending-list"]') !== null, 'list');
    const rows = [...document.querySelectorAll('[data-testid="pending-list"] li')].map(
      (li) => li.textContent,
    );
    expect(rows[0]).toContain(`فاتورة مؤقتة 12: ${PATIENT_A}`);
    expect(rows[1]).toContain(`إيصال مؤقت 7: ${PATIENT_A}`);
    expect(rows[3]).toContain(`استرداد مؤقت 9: ${PATIENT_A}`);
    // What works offline names the billing too.
    expect(document.body.textContent).toContain('إصدار فاتورة برقم مؤقت');
  });
});

describe('«بعد المزامنة» with billing results', () => {
  it('groups the answers as drawn and leaves them out of A-05’s groups', async () => {
    await synced();
    const text = billing().textContent;
    expect(text).toContain('أرقام صارت نهائية · 4');
    expect(text).toContain('الفاتورة المؤقتة 12 صارت 2026-000192');
    expect(text).toContain('الإيصال المؤقت 7 صار 2026-000193');
    expect(text).toContain('دُفعت مرتين · 1');
    expect(text).toContain('تعارضات · 1');
    expect(text).toContain('للعلم · 1');
    expect(text).toContain('الجهاز 10:49 · الخادم');
    const page = must(document.querySelector<HTMLElement>('[data-testid="after-sync"]'));
    // Nothing for the queue: A-05's «تم» empty state is not shown above the billing rows.
    expect(page.textContent).not.toContain('لا شيء للمراجعة');
  });

  it('reprints a final receipt from the server, and every changed receipt at once', async () => {
    const bench = await synced();
    await click(buttonNamed(rowWith('الإيصال المؤقت 7 صار 2026-000193'), 'إعادة طباعة'));
    await until(
      () => bench.api.calls.includes(`GET /api/billing/receipts/${RECEIPT_7}/print`),
      'the reprint',
    );
    await click(buttonNamed(billing(), 'إعادة طباعة الإيصالات المتغيّرة (3)'));
    await until(
      () =>
        bench.api.calls.includes(`GET /api/billing/receipts/${RECEIPT_8}/print`) &&
        bench.api.calls.includes(`GET /api/billing/receipts/${RECEIPT_10}/print`),
      'every changed receipt',
    );
  });

  it('says a payment made on two devices became credit and offers its refund', async () => {
    const bench = await synced();
    const row = rowWith('دُفعت من جهازين');
    expect(row.textContent).toContain('750.00');
    expect(row.textContent).toContain('صارت رصيدًا دائنًا للمريض');
    await click(buttonNamed(row, 'استرداد الزيادة'));
    await until(
      () => (bench.api.bodies['/api/billing/refunds/preview'] ?? []).length > 0,
      'the preview',
    );
    expect(bench.api.bodies['/api/billing/refunds/preview']?.[0]).toMatchObject({
      patientId: PATIENT_ID,
      to: 'cash',
    });
    expect(bench.api.bodies['/api/billing/refunds/preview']?.[0]).not.toHaveProperty('invoiceId');
  });

  it('explains a conflict with who and when, and opens «صندوقي»', async () => {
    await synced();
    const row = rowWith('استُرد قبله على الخادم');
    expect(row.textContent).toContain(`استرداد مؤقت 9 · ${PATIENT_A}`);
    expect(row.textContent).toContain(OTHER_CASHIER);
    await click(buttonNamed(row, 'فتح صندوقي'));
    await until(() => routerOf().state.location.pathname === '/billing/drawer', 'the drawer');
  });

  it('keeps a row until «تمّت المراجعة»', async () => {
    await synced();
    const row = rowWith('سعر جديد أثناء الانقطاع');
    expect(row.textContent).toContain('لا يُعاد حسابها');
    await click(buttonNamed(row, 'تمّت المراجعة'));
    await until(() => !billing().textContent.includes('للعلم'), 'the row reviewed');
    expect(billing().textContent).toContain('دُفعت مرتين · 1');
  });
});
