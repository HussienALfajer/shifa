// Slice A-13-03: the home page by role and by state (spec A-13 criteria 1 to 10, 17 to 22, 28; drawing
// `A13Home`): each part is the server's answer, a part that failed is said and never shown as zero, and
// the page's own refresh is marked so that it keeps no session alive.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearHome,
  home,
  homeApi,
  homeReads,
  homeText,
  IDLE,
  item,
  line,
  linkTo,
  MINE,
  memberIn,
  OWNER_ALL,
  openHome,
  part,
  QUEUE,
  rowNamed,
  solo,
  tilesOf,
} from './a13-home-support.ts';
import { AZAZ, ID, named, SHAHBA, until } from './a13-support.tsx';
import { click, flush, type Rendered } from './render.tsx';
import { type FakeApi, json, SESSION } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  vi.useRealTimers();
  await shown?.unmount();
  shown = undefined;
  clearHome();
});

async function open(api: FakeApi, words: string) {
  shown = await openHome(api);
  await until(() => homeText().includes(words), words);
}

describe('each role', () => {
  it('reception: the board first, the branch’s day and what waits there', async () => {
    const api = homeApi(
      home({
        queue: QUEUE,
        waiting: [
          item('moving', { count: 2, oldestAt: '2026-12-04T07:00:00.000Z' }),
          item('messages', { count: 5, oldestAt: '2026-12-03T05:40:00.000Z' }),
          item('follow_ups', { count: 1, oldestAt: '2026-12-01T21:00:00.000Z' }),
        ],
      }),
      ['receptionist'],
      SHAHBA.id,
    );
    await open(api, 'مواعيد تحتاج نقلاً');
    expect(document.querySelector('h1')?.textContent).toBe('الرئيسية');
    expect(homeText()).toContain('الخميس، 3 كانون الأول 2026 · فرع الشهباء · حُدّثت 10:49');
    expect(linkTo('/queue')?.textContent).toBe('الدور اليوم');
    expect(tilesOf(part('اليوم'))).toEqual([
      'في الانتظار6متوسط الانتظار 18 د',
      'في الغرف3',
      'لم يحضروا بعد9التالي 11:00',
      'انتهى11',
      'لم يحضر2',
    ]);
    expect(rowNamed('مواعيد تحتاج نقلاً').textContent).toBe('مواعيد تحتاج نقلاًأقربها غدًا2');
    expect(rowNamed('رسائل بانتظار الإرسال').textContent).toContain('أقدمها منذ ساعتين');
    // Due yesterday in the branch, whose day begins at 21:00Z.
    expect(rowNamed('متابعات لم تُحجز').textContent).toContain('أقدمها منذ يوم');
    // No amount, no line of a branch, nothing of the owner's.
    expect(homeText()).not.toContain('المقبوض');
    expect(part('الفروع')).toBeUndefined();
    expect(homeText()).not.toContain(SESSION.userId);
    expect(homeReads(api)).toEqual([SHAHBA.id]);
  });

  it('a doctor: their own patients and what waits for their signature', async () => {
    const api = homeApi(
      home({
        main: 'my_queue',
        mine: MINE,
        waiting: [
          item('unsigned', {
            count: 3,
            oldestAt: '2026-12-01T09:00:00.000Z',
            parts: { overdue: 2, addenda: 1 },
          }),
        ],
      }),
      ['doctor'],
      SHAHBA.id,
    );
    await open(api, 'بانتظار توقيعك');
    expect(linkTo('/queue/mine')?.textContent).toBe('دوري');
    expect(tilesOf(part('اليوم'))).toEqual([
      'في الانتظار2',
      'في الغرفة1',
      'لم يحضروا بعد4',
      'انتهى5',
    ]);
    expect(rowNamed('بانتظار توقيعك').textContent).toContain('زيارتان تأخّر توقيعهما، وملحق جديد');
    expect(homeText()).not.toContain('مرضاك أنت');
  });

  it('an owner who is a doctor: their own tiles, the branches on one line', async () => {
    const api = homeApi({ ...OWNER_ALL, main: 'my_queue', mine: MINE }, ['owner', 'doctor']);
    await open(api, 'مرضاك أنت');
    expect(tilesOf(part('اليوم'))).toHaveLength(4);
    expect(document.querySelector('[data-slot="day-line"]')?.textContent).toBe(
      'في الانتظار6في الغرف3لم يحضروا بعد9انتهى11لم يحضر2',
    );
    expect(part('اليوم')?.textContent).toContain('كل الفروع');
    expect(linkTo('/queue/mine')?.textContent).toBe('دوري');
    expect(linkTo('/reports')?.textContent).toBe('التقارير');
  });

  it('an assistant has the papers beside the board', async () => {
    const api = homeApi(home({ queue: QUEUE, second: 'papers' }), ['assistant'], SHAHBA.id);
    await open(api, 'لا شيء ينتظرك الآن');
    expect(linkTo('/queue')).not.toBeNull();
    expect(linkTo('/papers')?.textContent).toBe('أوراق اليوم');
  });

  it('the accounts: money that is open, and never a queue', async () => {
    const api = homeApi(
      home({
        main: 'billing',
        billing: { unpaidToday: 7, openSessions: 2 },
        received: true,
        waiting: [
          item('own_drawer', { oldestAt: '2026-12-01T06:00:00.000Z' }),
          item('rates_stale', { count: 2, parts: { currencies: ['SYP', 'TRY'] } }),
          item('overdue', { count: 4, oldestAt: '2026-11-22T21:00:00.000Z' }),
        ],
      }),
      ['accountant'],
      SHAHBA.id,
    );
    await open(api, 'أقساط متأخرة');
    expect(linkTo('/billing')?.textContent).toBe('الحسابات');
    expect(tilesOf(part('اليوم'))).toEqual([
      'فواتير اليوم لم تُدفع7تشمل المسودات',
      'صناديق مفتوحة الآن2',
    ]);
    expect(rowNamed('صندوقك ما زال مفتوحًا').textContent).toBe(
      'صندوقك ما زال مفتوحًا من يوم سابقفُتح الثلاثاء 01/12 · عُدّه وأغلقه',
    );
    expect(rowNamed('أسعار صرف').textContent).toContain('الليرة السورية والليرة التركية');
    expect(rowNamed('أقساط متأخرة').textContent).toContain('أقدمها منذ 10 أيام');
    expect(part('اليوم')?.textContent).toContain('المقبوض اليوممخفي');
  });

  it('nobody on duty: said once, with a doctor’s way to their hours', async () => {
    const api = homeApi(
      home({ main: 'my_queue', mine: { ...IDLE, noShow: null } }),
      ['doctor'],
      SHAHBA.id,
    );
    await open(api, 'لا دوام اليوم');
    expect(tilesOf(part('اليوم'))).toEqual([]);
    await click(named('أوقات عملي'));
    expect(shown?.router.state.location.pathname).toBe('/account/hours');
  });
});

