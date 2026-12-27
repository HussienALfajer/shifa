// What the reviews of slice A-12-05 found, each with its case: a branch kept that the reader may no
// longer read, an installment paid meanwhile, payouts in a month with no other money, attention that
// opens the days it counted, and prints for whoever is still here.

import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { settleInvoices } from '../src/billing/account-data.ts';
import { billingKey } from '../src/billing/data.ts';
import { printHtml } from '../src/print/document-page.ts';
import { filtersKey, NO_FILTERS } from '../src/reporting/filters.ts';
import { chooseOption } from './a04-book-support.tsx';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { printer } from './a08-documents-support.ts';
import { asked, file, HOME, memberAs, REPORTS_API, ROWS, reportsApi } from './a12-reporting-api.ts';
import {
  DOC_A,
  EXPENSES,
  ID,
  INSTALLMENTS,
  m,
  NOW,
  PATIENT_1,
  PLAN_1,
  REVENUE,
  SHAHBA,
  TENANT,
} from './a12-reporting-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(NOW) });
});
afterEach(async () => {
  await closePage();
  localStorage.clear();
  vi.useRealTimers();
});

const page = () => document.body.textContent;
const kept = (part: object) => {
  const { userId } = memberAs('owner');
  localStorage.setItem(
    filtersKey({ tenantId: TENANT, userId, support: false }),
    JSON.stringify({ ...NO_FILTERS, ...part }),
  );
};

describe('a branch kept on the device', () => {
  it('that the server refuses leaves a way back to every branch', async () => {
    kept({ branchId: SHAHBA });
    const api = reportsApi();
    api.answers[`${REPORTS_API}/revenue`] = (_body, url) =>
      url.searchParams.has('branchIds') ? errorAnswer(403, 'forbidden') : json(200, REVENUE);
    await openPage(api, '/reports/revenue');
    expect(page()).toContain('هذا التقرير غير مفتوح لك في هذا الفرع');
    await click(buttonNamed(document, 'كل فروعي'));
    await flush(80);
    expect(page()).toContain('12,345.67');
    expect(asked(api, '/reports/revenue').at(-1)).not.toHaveProperty('branchIds');
  });
});

describe('what the reviews found in a report', () => {
  it('an installment paid meanwhile leaves the list, which is read again', async () => {
    const api = reportsApi();
    api.answers[`${REPORTS_API}/installments/${PLAN_1}/calls`] = () =>
      errorAnswer(409, 'installment_paid');
    await openPage(api, '/reports/installments');
    const calls = () => one('[data-testid="calls"]').textContent;
    expect(calls()).toContain(PATIENT_1);
    const lines = one('[data-testid="calls"]').querySelectorAll('li').length;
    await click(buttonNamed(document, `سجّل اتصالًا مع ${PATIENT_1}`));
    await flush(60);
    await click(buttonNamed(dialog(), 'حفظ'));
    await flush(80);
    expect(dialog().textContent).toContain('دُفع هذا القسط');
    expect(one('[data-testid="calls"]').querySelectorAll('li')).toHaveLength(lines - 1);
    expect(asked(api, '/reports/installments')).toHaveLength(2);
  });

  it('an installment due today says so', async () => {
    const api = reportsApi();
    const at = INSTALLMENTS.columns.findIndex((c) => c.key === 'dueDate');
    api.answers[`${REPORTS_API}/installments`] = () =>
      json(200, {
        ...INSTALLMENTS,
        groups: INSTALLMENTS.groups.slice(0, 1).map((g) => ({
          ...g,
          values: g.values.map((v, i) => (i === at ? { date: NOW.slice(0, 10) } : v)),
          installment: g.installment && { ...g.installment, overdueDays: 0 },
        })),
      });
    await openPage(api, '/reports/installments');
    expect(one('[data-testid="calls"]').textContent).toContain('يستحق اليوم');
  });

  it('doctors paid in a month with no expense are shown, not an empty report', async () => {
    const api = reportsApi();
    api.answers[`${REPORTS_API}/expenses`] = () =>
      json(200, {
        ...EXPENSES,
        figures: EXPENSES.figures.map((f) => ({ ...f, value: { money: m('0') }, own: [] })),
        groups: [],
        rowCount: 0,
        doctorPayouts: m('143000'),
      });
    await openPage(api, '/reports/expenses');
    expect(page()).toContain('1,430.00');
  });

  it('a period left unfinished does not hold the list of what is overdue', async () => {
    const api = reportsApi();
    await openPage(api, '/reports/installments');
    await click(buttonNamed(document, 'ما يستحق في المدة'));
    await flush(60);
    expect(asked(api, '/reports/installments').at(-1)).toMatchObject({ basis: 'due' });
    const summary = () => one('[data-testid="report-summary"]').textContent;
    await chooseOption(document.body, 'المدة', 'مدة مختارة');
    expect(summary()).toBe('اختر اليومين ليُحسب التقرير.');
    await click(buttonNamed(document, 'كل المتأخر الآن'));
    await flush(60);
    expect(summary()).not.toContain('اختر اليومين');
    expect(buttonNamed(document, 'تصدير').disabled).toBe(false);
  });

  it('a receipt the reader may not open is still called a receipt', async () => {
    const api = reportsApi();
    api.answers[`${REPORTS_API}/revenue/rows`] = () =>
      json(200, { ...ROWS, items: ROWS.items.map((r) => ({ ...r, link: null })) });
    await openPage(api, '/reports/revenue');
    const collected = [...document.querySelectorAll<HTMLElement>('main button')].find((b) =>
      (b.getAttribute('aria-label') ?? b.textContent).includes('9,988.77'),
    );
    await click(collected as Element);
    await flush(100);
    expect(one('[data-testid="report-rows"]').textContent).toContain('إيصال');
    expect(one('[data-testid="report-rows"]').textContent).not.toContain('فاتورة');
  });

  it('the Z report is offered only to whoever approves drawers', async () => {
    const session = memberAs('owner');
    const api = reportsApi();
    api.session = {
      ...session,
      permissions: session.permissions.filter((p) => p !== 'billing.cash.approve'),
    };
    await openPage(api, '/reports/sessions');
    expect(page()).toContain('ناقص 5.00 دولار');
    expect(hasButton(document, 'اطبع')).toBe(false);
  });
});

