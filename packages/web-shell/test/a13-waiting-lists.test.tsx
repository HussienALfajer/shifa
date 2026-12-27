// Slice A-13-03: «بانتظار الموافقة» in «الصناديق» and in «كشوف الأطباء» (spec A-13 criterion 24; drawings
// `A13Drawers`, `A13Statements`): what the home page counts is what the list shows, of any day and month;
// and «حول التطبيق», reached from «حسابي» now that the home page has another content.
import { afterEach, describe, expect, it } from 'vitest';
import { awaiting, SESSIONS } from './a06-drawer-support.ts';
import {
  AZAZ,
  at,
  billingApi,
  bodiesOf,
  buttonNamed,
  CASHIER,
  closePage,
  context,
  hasButton,
  ID,
  must,
  OTHER_CASHIER,
  one,
  openPage,
  requestsTo,
  routerOf,
  SHAHBA,
} from './a06-support.ts';
import { LIST_API, LIST_PAGE, statement, statementsApi } from './a12-statements-support.ts';
import { accountApi } from './account-support.ts';
import { click, flush } from './render.tsx';
import { type FakeApi, json } from './support.ts';

afterEach(closePage);
const page = () => document.body.textContent;
const WAITING = `${SESSIONS}?view=waiting`;
const WAITING_API = '/api/billing/sessions/waiting';

const HERE = awaiting({ branchDay: '2026-12-01', countedAt: at('19:12', '2026-12-01') });
const THERE = awaiting({
  id: ID(44),
  branchId: AZAZ,
  member: { memberId: ID(45), name: OTHER_CASHIER },
  countedAt: at('17:40', '2026-12-02'),
});

function drawersApi(
  role: 'accountant' | 'owner' | 'support' = 'accountant',
  branchId: string | null = SHAHBA,
): FakeApi {
  const api = billingApi(role, branchId);
  api.answers[WAITING_API] = (_b, url) => {
    const branch = url.searchParams.get('branchId');
    return json(200, {
      sessions: [HERE, THERE].filter((s) => branch === null || s.branchId === branch),
    });
  };
  return api;
}

describe('«الصناديق»: بانتظار الموافقة', () => {
  it('lists the counted drawers of the branch, of any day, and approves from there', async () => {
    const api = drawersApi();
    const root = await openPage(api, WAITING);
    expect(root.querySelector('h1')?.textContent).toBe('الصناديق');
    expect(page()).toContain('كل صندوق عُدّ وينتظر قرارًا، من أي يوم · فرع الشهباء');
    expect(page()).toContain('بانتظار الموافقة 1');
    const row = one('ul[aria-label="بانتظار الموافقة"] li');
    expect(row.textContent).toContain(`صندوق ${CASHIER}`);
    expect(row.textContent).toContain('الثلاثاء 01/12 · فرع الشهباء · عُدّ 19:12');
    expect(row.textContent).toContain('ناقص عن المتوقع');
    // The day is not read for this view.
    expect(requestsTo(api, '/billing/sessions')).toEqual([]);
    await click(buttonNamed(row, `راجع عدّ صندوق ${CASHIER}، الثلاثاء 01/12`));
    expect(one('[role="dialog"]').textContent).toContain(CASHIER);
  });

  it('in «كل الفروع» lists every branch; the other view is the day', async () => {
    const api = drawersApi('owner', null);
    await openPage(api, WAITING);
    expect(document.querySelectorAll('ul[aria-label="بانتظار الموافقة"] li')).toHaveLength(2);
    expect(page()).toContain('من أي يوم · كل الفروع');
    expect(requestsTo(api, '/billing/sessions/waiting')).toEqual([WAITING_API]);
    await click(one('[role="radio"]:not([aria-checked="true"])'));
    await flush(60);
    expect(routerOf().state.location.search).toEqual({});
    expect(requestsTo(api, '/billing/sessions')).toHaveLength(1);
  });

  it('the strip of the reports counts every branch: so does the list it opens', async () => {
    const api = drawersApi('owner');
    const answer = must(api.answers[WAITING_API]);
    // One branch where they do not approve answers as if it did not exist.
    await openPage(api, `${WAITING}&branches=all`);
    expect(requestsTo(api, '/billing/sessions/waiting')).toHaveLength(2);
    expect(document.querySelectorAll('ul[aria-label="بانتظار الموافقة"] li')).toHaveLength(2);
    await closePage();
    api.answers[WAITING_API] = (body, url) =>
      url.searchParams.get('branchId') === AZAZ
        ? json(404, { error: { code: 'not_found', message: 'x' } })
        : answer(body, url);
    await openPage(api, `${WAITING}&branches=all`);
    expect(document.querySelectorAll('ul[aria-label="بانتظار الموافقة"] li')).toHaveLength(1);
  });

  it('one’s own drawer is read and never approved', async () => {
    const api = drawersApi();
    api.answers['/api/billing/context'] = () =>
      json(
        200,
        context(SHAHBA, {
          session: { ...must(context().session ?? { id: HERE.id }), id: HERE.id } as never,
        }),
      );
    await openPage(api, WAITING);
    expect(page()).toContain('صندوقك يوافق عليه شخص آخر');
    expect(hasButton(document, `راجع عدّ صندوق ${CASHIER}، الثلاثاء 01/12`)).toBe(false);
    expect(hasButton(document, `تفاصيل صندوق ${CASHIER}، الثلاثاء 01/12`)).toBe(true);
  });

  it('nothing, a failure, no branch of theirs, and a support session', async () => {
    const api = drawersApi();
    api.answers[WAITING_API] = () => json(200, { sessions: [] });
    await openPage(api, WAITING);
    expect(page()).toContain('لا صندوق بانتظار الموافقة.');
    await closePage();

    api.answers[WAITING_API] = () => json(500, { error: { code: 'internal', message: 'x' } });
    await openPage(api, WAITING);
    expect(page()).toContain('تعذّر تحميل القائمة');
    expect(page()).not.toContain('لا صندوق بانتظار الموافقة.');
    await closePage();

    const none = drawersApi('accountant', null);
    none.answers[WAITING_API] = () => json(403, { error: { code: 'forbidden', message: 'x' } });
    await openPage(none, WAITING);
    expect(page()).toContain('اختر فرعًا أولًا');
    await closePage();

    const support = drawersApi('support');
    await openPage(support, WAITING);
    expect(document.querySelectorAll('ul[aria-label="بانتظار الموافقة"] li')).toHaveLength(2);
    expect(document.querySelectorAll('ul[aria-label="بانتظار الموافقة"] button')).toHaveLength(0);
    expect(bodiesOf(support, '/billing/sessions')).toEqual([]);
  });

  it('a member without the key gets no list and no request', async () => {
    const api = billingApi('receptionist');
    await openPage(api, WAITING);
    expect(requestsTo(api, '/billing/sessions/waiting')).toEqual([]);
  });
});