describe('«كل الفروع»', () => {
  it('each branch is a line; an item in one branch names it, and one in several opens in place', async () => {
    await open(homeApi(OWNER_ALL), 'صناديق بانتظار الموافقة');
    expect(homeText()).toContain('الخميس، 3 كانون الأول 2026 · كل الفروع · حُدّثت 10:49');
    expect(rowNamed('طلبات الحجز').textContent).toBe('طلبات الحجزفرع اعزاز · أقدمها منذ 40 د2');
    expect(rowNamed('كشوف أطباء').textContent).toContain('العيادة كلها · تشرين الثاني 2026');
    const drawers = rowNamed('صناديق بانتظار الموافقة');
    expect(drawers.textContent).toContain('أقدمها منذ 15 ساعة');
    expect(drawers.getAttribute('aria-expanded')).toBe('false');
    await click(drawers);
    expect(drawers.getAttribute('aria-expanded')).toBe('true');
    const places = [...(drawers.nextElementSibling?.querySelectorAll('li') ?? [])];
    expect(places.map((p) => p.textContent)).toEqual(['فرع الشهباء2', 'فرع اعزاز1']);
    expect(part('الفروع')?.querySelector('button')?.textContent).toBe(
      'فرع الشهباءفي الانتظار: 4انتهى: 7تنتظرك: 3',
    );
    expect(part('الفروع')?.textContent).toContain('للعيادة كلها، فلا تُحسب على فرع');
  });

  it('counts of an archived branch are left with their own row', async () => {
    const api = homeApi({
      ...OWNER_ALL,
      waiting: [item('drawers', { count: 5, branches: [{ branchId: SHAHBA.id, count: 2 }] })],
    });
    await open(api, 'صناديق بانتظار الموافقة');
    const row = rowNamed('صناديق بانتظار الموافقة');
    await click(row);
    const places = [...(row.nextElementSibling?.querySelectorAll('li') ?? [])];
    expect(places.map((p) => p.textContent)).toEqual(['فرع الشهباء2', 'فروع مؤرشفة3']);
  });

  it('the queue of one branch beside the money of another: each figure says what it is', async () => {
    const api = homeApi({
      ...OWNER_ALL,
      branches: [
        line(SHAHBA),
        line(AZAZ, { queue: null, billing: { unpaidToday: 5, openSessions: 1 } }),
      ],
    });
    await open(api, 'بنود تنتظرك');
    const lines = [...(part('الفروع')?.querySelectorAll('button') ?? [])].map((b) => b.textContent);
    expect(lines).toEqual([
      'فرع الشهباءفي الانتظار: 4انتهى: 7تنتظرك: 3',
      'فرع اعزازفواتير لم تُدفع: 5صناديق مفتوحة: 1تنتظرك: 3',
    ]);
  });

  it('the menu gives no number of one branch there, and offers a list that any branch has', async () => {
    const api = homeApi(OWNER_ALL);
    if (api.session)
      api.session = { ...api.session, permissions: [...api.session.permissions, 'queue.manage'] };
    const count = (_body: unknown, url: URL) =>
      json(200, { count: 9, show: url.searchParams.get('branchId') === AZAZ.id });
    api.answers['/api/booking/requests/count'] = count;
    api.answers['/api/scheduling/needs-moving/count'] = count;
    api.answers['/api/messaging/tasks/count'] = count;
    await open(api, 'بنود تنتظرك');
    const menu = () => document.querySelector('nav')?.textContent ?? '';
    await until(() => menu().includes('طلبات الحجز'), 'the entry');
    await flush(50);
    expect(menu()).toContain('تحتاج نقلاً');
    expect(menu()).not.toContain('9');
  });

  it('a branch without a shift says so, and what is not known is a dash', async () => {
    const api = homeApi({
      ...OWNER_ALL,
      waiting: [],
      branches: [line(SHAHBA, { items: null }), line(AZAZ, { working: false })],
      failed: ['waiting'],
    });
    await open(api, 'تعذّر تحميل ما ينتظرك');
    const lines = [...(part('الفروع')?.querySelectorAll('button') ?? [])].map((b) => b.textContent);
    expect(lines[0]).toContain('—');
    expect(lines[1]).toContain('لا دوام اليوم');
    expect(homeText()).not.toContain('لا شيء ينتظرك');
  });
});

