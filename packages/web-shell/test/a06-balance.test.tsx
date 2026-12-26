// Slice A-06-11b: «حساب المريض» in A-03's chart (`A06Balance` states `owes`, `overdue`, `credit`,
// `both`, `clear`, `never`, `doctor`, `loading`, `error`; spec A-06 criterion 45; gaps 27–29;
// improvements 14, 15): what is owed per currency with today's equivalents, the approximate total
// «للاطلاع», the plan's next or overdue installment, the credit, the open invoices oldest first,
// «دفع الكل، الأقدم أولًا», «عربون أو رصيد» (a deposit with no invoice), «الحركات» a page at a
// time, read only for a doctor, and the rest of the chart working when the card fails.
import { afterEach, describe, expect, it } from 'vitest';
import {
  balance,
  balanceCard,
  CHART,
  CHART_PATH,
  CLEAR,
  CREDIT_5,
  chartApi,
  movements,
  movementsCard,
  NEW_INVOICE,
  OLD_INVOICE,
  paidInvoice,
} from './a06-account-support.ts';
import { bodiesOf, buttonNamed, closePage, hasButton, must, openPage } from './a06-support.ts';
import { click, flush, type } from './render.tsx';
import { json } from './support.ts';

afterEach(closePage);

const withBalance = (extra: Parameters<typeof balance>[0]) => () => json(200, balance(extra));

async function openChart(api = chartApi('receptionist')) {
  await openPage(api, CHART_PATH);
  await flush(100);
  return api;
}

describe('what the patient owes (owes, overdue)', () => {
  it('shows each currency with its equivalents, the total «للاطلاع» and the next installment', async () => {
    await openChart();
    const card = balanceCard().textContent;
    expect(card).toContain('200.00');
    expect(card).toContain('750.00');
    expect(card).toContain('29,050.00');
    expect(card).toContain('205.16');
    expect(card).toContain('للاطلاع');
    expect(card).toContain('القسط القادم');
    expect(card).toContain('بأسعار الساعة 09:05');
  });

  it('lists the open invoices oldest first', async () => {
    await openChart();
    // «الفواتير المفتوحة» is its own card beside «الحساب», as `A06Balance` draws it.
    const card = document.querySelector('[data-testid="open-invoices-card"]')?.textContent ?? '';
    expect(card.indexOf('2026-000171')).toBeLessThan(card.indexOf('2026-000190'));
  });

  it('pays every open invoice together from the newest one, oldest first (gap 28)', async () => {
    const api = await openChart();
    await click(buttonNamed(balanceCard(), 'دفع الكل، الأقدم أولًا'));
    await flush(150);
    expect(api.requested).toContain(`/api/billing/invoices/${NEW_INVOICE}`);
  });

  it('names an overdue installment and pays it', async () => {
    const api = chartApi('receptionist', {
      balance: withBalance({
        nextInstallment: {
          invoiceId: OLD_INVOICE,
          dueDate: '2026-11-23',
          amount: { currency: 'USD', minor: '20000' },
          state: 'overdue',
          overdueDays: 9,
        },
      }),
    });
    await openChart(api);
    expect(balanceCard().textContent).toContain('متأخر 9 أيام');
    await click(buttonNamed(balanceCard(), 'دفع القسط المتأخر'));
    await flush(150);
    expect(api.requested).toContain(`/api/billing/invoices/${OLD_INVOICE}`);
  });
});

describe('credit (credit, both, gap 27)', () => {
  it('shows the credit alone with where it came from, and no pay button', async () => {
    await openChart(
      chartApi('receptionist', { balance: withBalance({ ...CLEAR, credit: CREDIT_5 }) }),
    );
    const card = balanceCard();
    expect(card.textContent).toContain('له رصيد دائن');
    expect(card.textContent).toContain('5.00');
    expect(card.textContent).toContain('726.25');
    expect(hasButton(card, 'دفع الكل، الأقدم أولًا')).toBe(false);
    expect(hasButton(card, 'عربون أو رصيد')).toBe(true);
  });

  it('shows what is owed and the credit together', async () => {
    await openChart(chartApi('receptionist', { balance: withBalance({ credit: CREDIT_5 }) }));
    expect(balanceCard().textContent).toContain('له رصيد دائن');
    expect(balanceCard().textContent).toContain('750.00');
  });

  it('takes a deposit with no invoice: kind deposit, the patient, no invoice ids', async () => {
    const api = await openChart();
    await click(buttonNamed(balanceCard(), 'عربون أو رصيد'));
    await flush(150);
    const pay = document.querySelector<HTMLElement>('[data-testid="pay-dialog"]');
    expect(pay).not.toBeNull();
    const usd = pay?.querySelector<HTMLInputElement>(
      '[data-slot="tender"][data-currency="USD"]:not([data-non-cash]) input',
    );
    if (!usd || !pay) throw new Error('no USD row');
    await type(usd, '5');
    await flush(50);
    await click(buttonNamed(pay, 'قبض وطباعة الإيصال'));
    await flush(50);
    const [body] = bodiesOf(api, '/billing/payments') as {
      kind: string;
      patientId?: string;
      invoiceIds: string[];
      tenders: { currency: string; amount: string }[];
    }[];
    expect(body?.kind).toBe('deposit');
    expect(body?.patientId).toBe(CHART);
    expect(body?.invoiceIds).toEqual([]);
    expect(body?.tenders).toEqual([{ currency: 'USD', amount: '500' }]);
  });
});