describe('«كشوف الأطباء»: بانتظار الموافقة', () => {
  const API = `${LIST_API}/waiting`;
  const OLD = statement({ month: '2026-10' });

  it('every month that waits, each to its own page; the month view is as it was', async () => {
    const api = statementsApi('owner');
    api.answers[API] = () => json(200, { items: [OLD, statement()] });
    await openPage(api, `${LIST_PAGE}?view=waiting`);
    expect(page()).toContain('كل شهر انتهى ولم يُوافَق عليه، من الأقدم');
    expect(page()).toContain('بانتظار الموافقة 2');
    const rows = [...document.querySelectorAll('ul[aria-label="بانتظار الموافقة"] li')];
    expect(rows.map((r) => r.querySelector('a')?.getAttribute('href'))).toEqual([
      `${LIST_PAGE}/${OLD.memberId}/2026-10`,
      `${LIST_PAGE}/${OLD.memberId}/2026-11`,
    ]);
    expect(rows[0]?.textContent).toContain('تشرين الأول 2026');
    expect(api.requested).not.toContain(LIST_API);
  });

  it('nothing waits, and a failure', async () => {
    const api = statementsApi('owner');
    api.answers[API] = () => json(200, { items: [] });
    await openPage(api, `${LIST_PAGE}?view=waiting`);
    expect(page()).toContain('لا كشف بانتظار الموافقة.');
    await closePage();
    api.answers[API] = () => json(500, { error: { code: 'internal', message: 'x' } });
    await openPage(api, `${LIST_PAGE}?view=waiting`);
    expect(page()).toContain('تعذّر تحميل القائمة');
  });
});

describe('«حول التطبيق»', () => {
  it('is a row of «حسابي», with a way back', async () => {
    await openPage(accountApi(), '/account');
    await click(one('a[href="/about"]'));
    await flush(60);
    expect(routerOf().state.location.pathname).toBe('/about');
    // «خروج» is the menu's; here it would be taken for the way back.
    expect(hasButton(document, 'تسجيل الخروج')).toBe(false);
    await click(one('a[href="/account"]'));
    await flush(60);
    expect(routerOf().state.location.pathname).toBe('/account');
  });
});
