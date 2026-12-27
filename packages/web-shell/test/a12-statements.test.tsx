// «كشوف الأطباء» and «كشفي» to read (slice A-12-06; drawings `A12Statements`, `A12MyStatement`; spec
// A-12 criteria 13, 16, 18, 19, 22, 46, 49, 50): who has the pages, the server's figures, each state,
// the lines past the first page, the printed statement and a doctor's own.
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { chooseOption } from './a04-book-support.tsx';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  hasButton,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { printer } from './a08-documents-support.ts';
import { asked, HOME, type Member, REPORTS_API } from './a12-reporting-api.ts';
import { DOC_A, DOCTOR_A, DOCTOR_B, ID, m, NOW } from './a12-reporting-support.ts';
import {
  approved,
  LIST_API,
  LIST_PAGE,
  linesOf,
  list,
  MINE_API,
  mine,
  ONE_API,
  ONE_PAGE,
  partlyPaid,
  payout,
  type Statement,
  statement,
  statementsApi,
} from './a12-statements-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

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
const box = (id: string) => one(`[data-testid="${id}"]`);
const has = (id: string) => document.querySelector(`[data-testid="${id}"]`) !== null;
const tabs = () => [...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent);
const path = () => routerOf().state.location.pathname;
const openOne = async (s: Statement, member: Member = 'owner') => {
  const api = statementsApi(member, s);
  await openPage(api, ONE_PAGE);
  return api;
};

describe('the way to the statements', () => {
  it('the owner has three tabs, and the home counts what waits', async () => {
    const api = statementsApi();
    api.answers[REPORTS_API] = () => json(200, { ...HOME, statements: { waiting: 2 } });
    await openPage(api, '/reports');
    expect(tabs()).toEqual(['التقارير', 'كشوف الأطباء', 'ملفاتي']);
    const links = [...document.querySelectorAll('a[href^="/reports/statements"]')];
    // The strip and the card.
    expect(links).toHaveLength(2);
    for (const link of links) expect(link.textContent).toContain('كشفا طبيبين ينتظران الموافقة');
    await click(must(links[0], 'link'));
    await flush(100);
    expect(path()).toBe(LIST_PAGE);
  });

  it('a doctor who reads reports has their own, not the clinic’s', async () => {
    const api = statementsApi('doctor');
    api.answers[REPORTS_API] = () => json(200, { ...HOME, statements: null, attention: [] });
    await openPage(api, '/reports');
    expect(tabs()).toEqual(['التقارير', 'كشفي']);
    expect(document.querySelector('a[href="/reports/mine"]')?.textContent).toContain('كشفي');
    await routerOf().navigate({ to: '/reports/statements' });
    await flush(100);
    expect(path()).toBe('/reports');
    expect(asked(api, '/commissions/statements')).toEqual([]);
  });

  it('a member with their own statement alone lands on it, and on no report', async () => {
    const api = statementsApi('assistant');
    await openPage(api, '/reports');
    expect(path()).toBe('/reports/mine');
    expect(tabs()).toEqual([]);
    await act(async () => {
      await routerOf().navigate({ to: '/reports/$key', params: { key: 'revenue' } });
    });
    await flush(100);
    expect(path()).toBe('/reports/mine');
    expect(api.requested.filter((r) => r.startsWith('/api/reports'))).toEqual([]);
  });

  it('a home without a report still shows the statements', async () => {
    const api = statementsApi('doctor');
    api.answers[REPORTS_API] = () =>
      json(200, { ...HOME, cards: [], attention: [], statements: null });
    await openPage(api, '/reports');
    expect(document.querySelector('a[href="/reports/mine"]')).not.toBeNull();
  });
});

