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
import { refunded, refundPreview } from './a06-account-support.ts';
import { invoice } from './a06-invoice-support.ts';
import { receiptPrint } from './a06-print-support.ts';
import {
  at,
  buttonNamed,
  closePage,
  hasButton,
  ID,
  must,
  NOW,
  OTHER_CASHIER,
  openPage,
  PATIENT_A,
  rate,
  ratesNow,
  routerOf,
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
import { click, flush } from './render.tsx';
import { json } from './support.ts';

type Command = Schemas['OfflineCommand'];

const FINAL_INVOICE = ID(80);
const RECEIPT_7 = ID(81);
const RECEIPT_8 = ID(82);
const RECEIPT_10 = ID(83);
/** The rate the device holds for the Syrian pound (`offlineBilling`). */
const HELD_RATE = must(ratesNow().rates[0]?.current).id;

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
const pay11 = command(
  'pay',
  { invoiceRefs: [INVOICE_ID], sessionId: SESSION_ID, provisionalNumber: 11, tenders: [] },
  '10:59',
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
        notice: { code: 'overpaid_to_credit', credit: { currency: 'USD', minor: '5050' } },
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
  {
    command: pay11,
    number: 11,
    answer: (id) =>
      applied(id, { notice: { code: 'credit_gone', owed: { currency: 'USD', minor: '5000' } } }),
  },
];

/** The store as the device left it: today, and the billing changes made offline in order. */
async function madeOffline(made: readonly Made[] = MADE): Promise<void> {
  const db = await openStore(KEY);
  await putSnapshot(db, offlineSnapshot());
  for (const m of made) {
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

async function synced(made?: readonly Made[], changes?: () => Response): Promise<CashBench> {
  await madeOffline(made);
  const bench = cashBench(['billing.refund']);
  if (changes) bench.api.answers['/api/offline/changes'] = changes;
  bench.api.answers['/api/offline/commands'] = (body) => {
    const sent = body as { commands: { commandId: string }[] };
    return json(200, {
      serverTime: NOW,
      results: sent.commands.map((c) =>
        must((made ?? MADE).find((m) => m.command.commandId === c.commandId)).answer(c.commandId),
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

  it('names the refund among what works only for whoever may refund (walk 2026-12-26)', async () => {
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
});

describe('«بعد المزامنة» with billing results', () => {
  it('groups the answers as drawn and leaves them out of A-05’s groups', async () => {
    await synced();
    const text = billing().textContent;
    expect(text).toContain('أرقام صارت نهائية · 4');
    expect(text).toContain('الفاتورة المؤقتة 12 صارت 2026-000192');
    expect(text).toContain('الإيصال المؤقت 7 صار 2026-000193');
    expect(text).toContain('دُفعت مرتين · 1');
    expect(text).toContain('تعارضات · 2');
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
    expect(row.textContent).toContain('50.50');
    expect(row.textContent).toContain('صارت رصيدًا دائنًا للمريض');
    // The patient also holds a deposit of 200.00: their credit is 250.50, the excess is 50.50.
    bench.api.answers['/api/billing/refunds/preview'] = () =>
      json(
        200,
        refundPreview({ cap: { base: { currency: 'USD', minor: '25050' }, perCurrency: [] } }),
      );
    await click(buttonNamed(row, 'استرداد الزيادة'));
    const sent = () => bench.api.bodies['/api/billing/refunds/preview'] ?? [];
    await until(() => sent().length > 1, 'the excess previewed');
    expect(sent()[0]).toMatchObject({ patientId: PATIENT_ID, to: 'cash' });
    expect(sent()[0]).not.toHaveProperty('invoiceId');
    // Audit BIL-10: it starts at the excess in whole cash units, not at the whole credit.
    expect(sent().at(-1)).toMatchObject({
      patientId: PATIENT_ID,
      to: 'cash',
      lines: [{ currency: 'USD', amount: '5000' }],
    });
  });

  it('says the patient’s credit was spent elsewhere, with what is still owed (audit BIL-5)', async () => {
    await synced();
    const row = rowWith('الرصيد الدائن صُرف قبله');
    expect(row.textContent).toContain('حُفظ النقد المقبوض');
    expect(row.textContent).toContain('بقي على الفاتورة');
    expect(row.textContent).toContain('50.00');
  });

  it('explains a conflict with who and when, and opens «صندوقي»', async () => {
    await synced();
    const row = rowWith('استُرد قبله على الخادم');
    expect(row.textContent).toContain(`استرداد مؤقت 9 · ${PATIENT_A}`);
    expect(row.textContent).toContain(OTHER_CASHIER);
    await click(buttonNamed(row, 'فتح صندوقي'));
    await until(() => routerOf().state.location.pathname === '/billing/drawer', 'the drawer');
  });

  it('gives the excess back once: the row goes when the refund is saved, its receipt stays', async () => {
    // Only the payment made twice is left to review, so its row is the last on the page.
    const bench = await synced([must(MADE[2])]);
    await click(buttonNamed(rowWith('الإيصال المؤقت 8 صار'), 'تمّت المراجعة'));
    await until(() => !billing().textContent.includes('أرقام صارت نهائية'), 'the number reviewed');
    const credit = { currency: 'USD' as const, minor: '5050' };
    bench.api.answers['/api/billing/refunds/preview'] = (body) =>
      json(200, {
        ...refundPreview({ cap: { base: credit, perCurrency: [] } }),
        ...((body as { lines?: unknown }).lines ? { drawerShort: [] } : {}),
      });
    bench.api.answers['/api/billing/refunds'] = () => json(201, { ...refunded(), invoice: null });
    await click(buttonNamed(rowWith('دُفعت من جهازين'), 'استرداد الزيادة'));
    const sent = () => bench.api.bodies['/api/billing/refunds/preview'] ?? [];
    await until(() => sent().length > 1, 'the excess previewed');
    await flush(100);
    const dialog = must(document.querySelector<HTMLElement>('[data-testid="refund-dialog"]'));
    // Why 50 and not 50.50; and never a reason the cashier did not choose.
    expect(dialog.textContent).toMatch(/(?<![\d.])0\.50 دولار/);
    expect(dialog.textContent).not.toContain('خدمة لم تُقدَّم');
    await click(buttonNamed(dialog, 'استرداد'));
    await until(() => document.querySelector('[data-testid="refund-saved"]') !== null, 'saved');
    expect(bench.api.bodies['/api/billing/refunds']?.[0]).toMatchObject({ reasonCode: 'other' });
    await flush(100);
    expect(document.querySelector('[data-testid="after-sync-billing"]')).toBeNull();
    expect(document.querySelector('[data-testid="refund-saved"]')).not.toBeNull();
    // Also for whoever opens the page again on this device.
    await closePage();
    await openPage(bench.api, '/queue/offline');
    await until(
      () => document.body.textContent.includes('لا شيء للمراجعة'),
      'nothing left to review',
    );
  });

  it('names the patient, the cash and the day of money the server refused (audit BIL-2)', async () => {
    const money = (type: Command['type'], extra: Record<string, unknown>, day: string) => ({
      ...command(type, { sessionId: SESSION_ID, provisionalNumber: 21, ...extra }, '18:30'),
      deviceTime: at('18:30', day),
    });
    const tenders = [
      { currency: 'SYP', amount: '100000' },
      { currency: 'USD', amount: '500' },
    ];
    const pay = money('pay', { invoiceRefs: [INVOICE_ID], tenders }, '2026-11-24');
    const refundLines = [{ currency: 'SYP', amount: '40000' }];
    const refund = money('refund', { invoiceRef: INVOICE_ID, refundLines }, '2026-12-02');
    const db = await openStore(KEY);
    await putSnapshot(db, offlineSnapshot());
    const saved = money('pay', { invoiceRefs: [INVOICE_ID], tenders }, '2026-12-02');
    for (const c of [pay, refund, saved]) {
      const billing_ = { invoices: [invoice({ patient })], receipt: null };
      await enqueue(db, c, { number: '21', billing: billing_ });
    }
    db.close();
    const bench = cashBench();
    bench.api.answers['/api/offline/commands'] = (body) => {
      const sent = body as { commands: { commandId: string }[] };
      const refused = (id: string): CommandResult => ({
        ...applied(id),
        outcome: 'rejected',
        rejected: { code: id === refund.commandId ? 'command_id_taken' : 'too_old' },
      });
      return json(200, {
        serverTime: NOW,
        results: sent.commands.map((c) =>
          c.commandId === saved.commandId
            ? applied(c.commandId, {
                remaps: { receiptNumber: { from: 21, to: '2026-000196' } },
                created: { receiptId: RECEIPT_7, invoiceId: INVOICE_ID },
              })
            : refused(c.commandId),
        ),
      });
    };
    await openPage(bench.api, '/queue/offline');
    const page = () => must(document.querySelector<HTMLElement>('[data-testid="after-sync"]'));
    const rows = () => [...page().querySelectorAll<HTMLElement>('[role="listitem"]')];
    await until(() => rows().length === 3, 'the refused rows');
    const [paid, returned] = rows().map((r) => r.textContent);
    expect(paid).toContain(`دفعة: ${PATIENT_A}`);
    expect(paid).toContain('مال غير مسجَّل');
    // The cash first and what to do about it; why it was refused comes last.
    expect(paid).toMatch(
      /قُبض 1,000\.00 ل\.س و5\.00 دولار ولم يدخل في الحسابات\. يلزم تسجيل الدفعة من جديد\..*أقدم من أن يُطبَّق/,
    );
    expect(paid).toContain('الجهاز 24/11/2026 18:30');
    expect(returned).toContain(`استرداد: ${PATIENT_A}`);
    expect(returned).toContain('400.00');
    expect(returned).toContain('الجهاز 18:30');
    // Money that may be saved already: looked for among the invoices, not in the queue.
    expect(returned).toContain('ربما حُفظ من قبل');
    expect(returned).toContain('فواتير المريض');
    expect(returned).not.toContain('مال غير مسجَّل');
    expect(returned).not.toContain('من جديد');

    // «تمّت مراجعة الكل» leaves the money: nothing else on the device says it was taken.
    await click(buttonNamed(page(), 'تمّت مراجعة الكل'));
    await until(() => rows().length === 2, 'the final number reviewed');
    expect(hasButton(page(), 'تمّت مراجعة الكل')).toBe(false);
    expect(page().textContent).toContain('سطرًا سطرًا');
    // Its own tick asks first, with the amount.
    const ask = () => document.querySelector<HTMLElement>('[role="alertdialog"]');
    await click(buttonNamed(must(rows()[0]), 'تمّت المراجعة'));
    expect(must(ask()).textContent).toContain('1,000.00');
    await click(buttonNamed(must(ask()), 'رجوع'));
    expect(rows()).toHaveLength(2);
    await click(buttonNamed(must(rows()[0]), 'تمّت المراجعة'));
    await click(buttonNamed(must(ask()), 'سُجِّل، إزالة السطر'));
    await until(() => rows().length === 1, 'the money marked');
    // From the row to the patient's own invoices.
    await click(buttonNamed(must(rows()[0]), 'فتح الملف'));
    await until(
      () => routerOf().state.location.pathname === `/patients/${PATIENT_ID}`,
      'the patient',
    );
  });

  it('keeps a row until «تمّت المراجعة»', async () => {
    await synced();
    const row = rowWith('سعر جديد أثناء الانقطاع');
    expect(row.textContent).toContain('لا يُعاد حسابها');
    await click(buttonNamed(row, 'تمّت المراجعة'));
    await until(() => !billing().textContent.includes('للعلم'), 'the row reviewed');
    expect(billing().textContent).toContain('دُفعت مرتين · 1');
  });

  /** The first change of the day priced with the rate the device held, answered with `extra`. */
  const priced = (extra: Partial<CommandResult>): Made => ({
    command: {
      ...pay7,
      payload: { ...pay7.payload, ratesSeen: [{ rateId: HELD_RATE }] },
    } as Made['command'],
    number: 7,
    answer: (id) =>
      applied(id, {
        remaps: { receiptNumber: { from: 7, to: '2026-000193' } },
        created: { receiptId: RECEIPT_7, invoiceId: INVOICE_ID },
        ...extra,
      }),
  });
  /** What the pull after the sync brings: a rate entered on another device. */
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

  it('says nothing of a rate entered after the sync (walk 2026-12-26)', async () => {
    const bench = await synced([priced({})]);
    expect(billing().textContent).not.toContain('سعر جديد أثناء الانقطاع');
    let pulled = 0;
    bench.api.answers['/api/offline/changes'] = () => {
      pulled += 1;
      return newRate();
    };
    window.dispatchEvent(new Event('online'));
    await until(() => pulled > 0, 'the later pull');
    await flush(200);
    expect(billing().textContent).toContain('أرقام صارت نهائية · 1');
    expect(billing().textContent).not.toContain('سعر جديد أثناء الانقطاع');
  });

  it('says a newer rate the sync itself found behind another notice (A-06-08 N1)', async () => {
    const credit = { currency: 'USD' as const, minor: '5050' };
    const bench = await synced(
      [priced({ notice: { code: 'overpaid_to_credit', credit } })],
      newRate,
    );
    expect(billing().textContent).toContain('سعر جديد أثناء الانقطاع');
    // Still said to whoever opens the page again on this device.
    await closePage();
    await openPage(bench.api, '/queue/offline');
    await until(
      () => document.querySelector('[data-testid="after-sync-billing"]') !== null,
      'rows',
    );
    expect(billing().textContent).toContain('سعر جديد أثناء الانقطاع');
  });
});
