// Slice A-06-10: «أسعار الصرف» as the owner approved `A06RateAdmin` (2026-12-11; spec A-06
// criteria 5, 8, 34; gaps 43–46; improvement 19): one scope's history, newest first with each
// change; a new rate (one value, a split, later today), the guards (give above receive, the old
// pound, a large change confirmed with a reason), the first rate, a branch rate and its end; the
// guards card; offline, support and the receptionist's denied page.

import { afterEach, describe, expect, it } from 'vitest';
import { holdsUnsaved } from '../src/branch-change/unsaved.ts';
import { chooseOption, radioNamed } from './a04-book-support.tsx';
import { goOffline, typeTime } from './a04s-support.ts';
import { until } from './a05o-bench.tsx';
import {
  ACCOUNTANT,
  AZAZ,
  at,
  billingApi,
  bodiesOf,
  buttonNamed,
  closePage,
  context,
  hasButton,
  openPage,
  RATES,
  rate,
  ratesNow,
  requestsTo,
  SHAHBA,
  SYP_RATE,
} from './a06-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

afterEach(closePage);

const rows = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('tbody tr')];
const dialog = () => document.body.querySelector<HTMLElement>('[role="alertdialog"]');
const checkbox = (root: HTMLElement, name: string) => {
  const found = [...root.querySelectorAll<HTMLElement>('[role="checkbox"]')].find(
    (c) => c.closest('label')?.textContent.includes(name) === true,
  );
  if (!found) throw new Error(`no checkbox ${name}`);
  return found;
};

/**
 * Opens «أسعار الصرف» and waits for the scope's currencies: each branch's context comes before
 * the history read, so the history renders a round later than the page.
 */
async function openRates(api: FakeApi): Promise<HTMLElement> {
  const root = await openPage(api, RATES);
  const ready = () =>
    root.querySelector('[aria-label="العملة"]') !== null ||
    root.textContent.includes('لا عملة تحتاج سعرًا هنا');
  await until(ready, 'the scope’s currencies');
  await flush(40);
  return root;
}

async function enter(root: HTMLElement, receive: string): Promise<void> {
  await type(field(root, 'نقبض'), receive);
  await flush(20);
}

describe('a rate typed and not entered', () => {
  it('would be lost by a change of branch', async () => {
    const root = await openRates(billingApi());
    expect(holdsUnsaved()).toBe(false);
    await enter(root, '146');
    expect(holdsUnsaved()).toBe(true);
  });
});

describe('the history', () => {
  it('reads the clinic’s pound rates, newest first, with each change and who entered it', async () => {
    const api = billingApi();
    const root = await openRates(api);
    expect(root.querySelector('h1')?.textContent).toBe('أسعار الصرف');
    expect(requestsTo(api, '/billing/rates')).toEqual([
      '/api/billing/rates?currency=SYP&scope=clinic',
    ]);
    await until(() => rows(root).length > 0, 'the history');
    const [first, second] = rows(root);
    expect(first?.textContent).toContain('145.25');
    expect(first?.textContent).toContain('144.50');
    expect(first?.textContent).toContain('ارتفع 0.52 بالمئة');
    expect(first?.textContent).toContain(ACCOUNTANT);
    expect(first?.textContent).toContain('09:05');
    expect(second?.textContent).toContain('انخفض 0.35 بالمئة');
  });

  it('reads another currency and a branch’s own rates when chosen', async () => {
    const api = billingApi('owner');
    const root = await openRates(api);
    await click(radioNamed(root, 'ليرة تركية'));
    await flush(60);
    expect(requestsTo(api, '/billing/rates').at(-1)).toBe(
      '/api/billing/rates?currency=TRY&scope=clinic',
    );
    await chooseOption(root, 'أين', 'فرع اعزاز');
    expect(requestsTo(api, '/billing/rates').at(-1)).toBe(
      `/api/billing/rates?currency=TRY&scope=branch&branchId=${AZAZ}`,
    );
  });

  it('offers a branch its enabled currencies only, the clinic those of any branch', async () => {
    const api = billingApi('owner');
    const root = await openRates(api);
    const offered = () =>
      [
        ...(root
          .querySelector('[aria-label="العملة"]')
          ?.querySelectorAll<HTMLElement>('[role=radio]') ?? []),
      ].map((r) => r.textContent.trim());
    expect(offered()).toEqual(['ليرة سورية', 'ليرة تركية']);
    // Azaz has turned the pound off: its scope offers the lira alone, and the pick follows.
    await chooseOption(root, 'أين', 'فرع اعزاز');
    expect(offered()).toEqual(['ليرة تركية']);
    expect(requestsTo(api, '/billing/rates').at(-1)).toBe(
      `/api/billing/rates?currency=TRY&scope=branch&branchId=${AZAZ}`,
    );
    expect(requestsTo(api, '/billing/rates')).not.toContain(
      `/api/billing/rates?currency=SYP&scope=branch&branchId=${AZAZ}`,
    );
  });

  it('says so when a branch has no currency but the base, and reads no history there', async () => {
    const api = billingApi('owner');
    api.answers['/api/billing/context'] = (_b, url) => {
      const id = url.searchParams.get('branchId') ?? SHAHBA;
      return json(200, context(id, id === AZAZ ? { enabled: ['USD'] } : {}));
    };
    const root = await openRates(api);
    await chooseOption(root, 'أين', 'فرع اعزاز');
    expect(root.textContent).toContain('لا عملة تحتاج سعرًا هنا');
    expect(hasButton(root, 'حفظ السعر')).toBe(false);
    expect(requestsTo(api, '/billing/rates').some((u) => u.includes(AZAZ))).toBe(false);
  });

  it('shows the guards from the clinic’s settings', async () => {
    const root = await openRates(billingApi());
    const text = root.textContent;
    expect(text).toContain('الحمايات');
    expect(text).toContain('8 ساعات');
    expect(text).toContain('10 بالمئة');
    expect(text).toContain('3 بالمئة');
  });

  it('says there is no rate yet, and that the guards start with the second', async () => {
    const api = billingApi();
    api.answers['/api/billing/rates'] = (body) =>
      body === undefined
        ? json(200, { items: [], nextCursor: null, total: 0, current: null })
        : json(201, { rate: rate(9), now: ratesNow() });
    const root = await openRates(api);
    expect(root.textContent).toContain('لا سعر لـليرة سورية جديدة بعد:');
    expect(root.textContent).toContain('أول سعر: لا مقارنة بسعر سابق.');
  });
});