describe('«ردود جديدة من التطبيق» (B-02-05; criterion 20)', () => {
  const answers = (extra = {}) => ({
    ...{ count: 5, takesBack: 0, nextBooked: null, oldestAt: '2026-12-03T05:40:00.000Z' },
    branches: [{ branchId: SHAHBA.id, count: 5 }],
    ...extra,
  });
  it('stands first in what waits, and is not «nothing»', async () => {
    const api = homeApi(home({ planAnswers: answers() }), ['receptionist'], SHAHBA.id);
    await open(api, 'ردود جديدة من التطبيق');
    expect(rowNamed('ردود جديدة من التطبيق').textContent).toContain('أقدمها منذ ساعتين');
    expect(rowNamed('ردود جديدة من التطبيق').textContent).toContain('5');
    expect(homeText()).not.toContain('لا شيء ينتظرك');
    await click(rowNamed('ردود جديدة من التطبيق'));
    await until(() => shown?.router.state.location.pathname === '/plan-answers', 'the list');
  });

  it('one that took back a treatment still booked says its day', async () => {
    const back = answers({ takesBack: 1, nextBooked: '2026-12-04T07:00:00.000Z' });
    await open(
      homeApi(
        home({ planAnswers: back, waiting: [item('requests')] }),
        ['receptionist'],
        SHAHBA.id,
      ),
      'ردود جديدة من التطبيق',
    );
    expect(rowNamed('ردود جديدة من التطبيق').textContent).toContain(
      'أولها تراجع عن علاج موعده غدًا',
    );
    expect(rowNamed('طلبات الحجز')).toBeTruthy();
  });

  it('that did not come is said, never as nothing', async () => {
    const api = homeApi(home({ failed: ['plan_answers'] }), ['receptionist'], SHAHBA.id);
    await open(api, 'تعذّر عدّ الردود الجديدة من التطبيق');
    expect(homeText()).not.toContain('لا شيء ينتظرك');
  });

  it('in «كل الفروع» is opened in the branch it waits in', async () => {
    const there = answers({ branches: [{ branchId: AZAZ.id, count: 5 }] });
    const api = homeApi({ ...OWNER_ALL, waiting: [], planAnswers: there });
    await open(api, 'ردود جديدة من التطبيق');
    expect(rowNamed('ردود جديدة من التطبيق').textContent).toContain(AZAZ.name);
    await click(rowNamed('ردود جديدة من التطبيق'));
    await until(() => shown?.router.state.location.pathname === '/plan-answers', 'the list');
    expect(api.bodies['/api/me/switch']).toEqual([{ tenantId: ID(1), branchId: AZAZ.id }]);
  });
});

