// Slice A-06-10: «الحسابات» as the owner approved `A06Rates` (2026-12-11; spec A-06 criteria
// 5–7, 34, 50; gaps 3, 5, 6, 7; improvements 1–3): today's rates per currency and their states
// (fresh, a rate later today, stale, none today with the last rate struck through, none for three
// days, a branch rate with the clinic's beside it), the cross rate, «صندوقي» without amounts and
// «بانتظار الدفع اليوم»; who sees the page and what a support session may do.
import { afterEach, describe, expect, it } from 'vitest';
import { chooseOption } from './a04-book-support.tsx';
import {
  ACCOUNTANT,
  AZAZ,
  AZAZ_ACCOUNTANT,
  at,
  BILLING,
  billingApi,
  buttonNamed,
  closePage,
  hasButton,
  mySession,
  noneToday,
  openPage,
  PATIENT_A,
  PATIENT_B,
  RATES,
  rate,
  ratesNow,
  requestsTo,
  routerOf,
  SHAHBA,
  SHAHBA_NAME,
  SYP_RATE,
  sessionAs,
  TRY_RATE,
  tile,
  UNPAID,
} from './a06-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

const tiles = (root: HTMLElement) => [
  ...root.querySelectorAll<HTMLElement>('[data-slot="rate-tile"]'),
];
const card = (root: HTMLElement) => {
  const found = root.querySelector<HTMLElement>('[data-slot="rate-card"]');
  if (!found) throw new Error('no rate card');
  return found;
};
const region = (root: HTMLElement, name: string) => {
  const found = [...root.querySelectorAll<HTMLElement>('section')].find(
    (s) => s.querySelector('h2')?.textContent.trim() === name,
  );
  if (!found) throw new Error(`no section ${name}`);
  return found;
};

describe('today’s rates (fresh)', () => {
  it('reads the branch’s rates, drawer and unpaid invoices, and names the page', async () => {
    const api = billingApi();
    const root = await openPage(api, BILLING);
    expect(root.querySelector('h1')?.textContent).toBe('الحسابات');
    expect(requestsTo(api, '/billing/rates/now')).toEqual([
      `/api/billing/rates/now?branchId=${SHAHBA}`,
    ]);
    expect(requestsTo(api, '/billing/sessions/mine')).toEqual([
      `/api/billing/sessions/mine?branchId=${SHAHBA}`,
    ]);
    expect(requestsTo(api, '/billing/invoices')).toEqual([
      `/api/billing/invoices?branchId=${SHAHBA}&state=unpaid_today`,
    ]);
    const subtitle = root.querySelector('h1')?.nextElementSibling?.textContent ?? '';
    expect(subtitle).toContain(SHAHBA_NAME);
    expect(subtitle).toContain('الآن 10:40');
  });

  it('shows a tile per currency with both sides, its time and author, and the base', async () => {
    const root = await openPage(billingApi(), BILLING);
    const [syp, tryTile] = tiles(root);
    expect(syp?.textContent).toContain('ليرة سورية جديدة');
    expect(syp?.textContent).toContain('145.25');
    expect(syp?.textContent).toContain('144.50');
    expect(syp?.textContent).toContain(`من 09:05 اليوم · ${ACCOUNTANT}`);
    expect(tryTile?.textContent).toContain('41.80');
    expect(card(root).textContent).toContain('العملة الأساسية: دولار أمريكي');
    expect(card(root).getAttribute('data-state')).toBe('fresh');
  });

  it('gives the cross rate through the base, from the rates (never a float)', async () => {
    const root = await openPage(billingApi(), BILLING);
    expect(card(root).textContent).toContain('ليرة تركية عبر دولار ≈ 3.47 ل.س');
  });

  it('says when a rate entered already starts later today', async () => {
    const api = billingApi();
    api.answers['/api/billing/rates/now'] = () =>
      json(
        200,
        ratesNow({
          next: [rate(8, { receive: '146.50', give: '146.00', effectiveAt: at('12:30') })],
        }),
      );
    const root = await openPage(api, BILLING);
    expect(tiles(root)[0]?.textContent).toContain(
      'سعر جديد من الساعة 12:30، نقبض 146.50 ونعطي 146.00',
    );
  });

  it('opens «أسعار الصرف» from «تعديل الأسعار» for whoever manages rates', async () => {
    const root = await openPage(billingApi(), BILLING);
    await click(buttonNamed(root, 'تعديل الأسعار'));
    await flush(60);
    expect(routerOf().state.location.pathname).toBe(RATES);
  });
});