describe('the month’s list', () => {
  it('shows the server’s totals, each doctor, their rule and their state', async () => {
    const api = statementsApi();
    await openPage(api, LIST_PAGE);
    expect(asked(api, '/commissions/statements')).toEqual([{}]);
    expect(page()).toContain('3,001.00 دولار');
    expect(page()).toContain('وينتظر الموافقة 1,027.44 دولار');
    expect(page()).toContain('كشف واحد ينتظر موافقتك');
    const rows = [...box('statements').querySelectorAll('li')].map((l) => l.textContent);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain(DOCTOR_A);
    expect(rows[0]).toContain('40 بالمئة من 01/01/2026 · تكلفة المخبر تُطرح قبل النسبة');
    expect(rows[0]).toContain('جاهز للموافقة');
    expect(rows[1]).toContain(DOCTOR_B);
    expect(rows[1]).toContain('بقي 527.44 دولار');
  });

  it('another month is asked for by its name', async () => {
    const api = statementsApi();
    await openPage(api, LIST_PAGE);
    await chooseOption(document.body, 'الشهر', 'كانون الأول 2026 (مفتوح)');
    expect(asked(api, '/commissions/statements').at(-1)).toEqual({ month: '2026-12' });
  });

  it('support reads the shares and nothing of what was paid', async () => {
    const api = statementsApi('support');
    api.answers[LIST_API] = () =>
      json(
        200,
        list({
          totals: { share: m('300100'), paid: null, remaining: null, awaiting: m('102744') },
        }),
      );
    await openPage(api, LIST_PAGE);
    expect(page()).toContain('لا يراه الدعم');
    expect(page()).not.toContain('ينتظر موافقتك');
  });

  it('nothing in the month, too long, refused and lost', async () => {
    const api = statementsApi();
    api.answers[LIST_API] = () => json(200, list({ items: [] }));
    await openPage(api, LIST_PAGE);
    expect(page()).toContain('لا كشوف في هذا الشهر');
    await closePage();
    for (const [answer, words] of [
      [errorAnswer(503, 'report_timeout'), 'الحساب أطول من المعتاد الآن'],
      [errorAnswer(403, 'forbidden'), 'هذا التقرير غير مفتوح لك'],
      [errorAnswer(500, 'internal'), 'تعذّر فتح الصفحة'],
    ] as const) {
      const next = statementsApi();
      next.answers[LIST_API] = () => answer.clone();
      await openPage(next, LIST_PAGE);
      expect(page()).toContain(words);
      await closePage();
    }
  });

  it('without a connection keeps what came and says when', async () => {
    await openPage(statementsApi(), LIST_PAGE);
    await act(async () => {
      onlineManager.setOnline(false);
      await Promise.resolve();
    });
    expect(page()).toContain('الموافقة والدفع يحتاجان اتصالًا');
    expect(page()).toContain(DOCTOR_A);
  });
});