describe('the average wait', () => {
  it('under a minute is said in words, not as «0 د»', async () => {
    const queue = { ...QUEUE, avgWaitMinutes: 0 };
    await open(homeApi(home({ queue }), ['receptionist'], SHAHBA.id), 'أقل من دقيقة');
    expect(homeText()).not.toContain('الانتظار 0 د');
  });
});

describe('a part that did not come', () => {
  it('the day: said with its own retry, while the rest is there', async () => {
    let failed = true;
    const api = homeApi(
      () =>
        failed ? home({ failed: ['queue'], waiting: [item('requests')] }) : home({ queue: QUEUE }),
      ['receptionist'],
      SHAHBA.id,
    );
    await open(api, 'تعذّر تحميل أرقام اليوم');
    expect(homeText()).toContain('بقية الصفحة محدّثة.');
    expect(homeText()).not.toContain('حُدّثت');
    expect(tilesOf(part('اليوم'))).toEqual([]);
    expect(rowNamed('طلبات الحجز')).toBeTruthy();
    failed = false;
    await click(named('إعادة المحاولة'));
    await until(() => tilesOf(part('اليوم')).length === 5, 'the day');
    // «إعادة المحاولة» is the person's own request.
    expect(api.background).not.toContain('/api/home');
  });

  it('two parts: neither says that the rest came', async () => {
    const api = homeApi(home({ failed: ['queue', 'waiting'] }), ['receptionist'], SHAHBA.id);
    await open(api, 'تعذّر تحميل أرقام اليوم');
    expect(homeText()).toContain('تعذّر تحميل ما ينتظرك');
    expect(homeText()).not.toContain('بقية الصفحة محدّثة.');
  });

  it('nothing at all: both parts say it, the main button still works', async () => {
    const api = homeApi(home(), ['receptionist'], SHAHBA.id);
    api.answers['/api/home'] = () => json(429, { error: { code: 'rate_limited', message: 'x' } });
    await open(api, 'تعذّر تحميل ما ينتظرك');
    expect(homeText()).toContain('تعذّر تحميل أرقام اليوم');
    expect(homeText()).not.toContain('بقية الصفحة محدّثة.');
    expect(linkTo('/queue')).not.toBeNull();
    expect(document.querySelector('[data-slot="figure-tile"]')).toBeNull();
  });

  it('the amount is not offered to who lost its key, though nothing came', async () => {
    const api = homeApi(home(), ['accountant'], SHAHBA.id);
    if (api.session)
      api.session = {
        ...api.session,
        permissions: api.session.permissions.filter((key) => key !== 'reports.finance'),
      };
    api.answers['/api/home'] = () => json(500, { error: { code: 'internal', message: 'x' } });
    await open(api, 'تعذّر تحميل ما ينتظرك');
    expect(homeText()).not.toContain('المقبوض اليوم');
  });

  it('a role taken away since: what the member still covers', async () => {
    const api = homeApi(home({ queue: QUEUE }), ['receptionist'], SHAHBA.id);
    api.answers['/api/home'] = (_b, url) =>
      url.searchParams.has('branchId')
        ? json(403, { error: { code: 'branch_not_held', message: 'x' } })
        : json(200, home({ queue: QUEUE }));
    await open(api, 'في الغرف');
    expect(homeReads(api)).toEqual([SHAHBA.id, 'all']);
    // Every branch's figures are not said to be the lost one's.
    expect(homeText()).toContain('· كل الفروع ·');
  });
});