describe('a rate not usable today', () => {
  it('warns of a stale rate on its tile and in the notice, and still shows it', async () => {
    const api = billingApi();
    api.answers['/api/billing/rates/now'] = () =>
      json(
        200,
        ratesNow({
          serverTime: at('18:10'),
          rates: [tile(SYP_RATE, { state: 'stale' }), tile(TRY_RATE)],
        }),
      );
    const root = await openPage(api, BILLING);
    expect(tiles(root)[0]?.getAttribute('data-state')).toBe('stale');
    expect(tiles(root)[1]?.getAttribute('data-state')).toBe('fresh');
    expect(card(root).getAttribute('data-state')).toBe('stale');
    expect(card(root).textContent).toContain('آخر سعر منذ 9 ساعات:');
    expect(card(root).textContent).toContain('تجاوز حد العيادة (8 ساعات)');
  });

  it('strikes yesterday’s rate through with none today and asks the accountant to enter it', async () => {
    const api = billingApi();
    api.answers['/api/billing/rates/now'] = () => json(200, noneToday());
    const root = await openPage(api, BILLING);
    expect(card(root).getAttribute('data-state')).toBe('none');
    const [syp] = tiles(root);
    expect(syp?.querySelector('s')?.textContent).toContain('145.25');
    expect(syp?.textContent).toContain('آخر سعر: أمس 17:40 · لا يُستعمل اليوم');
    expect(card(root).textContent).toContain('لا سعر لليوم بعد:');
    expect(card(root).textContent).toContain(
      'القبض بـليرة سورية وليرة تركية موقوف حتى يُدخَل سعر اليوم؛ القبض بـدولار يعمل.',
    );
    expect(card(root).textContent).not.toContain('≈');
    await click(buttonNamed(root, 'أدخل سعر اليوم'));
    await flush(60);
    expect(routerOf().state.location.pathname).toBe(RATES);
  });

  it('names the day of a rate older than yesterday', async () => {
    const api = billingApi();
    api.answers['/api/billing/rates/now'] = () => json(200, noneToday(at('16:20', '2026-11-29')));
    const root = await openPage(api, BILLING);
    expect(tiles(root)[0]?.textContent).toContain('آخر سعر: 29/11 16:20 · لا يُستعمل اليوم');
  });

  it('asks a receptionist to have it entered, with no way to enter it', async () => {
    const api = billingApi('receptionist');
    api.answers['/api/billing/rates/now'] = () => json(200, noneToday());
    const root = await openPage(api, BILLING);
    expect(card(root).textContent).toContain('اطلب من المحاسبة إدخاله.');
    expect(hasButton(root, 'أدخل سعر اليوم')).toBe(false);
    expect(hasButton(root, 'تعديل الأسعار')).toBe(false);
  });
});

describe('a clinic-wide session and a branch rate', () => {
  it('lets the owner on «كل الفروع» choose the branch, and shows Azaz’s own rate', async () => {
    const api = billingApi('owner', null);
    const root = await openPage(api, BILLING);
    expect(requestsTo(api, '/billing/rates/now').at(-1)).toBe(
      `/api/billing/rates/now?branchId=${SHAHBA}`,
    );
    await chooseOption(root, 'الفرع', 'فرع اعزاز');
    expect(requestsTo(api, '/billing/rates/now').at(-1)).toBe(
      `/api/billing/rates/now?branchId=${AZAZ}`,
    );
    const [only, ...rest] = tiles(root);
    expect(rest).toHaveLength(0);
    expect(only?.textContent).toContain('سعر الفرع');
    expect(only?.textContent).toContain('41.50');
    expect(only?.textContent).toContain(`سعر خاص بالفرع من 08:50 · ${AZAZ_ACCOUNTANT}`);
    expect(only?.querySelector('[data-slot="rate-clinic"]')?.textContent).toContain('41.80');
  });
});