describe('one statement', () => {
  it('goes from what was collected to what is due, as the server worked it out', async () => {
    await openOne(statement());
    const ladder = box('ladder').textContent;
    for (const words of [
      'المقبوض من أعماله2,831.00 دولار',
      'الباقي بعد المخبر2,571.00 دولار',
      'نسبته 40 بالمئة1,028.40 دولار',
      'حصته1,027.44 دولار',
    ])
      expect(ladder).toContain(words);
    expect(ladder).toMatch(/تكلفة المخبر المطروحة\S*-260\.00/);
    expect(box('adjustments').textContent).toContain('استرداد 08/11/2026');
    expect(box('adjustments').textContent).toContain('لشهر تشرين الأول 2026');
    expect(box('checks').textContent).toContain('المقبوض في تقرير الإيراد يساوي ما في الكشوف');
    expect(has('payouts')).toBe(false);
  });

  it('says what to look at before approving', async () => {
    await openOne(
      statement({
        rule: null,
        rules: [],
        checks: {
          openSessions: [{ sessionId: ID(501), memberName: DOCTOR_B, branchDay: '2026-11-28' }],
          missingLabCost: [{ invoiceId: ID(310), service: 'تاج', on: '2026-11-12' }],
          matchesReport: false,
        },
      }),
    );
    const checks = box('checks').textContent;
    expect(checks).toContain(`صندوق ${DOCTOR_B} · 28/11/2026`);
    expect(checks).toContain('لا قاعدة لهذا الطبيب');
    expect(checks).toContain('تاج · 12/11/2026');
    expect(checks).toContain('لا يساوي ما في الكشف');
    expect(document.querySelector('a[href="/billing/commission"]')).not.toBeNull();
  });

  it('an open month offers nothing, an earlier month is approved first', async () => {
    await openOne(
      statement({ state: 'open', month: '2026-11', allowed: ['show_live'], checks: null }),
    );
    expect(page()).toContain('تصير الموافقة ممكنة من 01/12/2026');
    expect(hasButton(document, 'وافق على الكشف')).toBe(false);
    await closePage();
    await openOne(statement({ blockedBy: '2026-10', allowed: ['show_live'] }));
    expect(page()).toContain('وافق على تشرين الأول 2026 أولًا');
    expect(buttonNamed(document, 'وافق على الكشف').disabled).toBe(true);
    expect(
      document.querySelector(`a[href="/reports/statements/${DOC_A}/2026-10"]`)?.textContent,
    ).toContain('افتح كشف تشرين الأول 2026');
  });

  it('below zero is carried and paid to nobody', async () => {
    await openOne(
      statement({
        state: 'carried',
        allowed: [],
        paid: m('0'),
        remaining: m('0'),
        payouts: [],
        ladder: { ...statement().ladder, total: m('-4500'), carriedOut: m('-4500') },
      }),
    );
    expect(page()).toContain('يُنقل المبلغ إلى كشف كانون الأول 2026');
    expect(hasButton(document, 'سجّل دفعة')).toBe(false);
    expect(has('payouts')).toBe(false);
  });

  it('its own doctor may not pay it; whoever may not approve is told who does', async () => {
    await openOne(approved({ allowed: [] }), 'accountant');
    expect(page()).toContain('هذا كشفك أنت');
    await closePage();
    await openOne(statement({ allowed: [] }), 'accountant');
    expect(page()).toContain('الموافقة للمالك');
    expect(hasButton(document, 'وافق على الكشف')).toBe(false);
  });

  it('a payment says its drawer, its rate and its reversal once', async () => {
    const syp = payout(2, {
      amount: m('650000000', 'SYP'),
      rate: '13000',
      baseEquivalent: m('50000'),
      reversedBy: ID(403),
    });
    await openOne(
      partlyPaid({
        payouts: [
          payout(1),
          syp,
          payout(3, { amount: m('-650000000', 'SYP'), reverses: syp.id, note: 'سُجّلت مرتين' }),
        ],
      }),
    );
    const said = box('payouts').textContent;
    expect(box('payouts').querySelectorAll('li')).toHaveLength(2);
    expect(said).toContain('تعادل 500.00 دولار بسعر 13,000');
    expect(said).toContain('عُكست 02/12 · سُجّلت مرتين');
    expect([...box('payouts').querySelectorAll('button')]).toHaveLength(1);
  });

  it('support reads no payment and has nothing to press', async () => {
    await openOne(approved({ paid: null, remaining: null, payouts: null, allowed: [] }), 'support');
    expect(box('payouts').textContent).toContain('لا يرى الدعم ما دُفع للأطباء');
    expect(page()).toContain('للقراءة فقط');
    expect(hasButton(document, 'اطبع')).toBe(false);
    expect(hasButton(document, 'سجّل دفعة')).toBe(false);
  });

  it('one that is not there says so', async () => {
    const api = statementsApi();
    api.answers[ONE_API] = () => errorAnswer(404, 'not_found');
    await openPage(api, ONE_PAGE);
    expect(page()).toContain('لا كشف لهذا الشهر');
  });

  it('shows the first ten lines, then every one, read again whole', async () => {
    const first = statement({ lines: linesOf(50), lineCount: 57, nextCursor: 'next' });
    const api = statementsApi('owner', first);
    api.answers[ONE_API] = (_b, url) =>
      json(
        200,
        url.searchParams.get('all') === 'true'
          ? { ...first, lines: linesOf(57), nextCursor: null }
          : first,
      );
    await openPage(api, ONE_PAGE);
    expect(box('lines').textContent).toContain('57 مبلغًا');
    const rows = () => box('lines').querySelectorAll('tbody tr').length;
    expect(rows()).toBe(10);
    await click(buttonNamed(document, 'أظهر الباقي (47)'));
    await flush(50);
    expect(rows()).toBe(57);
    expect(asked(api, `/commissions/statements/${DOC_A}/2026-11`).at(-1)).toEqual({ all: 'true' });
  });

  it('prints every line, with the server read again for it', async () => {
    const paper = printer();
    const first = approved({ lines: linesOf(1), lineCount: 2, nextCursor: 'next' });
    const api = statementsApi('owner', first);
    api.answers[ONE_API] = (_b, url) =>
      json(
        200,
        url.searchParams.get('all') === 'true'
          ? { ...first, lines: linesOf(2), nextCursor: null }
          : first,
      );
    await openPage(api, ONE_PAGE);
    await click(buttonNamed(document, 'اطبع'));
    await flush(100);
    paper.restore();
    expect(paper.papers).toHaveLength(1);
    expect(paper.papers[0]).toContain('خدمة 1');
    expect(paper.papers[0]).toContain(DOCTOR_A);
  });

  it('the owner lets the doctor read the open month', async () => {
    const api = await openOne(statement());
    api.answers[`/api/commissions/live/${DOC_A}`] = () =>
      json(200, { memberId: DOC_A, liveForDoctor: true });
    const live = one('[role="switch"]', box('live'));
    expect(live.getAttribute('aria-checked')).toBe('false');
    await click(live);
    await flush(50);
    expect(bodiesOf(api, `/commissions/live/${DOC_A}`)).toEqual([{ on: true }]);
    expect(one('[role="switch"]', box('live')).getAttribute('aria-checked')).toBe('true');
  });
});