describe('the page’s own refresh', () => {
  it('each minute, marked, and the menu’s counts with it; none while the tab is hidden', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const now = Date.now();
    let waiting = 6;
    const api = homeApi(() => home({ queue: { ...QUEUE, waiting } }), ['receptionist'], SHAHBA.id);
    if (api.session)
      api.session = {
        ...api.session,
        idleExpiresAt: new Date(now + 15 * 60_000).toISOString(),
        absoluteExpiresAt: new Date(now + 12 * 3_600_000).toISOString(),
      };
    await open(api, 'في الغرف');
    expect(api.background).not.toContain('/api/home');
    waiting = 8;
    await vi.advanceTimersByTimeAsync(60_500);
    await until(
      () => tilesOf(part('اليوم'))[0]?.startsWith('في الانتظار8') === true,
      'the refresh',
    );
    expect(api.background.filter((p) => p === '/api/home')).toHaveLength(1);
    expect(api.background).toContain('/api/scheduling/needs-moving/count');
    expect(homeReads(api)).toHaveLength(2);
    // Hidden: nobody is looking.
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await vi.advanceTimersByTimeAsync(180_000);
    await flush();
    expect(homeReads(api)).toHaveLength(2);
    hidden.mockRestore();
    document.dispatchEvent(new Event('visibilitychange'));
    await until(() => homeReads(api).length === 3, 'the return to the tab');
    expect(api.background.filter((p) => p === '/api/home')).toHaveLength(2);
  });

  it('a refresh that fails keeps the figures, with their hour', async () => {
    const api = homeApi(home({ queue: QUEUE }), ['receptionist'], SHAHBA.id);
    await open(api, 'في الغرف');
    api.answers['/api/home'] = () => json(500, { error: { code: 'internal', message: 'x' } });
    document.dispatchEvent(new Event('visibilitychange'));
    await until(() => homeText().includes('كما وصلت 10:49'), 'the hour');
    expect(tilesOf(part('اليوم'))).toHaveLength(5);
    expect(homeText()).not.toContain('حُدّثت');
  });
});

describe('«تجهيز العيادة»', () => {
  const SETUP = {
    doctor: true,
    hours: true,
    appointmentType: false,
    pricedService: false,
    rates: false,
    missingRates: ['SYP' as const],
  };

  it('the steps left, the ones done on one line, folded for this member', async () => {
    const api = solo(
      homeApi(home({ setup: SETUP, queue: IDLE, second: 'reports' }), ['owner'], SHAHBA.id),
    );
    await open(api, 'تجهيز العيادة');
    const text = homeText();
    expect(text).toContain('اكتمل 2 من 5');
    expect(text).toContain('تمّ: الطبيب وأوقات عمله');
    expect(text).toContain('مثل: كشف 20 د، مراجعة 10 د');
    expect(linkTo('/settings/scheduling/types')?.textContent).toContain('3');
    expect(linkTo('/billing/rates')?.textContent).toContain('الليرة السورية');
    expect(linkTo('/team')).toBeNull();
    // One branch: it is never named.
    expect(text).not.toContain('فرع الشهباء');
    await click(named('أخفِ الخطوات'));
    expect(linkTo('/billing/rates')?.closest('[hidden]') ?? null).not.toBeNull();
    await shown?.unmount();
    await open(api, 'تجهيز العيادة');
    expect(linkTo('/billing/rates')?.closest('[hidden]') ?? null).not.toBeNull();
    expect(localStorage.getItem(`shifa:home:setup:${ID(1)}:${SESSION.userId}`)).toBe('folded');
  });
});

describe('a support session', () => {
  it('looks as the owner does, switches nothing and never refreshes by itself', async () => {
    const api = homeApi(OWNER_ALL);
    api.answers['/api/me/clinics'] = () => json(200, { clinics: [], invitations: [] });
    api.answers['/api/clinic/capabilities'] = () =>
      json(200, { capabilities: {}, limits: [{ key: 'limits.branches', limit: 5, used: 2 }] });
    api.session = {
      ...memberIn(null, 'owner'),
      platformAdmin: true,
      support: {
        grantId: ID(90),
        clinicName: 'مجمع الياسمين الطبي',
        reason: 'سبب',
        expiresAt: '2030-01-01T00:00:00.000Z',
        now: new Date().toISOString(),
      },
    };
    await open(api, 'طلبات الحجز');
    // Plain rows: no branch to go to, and an item opens its list as it is.
    expect(part('الفروع')?.querySelectorAll('button')).toHaveLength(0);
    expect(linkTo('/appointments/requests')).not.toBeNull();
    expect(linkTo('/billing/sessions?view=waiting')).not.toBeNull();
    expect(linkTo('/queue')).not.toBeNull();
    document.dispatchEvent(new Event('visibilitychange'));
    await flush(60);
    expect(homeReads(api)).toEqual(['all']);
  });
});