describe('a new rate', () => {
  it('saves one value for both sides, now, and reads the history again', async () => {
    const api = billingApi();
    const root = await openRates(api);
    await enter(root, '146');
    await click(buttonNamed(root, 'حفظ السعر'));
    await flush(80);
    expect(bodiesOf(api, '/billing/rates')).toEqual([
      { currency: 'SYP', scope: 'clinic', receive: '146' },
    ]);
    expect(document.body.textContent).toContain('حُفظ السعر');
    expect(requestsTo(api, '/billing/rates').length).toBeGreaterThanOrEqual(2);
  });

  it('accepts Arabic-Indic digits and saves them as Western', async () => {
    const api = billingApi();
    const root = await openRates(api);
    await enter(root, '١٤٦٫٥');
    await click(buttonNamed(root, 'حفظ السعر'));
    await flush(80);
    expect(bodiesOf(api, '/billing/rates')).toEqual([
      { currency: 'SYP', scope: 'clinic', receive: '146.5' },
    ]);
  });

  it('saves a split rate, and refuses a give side above the receive side', async () => {
    const api = billingApi();
    const root = await openRates(api);
    await enter(root, '146');
    await click(checkbox(root, 'سعر بيع مختلف'));
    await type(field(root, 'نعطي'), '146.20');
    await click(buttonNamed(root, 'حفظ السعر'));
    await flush(40);
    expect(root.textContent).toContain('«نعطي» لا يكون أعلى من «نقبض» (146.00)');
    expect(bodiesOf(api, '/billing/rates')).toEqual([]);
    await type(field(root, 'نعطي'), '145.20');
    await click(buttonNamed(root, 'حفظ السعر'));
    await flush(80);
    expect(bodiesOf(api, '/billing/rates')).toEqual([
      { currency: 'SYP', scope: 'clinic', receive: '146', give: '145.20' },
    ]);
  });

  it('starts later today at the time chosen, in the branch’s zone', async () => {
    const api = billingApi();
    const root = await openRates(api);
    await enter(root, '146');
    await click(radioNamed(root, 'لاحقًا اليوم'));
    await typeTime(root, 'الساعة اليوم', '1230');
    await click(buttonNamed(root, 'حفظ لـ 12:30'));
    await flush(80);
    expect(bodiesOf(api, '/billing/rates')).toEqual([
      { currency: 'SYP', scope: 'clinic', receive: '146', effectiveAt: at('12:30') },
    ]);
  });

  it('asks about the old pound, never overridable', async () => {
    const api = billingApi();
    api.answers['/api/billing/rates'] = (body) =>
      body === undefined
        ? json(200, { items: [SYP_RATE], nextCursor: null, total: 1, current: SYP_RATE })
        : errorAnswer(400, 'validation_failed', {
            details: [{ path: 'body.receive', code: 'custom', reason: 'old_pound' }],
            previous: '145.25',
          });
    const root = await openRates(api);
    await enter(root, '14525');
    await click(buttonNamed(root, 'حفظ السعر'));
    await flush(80);
    expect(root.textContent).toContain('هل أدخلت السعر بالليرة القديمة؟');
    expect(root.textContent).toContain('145.25');
    expect(dialog()).toBeNull();
  });

  it('confirms a large change with a required reason, then saves it with the reason', async () => {
    const api = billingApi();
    let posts = 0;
    api.answers['/api/billing/rates'] = (body) => {
      if (body === undefined) {
        return json(200, { items: [SYP_RATE], nextCursor: null, total: 1, current: SYP_RATE });
      }
      posts += 1;
      return posts === 1
        ? errorAnswer(409, 'large_change', { changePct: '12.22', confirmPct: '10' })
        : json(201, { rate: rate(9, { receive: '163.00', give: '163.00' }), now: ratesNow() });
    };
    const root = await openRates(api);
    await enter(root, '163');
    await click(buttonNamed(root, 'حفظ السعر'));
    await flush(80);
    const ask = dialog();
    expect(ask?.textContent).toContain('تغيّر السعر 12.22 بالمئة');
    if (!ask) throw new Error('no confirmation');
    await click(buttonNamed(ask, 'حفظ 163.00'));
    expect(ask.textContent).toContain('اكتب سبب التغيّر الكبير.');
    expect(bodiesOf(api, '/billing/rates')).toHaveLength(1);
    await type(field(ask, 'سبب التغيّر الكبير'), 'ارتفاع السوق صباحًا');
    await click(buttonNamed(ask, 'حفظ 163.00'));
    await flush(80);
    expect(bodiesOf(api, '/billing/rates')[1]).toEqual({
      currency: 'SYP',
      scope: 'clinic',
      receive: '163',
      confirmLargeChange: true,
      reason: 'ارتفاع السوق صباحًا',
    });
    expect(dialog()).toBeNull();
  });

  it('goes back to the value from «تعديل السعر», sending nothing', async () => {
    const api = billingApi();
    api.answers['/api/billing/rates'] = (body) =>
      body === undefined
        ? json(200, { items: [SYP_RATE], nextCursor: null, total: 1, current: SYP_RATE })
        : errorAnswer(409, 'large_change', { changePct: '12.22', confirmPct: '10' });
    const root = await openRates(api);
    await enter(root, '163');
    await click(buttonNamed(root, 'حفظ السعر'));
    await flush(80);
    const ask = dialog();
    if (!ask) throw new Error('no confirmation');
    await click(buttonNamed(ask, 'تعديل السعر'));
    await flush(40);
    expect(dialog()).toBeNull();
    expect(bodiesOf(api, '/billing/rates')).toHaveLength(1);
    expect(field(root, 'نقبض').value).toBe('163');
  });
});