describe('«كشفي»', () => {
  it('lists the months approved, and the open one when the owner shows it', async () => {
    const api = statementsApi('assistant');
    await openPage(api, '/reports/mine');
    expect(box('mine').querySelectorAll('li')).toHaveLength(2);
    expect(page()).toContain('بقي 527.44 دولار');
    expect(page()).not.toContain('غير نهائي');
    await closePage();
    const live = statementsApi('assistant');
    live.answers[MINE_API] = () =>
      json(200, mine({ live: { month: '2026-12', share: m('12300') } }));
    await openPage(live, '/reports/mine');
    expect(box('mine').querySelectorAll('li')).toHaveLength(3);
    expect(page()).toContain('غير نهائي');
  });

  it('one month in the doctor’s words, with every line asked for page by page', async () => {
    const api = statementsApi('assistant');
    const all = linesOf(60);
    const own = partlyPaid({ allowed: [], checks: null, lineCount: 60 });
    api.answers[`${MINE_API}/2026-11`] = (_b, url) =>
      json(
        200,
        url.searchParams.get('cursor') === 'next'
          ? { ...own, lines: all.slice(50), nextCursor: null }
          : { ...own, lines: all.slice(0, 50), nextCursor: 'next' },
      );
    await openPage(api, '/reports/mine/2026-11');
    expect(box('ladder').textContent).toContain('المقبوض من أعمالك');
    expect(box('ladder').textContent).toContain('المستحق لك');
    expect(has('live')).toBe(false);
    expect(hasButton(document, 'سجّل دفعة')).toBe(false);
    await click(buttonNamed(document, 'أظهر الباقي (50)'));
    await flush(50);
    expect(box('lines').querySelectorAll('tbody tr')).toHaveLength(60);
    expect(asked(api, '/commissions/statements')).toEqual([]);
  });

  it('an unapproved month and none at all say why', async () => {
    const api = statementsApi('assistant');
    api.answers[`${MINE_API}/2026-11`] = () => errorAnswer(404, 'not_found');
    await openPage(api, '/reports/mine/2026-11');
    expect(page()).toContain('لم يوافق المالك على هذا الشهر بعد');
    await closePage();
    api.answers[MINE_API] = () => json(200, mine({ items: [] }));
    await openPage(api, '/reports/mine');
    expect(page()).toContain('لا كشف بعد');
  });
});
