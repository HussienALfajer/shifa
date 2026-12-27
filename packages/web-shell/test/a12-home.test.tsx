// «التقارير», the home (slice A-12-05; drawing `A12Home`; spec A-12 criteria 43, 44, 48, 51, 55): who
// has the page, the server's figure on each card, what needs attention, and each state.
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import { buttonNamed, closePage, hasButton, one, openPage, routerOf } from './a05d-support.ts';
import {
  asked,
  HOME,
  type Member,
  memberAs,
  REPORTS_API,
  reportsApi,
} from './a12-reporting-api.ts';
import { NOW, TENANT } from './a12-reporting-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(NOW) });
});
afterEach(async () => {
  await closePage();
  localStorage.clear();
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

const page = () => document.body.textContent;
const card = (key: string) =>
  document.querySelector<HTMLElement>(`[data-testid="report-card-${key}"]`)?.textContent ?? '';
const open = async (api: FakeApi = reportsApi()) => {
  await openPage(api, '/reports');
  return api;
};
const navLink = () => document.querySelector('nav a[href="/reports"]');

describe('who has the reports', () => {
  it.each<Member>(['owner', 'accountant', 'receptionist', 'doctor', 'support'])(
    'the %s has the menu item and the page',
    async (member) => {
      await open(reportsApi(member));
      expect(navLink()).not.toBeNull();
      expect(document.querySelector('h1')?.textContent).toBe('التقارير');
    },
  );

  it('an assistant without the keys goes home and has no menu item', async () => {
    const api = await open(reportsApi('assistant'));
    expect(routerOf().state.location.pathname).toBe('/');
    expect(navLink()).toBeNull();
    expect(asked(api, '/reports')).toEqual([]);
  });

  it('«ملفاتي» is there with the right to export only', async () => {
    await open();
    expect(document.querySelectorAll('[role="tab"]')).toHaveLength(2);
    await closePage();
    await open(reportsApi('receptionist'));
    expect(document.querySelectorAll('[role="tab"]')).toHaveLength(0);
  });

  it('a support session reads only', async () => {
    await open(reportsApi('support'));
    expect(page()).toContain('للقراءة فقط');
    expect(document.querySelectorAll('[role="tab"]')).toHaveLength(0);
  });
});

describe('the figures', () => {
  it('are the server’s, with the change and what each was', async () => {
    await open();
    expect(card('revenue')).toContain('9,988.77 دولار');
    expect(card('revenue')).toContain('أقل بـ 9.2 بالمئة · كان 11,000.00 دولار');
    expect(card('receivables')).toContain('999.00 دولار');
    expect(card('appointments')).toContain('17.5 بالمئة');
  });

  it('are missing for whoever has no clinic totals, not the report', async () => {
    const api = reportsApi('receptionist');
    api.answers[REPORTS_API] = () =>
      json(200, {
        ...HOME,
        cards: [{ key: 'receivables', figure: null, series: [] }],
        attention: [],
      });
    await open(api);
    expect(card('receivables')).toBe('الذممبعملة كل فاتورة، دون مجموع للعيادة');
  });

  it('are of the month before up to the 5th, and of this one once chosen', async () => {
    const api = await open();
    expect(asked(api, '/reports')).toEqual([{ month: '2026-11' }]);
    expect(page()).toContain('من 01/11/2026 إلى 30/11/2026');
    await chooseOption(document.body, 'المدة', 'هذا الشهر');
    expect(asked(api, '/reports').at(-1)).toEqual({ month: '2026-12' });
  });

  it('go to another currency, which the reports open in too', async () => {
    const api = await open();
    await chooseOption(document.body, 'العملة', 'ليرة سورية');
    expect(asked(api, '/reports').at(-1)).toMatchObject({ currency: 'SYP' });
    await click(one('[data-testid="report-card-revenue"]'));
    await flush(100);
    expect(asked(api, '/reports/revenue').at(-1)).toMatchObject({ currency: 'SYP' });
  });

  it('say that the reports open on another period, and take this one', async () => {
    localStorage.setItem(
      `shifa:reports:${TENANT}:${memberAs('owner').userId}`,
      JSON.stringify({ period: 'custom', from: '2026-11-03', to: '2026-11-09' }),
    );
    await open();
    expect(page()).toContain('03/11/2026 – 09/11/2026');
    await click(buttonNamed(document, 'استعمل مدة هذه الصفحة'));
    expect(hasButton(document, 'استعمل مدة هذه الصفحة')).toBe(false);
  });
});

describe('what needs attention', () => {
  it('is counted by the server and opens its report, or the statements to approve', async () => {
    const api = await open();
    const strip = [...document.querySelectorAll('section')].find((s) =>
      s.textContent.startsWith('يحتاج انتباهك'),
    );
    expect(strip?.querySelectorAll('a')).toHaveLength(4);
    expect(strip?.querySelector('a[href="/reports/statements?view=waiting"]')?.textContent).toBe(
      'كشفا طبيبين ينتظران الموافقة',
    );
    const overdue = [...(strip?.querySelectorAll('a') ?? [])].find((a) =>
      a.textContent.includes('9 أقساط متأخرة'),
    );
    await click(overdue as Element);
    await flush(100);
    expect(routerOf().state.location.pathname).toBe('/reports/installments');
    expect(asked(api, '/reports/installments')).toEqual([{ basis: 'overdue' }]);
  });
});

describe('the states of the home', () => {
  const answer = async (change: Partial<typeof HOME>) => {
    const api = reportsApi();
    api.answers[REPORTS_API] = () => json(200, { ...HOME, ...change });
    await open(api);
  };

  it('no report of one’s own', async () => {
    await answer({ cards: [], attention: [] });
    expect(page()).toContain('لا تقارير مفتوحة لك');
  });

  it('a clinic that has not begun', async () => {
    const zero = { money: { minor: '0', currency: 'USD' as const } };
    await answer({
      month: '2026-12',
      cards: HOME.cards.map((c) => ({
        ...c,
        figure: c.figure && { ...c.figure, value: zero, previous: null },
      })),
      attention: [],
    });
    expect(page()).toContain('لا بيانات بعد');
  });

  it('no answer, then one', async () => {
    const api = reportsApi();
    api.answers[REPORTS_API] = () => errorAnswer(500, 'internal');
    await open(api);
    expect(page()).toContain('تعذّر فتح التقارير');
    api.answers[REPORTS_API] = () => json(200, HOME);
    await click(buttonNamed(document, 'أعد المحاولة'));
    await flush(80);
    expect(card('revenue')).toContain('9,988.77');
  });

  it('no connection: the figures stay and nothing can be chosen', async () => {
    await open();
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    await flush(30);
    expect(page()).toContain('الأرقام كما وصلت 10:40');
    expect(card('revenue')).toContain('9,988.77');
  });
});