describe('nothing owed (clear, never)', () => {
  it('says nothing is owed', async () => {
    await openChart(chartApi('receptionist', { balance: withBalance(CLEAR) }));
    expect(balanceCard().textContent).toContain('لا شيء عليه ولا له');
  });

  it('says there are no invoices yet, and no movements', async () => {
    await openChart(
      chartApi('receptionist', {
        balance: withBalance({ ...CLEAR, hasInvoices: false }),
        movements: movements({ items: [] }),
      }),
    );
    expect(balanceCard().textContent).toContain('لا فواتير بعد');
    expect(movementsCard().textContent).toContain('لا حركات بعد');
  });
});

describe('«الحركات» (improvement 15)', () => {
  it('lists the movements newest first with their kind, number and who', async () => {
    await openChart();
    const rows = movementsCard().querySelectorAll('tbody tr');
    expect(rows).toHaveLength(3);
    expect(rows[0]?.textContent).toContain('فاتورة');
    expect(rows[1]?.textContent).toContain('إيصال');
  });

  it('opens an invoice from its number, paid or not (walk 2026-12-26)', async () => {
    const api = chartApi('receptionist');
    const paid = `/api/billing/invoices/${must(movements().items[0]).ref}`;
    api.answers[paid] = () => json(200, paidInvoice());
    await openChart(api);
    const [newest, receipt] = movementsCard().querySelectorAll<HTMLElement>('tbody tr');
    // A receipt is no invoice: its number stays text.
    expect(must(receipt).querySelector('button')).toBeNull();
    const open = must(must(newest).querySelector<HTMLElement>('button'));
    expect(open.textContent).toBe('2026-000190');
    expect(open.getAttribute('aria-label')).toBe('فتح الفاتورة 2026-000190');
    // In one line, its text on the edge of the receipts' numbers (critic 2026-12-26).
    expect(must(open.closest('td')).className).toContain('whitespace-nowrap');
    expect(open.className).toContain('-ms-3');
    await click(open);
    await flush(150);
    expect(api.requested).toContain(paid);
    const drawer = must(document.querySelector('[data-testid="invoice-drawer"]'));
    expect(drawer.textContent).toContain('2026-000185');
  });

  it('leaves the numbers as text for a doctor, who only reads', async () => {
    const api = chartApi('receptionist');
    if (api.session) {
      api.session = { ...api.session, permissions: ['patients.view', 'billing.view'] };
    }
    await openChart(api);
    expect(movementsCard().textContent).toContain('2026-000190');
    expect(movementsCard().querySelector('tbody button')).toBeNull();
  });

  it('reads the next page with the cursor it was given', async () => {
    const api = chartApi('receptionist', { movements: movements({ nextCursor: 'c2' }) });
    await openChart(api);
    await click(buttonNamed(movementsCard(), 'عرض المزيد'));
    await flush(80);
    expect(
      api.requested.some((r) => r.startsWith(`/api/billing/patients/${CHART}/movements?cursor=c2`)),
    ).toBe(true);
  });
});

describe('who sees the card (gap 29)', () => {
  it('is read only for a doctor: no pay, no deposit', async () => {
    const api = chartApi('receptionist');
    if (api.session) {
      api.session = { ...api.session, permissions: ['patients.view', 'billing.view'] };
    }
    await openChart(api);
    expect(balanceCard().textContent).toContain('200.00');
    expect(hasButton(balanceCard(), 'دفع الكل، الأقدم أولًا')).toBe(false);
    expect(hasButton(balanceCard(), 'عربون أو رصيد')).toBe(false);
  });

  it('is not drawn without billing.view', async () => {
    const api = chartApi('receptionist');
    if (api.session) api.session = { ...api.session, permissions: ['patients.view'] };
    await openChart(api);
    expect(document.querySelector('[data-testid="balance-card"]')).toBeNull();
    expect(api.requested.some((r) => r.includes('/balance'))).toBe(false);
  });

  it('is not drawn for a doctor’s other patient (404)', async () => {
    await openChart(
      chartApi('receptionist', {
        balance: () => json(404, { error: { code: 'not_found', message: 'Error' } }),
      }),
    );
    expect(document.querySelector('[data-testid="balance-card"]')).toBeNull();
  });
});

describe('loading and error', () => {
  it('says the account could not load, and the rest of the chart works', async () => {
    await openChart(
      chartApi('receptionist', {
        balance: () => json(500, { error: { code: 'internal_error', message: 'Error' } }),
      }),
    );
    expect(balanceCard().querySelector('[data-kind="balance-failed"]')).not.toBeNull();
    const data = [...document.querySelectorAll('[role="tab"]')].find(
      (tab) => tab.textContent === 'البيانات',
    );
    await click(must(data, 'the data tab'));
    expect(document.body.textContent).toContain('الأطباء المعالجون');
  });

  it('shows a skeleton while it loads', async () => {
    const api = chartApi('receptionist', {
      balance: () => new Promise<Response>(() => undefined),
    });
    await openChart(api);
    expect(balanceCard().querySelector('[aria-busy="true"]')).not.toBeNull();
  });
});