describe('what needs attention opens what it counted', () => {
  const press = async (word: string, without?: string) => {
    kept({ branchId: SHAHBA, memberId: DOC_A, period: 'last_month' });
    const api = reportsApi();
    api.answers['/api/billing/sessions/waiting'] = () => json(200, { sessions: [] });
    const session = memberAs('owner');
    api.session = { ...session, permissions: session.permissions.filter((p) => p !== without) };
    await openPage(api, '/reports');
    await click(
      [...document.querySelectorAll('a')].find((a) => a.textContent.includes(word)) as Element,
    );
    await flush(100);
    return api;
  };

  it('the unbooked follow-ups over the days they are counted in, in every branch', async () => {
    const api = await press('6 متابعات لم تُحجز');
    expect(routerOf().state.location.pathname).toBe('/reports/follow_ups');
    expect(asked(api, '/reports/follow_ups')).toEqual([
      { period: 'custom', from: '2026-11-18', to: '2026-12-05', groupBy: 'doctor' },
    ]);
  });

  it('the drawers that wait, of every branch, to who approves them (A-13-03)', async () => {
    const api = await press('ينتظر الموافقة');
    expect(routerOf().state.location.pathname).toBe('/billing/sessions');
    expect(routerOf().state.location.search).toEqual({ view: 'waiting', branches: 'all' });
    expect(asked(api, '/reports/sessions')).toEqual([]);
  });

  it('the drawers up to today, to who only reads', async () => {
    const api = await press('ينتظر الموافقة', 'billing.cash.approve');
    expect(asked(api, '/reports/sessions')).toEqual([
      { period: 'custom', from: '2026-11-02', to: '2026-12-02' },
    ]);
  });

  it('a clinic that began this month is not told that it has no data', async () => {
    const zero = { money: m('0') };
    const api = reportsApi();
    api.answers[REPORTS_API] = () =>
      json(200, {
        ...HOME,
        month: '2026-11',
        cards: HOME.cards.map((c) => ({
          ...c,
          figure: c.figure && { ...c.figure, value: zero, previous: zero },
        })),
        attention: [],
      });
    await openPage(api, '/reports');
    expect(page()).not.toContain('لا بيانات بعد');
  });
});

describe('a print', () => {
  it('opens only while whoever asked is still here', async () => {
    const tray = printer();
    try {
      await printHtml('<p>1</p>', () => false);
      expect(tray.papers).toEqual([]);
      await printHtml('<p>2</p>', () => true);
      expect(tray.papers).toEqual(['<p>2</p>']);
      expect(document.querySelector('iframe')).toBeNull();
    } finally {
      tray.restore();
    }
  });

  it('with only the first lines of a long report says so in its title', async () => {
    const tray = printer();
    try {
      const api = reportsApi();
      api.answers[`${REPORTS_API}/revenue`] = () => json(200, { ...REVENUE, rowCount: 1200 });
      api.answers['/api/reports/files'] = () =>
        json(200, { items: [file(1, { state: 'failed', format: 'pdf' })] });
      await openPage(api, '/reports/files');
      await click(buttonNamed(document, 'اطبع من المتصفح: الإيراد والتحصيل'));
      await flush(120);
      expect(tray.papers[0]).toContain(`أول ${String(REVENUE.groups.length)} من 1,200`);
    } finally {
      tray.restore();
    }
  });
});

describe('a payment', () => {
  it('makes the reports old, not the rest of the clinic', () => {
    const client = new QueryClient();
    const keys = [
      ['clinic', TENANT, 'reports', 'one'],
      [...billingKey(TENANT), 'list'],
      ['clinic', ID(9), 'reports', 'one'],
    ];
    for (const key of keys) client.setQueryData(key, 1);
    settleInvoices(client, TENANT, []);
    expect(keys.map((k) => client.getQueryState(k)?.isInvalidated)).toEqual([true, true, false]);
  });
});