describe('«صندوقي»', () => {
  it('says the drawer is open, since when, its receipts and the last one, with no amounts', async () => {
    const root = await openPage(billingApi('receptionist'), BILLING);
    const drawer = region(root, 'صندوقي');
    expect(drawer.textContent).toContain('مفتوح');
    expect(drawer.textContent).toContain('مفتوح منذ 08:32');
    expect(drawer.textContent).toContain('إيصالات اليوم');
    expect(drawer.textContent).toContain('14');
    expect(drawer.textContent).toContain('آخر إيصال');
    expect(drawer.textContent).toContain('10:31');
    expect(drawer.textContent).not.toContain('50,000');
  });

  it('says there is no open drawer, and is absent without a cash session key', async () => {
    const api = billingApi('receptionist');
    api.answers['/api/billing/sessions/mine'] = () =>
      json(200, mySession({ session: null, movements: [] }));
    const root = await openPage(api, BILLING);
    expect(region(root, 'صندوقي').textContent).toContain('لا صندوق مفتوح لك في هذا الفرع');
    await closePage();
    const owner = billingApi('owner');
    owner.session = { ...sessionAs('owner'), permissions: ['billing.view'] };
    const page = await openPage(owner, BILLING);
    expect(requestsTo(owner, '/billing/sessions/mine')).toEqual([]);
    expect(page.textContent).not.toContain('صندوقي');
  });
});

describe('«بانتظار الدفع اليوم»', () => {
  it('lists today’s unpaid invoices and drafts with the amount and its equivalent now', async () => {
    const root = await openPage(billingApi(), BILLING);
    const due = region(root, 'بانتظار الدفع اليوم');
    const rows = [...due.querySelectorAll('tbody tr')];
    expect(rows).toHaveLength(UNPAID.length);
    expect(rows[0]?.textContent).toContain(PATIENT_A);
    expect(rows[0]?.textContent).toContain('1,500 ل.س');
    expect(rows[0]?.textContent).toContain('10.33 دولار');
    expect(rows[0]?.textContent).toContain('431.67 ل.ت');
    expect(rows[0]?.textContent).toContain('صادرة');
    expect(rows[1]?.textContent).toContain(PATIENT_B);
    expect(rows[1]?.textContent).toContain('200 دولار');
    expect(rows[1]?.textContent).toContain('مسودة');
  });

  it('says when nothing waits', async () => {
    const api = billingApi();
    api.answers['/api/billing/invoices'] = () => json(200, { items: [] });
    const root = await openPage(api, BILLING);
    expect(region(root, 'بانتظار الدفع اليوم').textContent).toContain(
      'لا فواتير بانتظار الدفع اليوم',
    );
  });
});

describe('errors, support and access', () => {
  it('says the rates did not load and reads them again on «إعادة المحاولة»', async () => {
    const api = billingApi();
    api.answers['/api/billing/rates/now'] = () => errorAnswer(500, 'internal');
    const root = await openPage(api, BILLING);
    expect(root.textContent).toContain('تعذّر تحميل أسعار اليوم');
    api.answers['/api/billing/rates/now'] = () => json(200, ratesNow());
    await click(buttonNamed(root, 'إعادة المحاولة'));
    await flush(80);
    expect(requestsTo(api, '/billing/rates/now')).toHaveLength(2);
    expect(tiles(root)).toHaveLength(2);
  });

  it('shows a support session the rates read only, with no drawer of its own', async () => {
    const api = billingApi('support');
    const root = await openPage(api, BILLING);
    expect(tiles(root)).toHaveLength(2);
    expect(hasButton(root, 'تعديل الأسعار')).toBe(false);
    expect(root.textContent).toContain('لا صندوق لجلسة الدعم');
    expect(requestsTo(api, '/billing/sessions/mine')).toEqual([]);
  });

  it('shows «الحسابات» in the navigation with billing.view only, and sends others home', async () => {
    const root = await openPage(billingApi(), BILLING);
    const nav = [...root.querySelectorAll('nav a')].map((a) => a.textContent.trim());
    expect(nav).toContain('الحسابات');
    await closePage();
    const api = billingApi('assistant');
    const page = await openPage(api, BILLING);
    expect(routerOf().state.location.pathname).toBe('/');
    expect([...page.querySelectorAll('nav a')].map((a) => a.textContent.trim())).not.toContain(
      'الحسابات',
    );
    expect(requestsTo(api, '/billing/rates/now')).toEqual([]);
  });
});