describe('a branch rate', () => {
  it('saves a branch’s own rate, and ends it to go back to the clinic’s', async () => {
    const api = billingApi('owner');
    const branchRate = rate(7, {
      currency: 'TRY',
      receive: '41.50',
      give: '41.30',
      scope: 'branch',
      branchId: AZAZ,
      effectiveAt: at('08:50'),
    });
    api.answers['/api/billing/rates'] = (body) =>
      body === undefined
        ? json(200, { items: [branchRate], nextCursor: null, total: 1, current: branchRate })
        : json(201, { rate: rate(9), now: null });
    const root = await openRates(api);
    await click(radioNamed(root, 'ليرة تركية'));
    await flush(40);
    await chooseOption(root, 'أين', 'فرع اعزاز');
    expect(root.textContent).toContain('لـفرع اعزاز سعر خاص منذ 08:50:');
    await click(buttonNamed(root, 'العودة إلى سعر العيادة'));
    await flush(80);
    expect(bodiesOf(api, '/billing/rates')).toEqual([
      { currency: 'TRY', scope: 'branch', branchId: AZAZ, endsBranchOverride: true },
    ]);
  });
});

describe('who may enter rates', () => {
  it('hides the entry offline, so two devices never work with two rates', async () => {
    const root = await openRates(billingApi());
    const back = await goOffline();
    await flush(40);
    expect(root.textContent).toContain('إدخال الأسعار يحتاج اتصالًا:');
    expect(hasButton(root, 'حفظ السعر')).toBe(false);
    await back();
  });

  it('shows a support session the history only', async () => {
    const api = billingApi('support');
    const root = await openRates(api);
    await until(() => rows(root).length > 0, 'the history');
    expect(rows(root)).toHaveLength(2);
    expect(root.textContent).toContain('لا يُدخل الدعم الفني سعرًا للعيادة.');
    expect(hasButton(root, 'حفظ السعر')).toBe(false);
  });

  it('tells a receptionist where the rate is shown, and reads nothing', async () => {
    const api = billingApi('receptionist');
    const root = await openPage(api, RATES);
    expect(root.textContent).toContain('إدخال الأسعار للمحاسبة والمالك');
    expect(root.textContent).toContain('سعر اليوم ظاهر لك في «أسعار اليوم» على لوحة الدور.');
    expect(requestsTo(api, '/billing/rates')).toEqual([]);
  });
});
