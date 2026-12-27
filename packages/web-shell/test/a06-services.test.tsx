// Slice A-06-10 checkpoint 3: «الأسعار والخدمات» as the owner approved `A06PriceList`
// (2026-12-11; spec A-06 criteria 7, 29; gaps 47–51; improvement 20; OD-211): the price list
// searched in the body (never the URL) and filtered; a service opened with its price history and
// the drafts a new price leaves; a new service with a branch price and its types; the refusals
// (name or code taken with «فتح الخدمة», a currency changed without a price, stale); an inactive
// service never starts a type; the accountant's denied page, support, offline, empty.

import { afterEach, describe, expect, it } from 'vitest';
import { holdsUnsaved } from '../src/branch-change/unsaved.ts';
import { chooseOption } from './a04-book-support.tsx';
import { goOffline } from './a04s-support.ts';
import {
  CONSULT,
  CONSULT_TYPE,
  detail,
  FILLING,
  OWNER,
  SERVICES,
  servicePage,
  setupApi,
} from './a06-setup-support.ts';
import {
  AZAZ,
  bodiesOf,
  buttonNamed,
  closePage,
  hasButton,
  must,
  openPage,
  requestsTo,
} from './a06-support.ts';
import { click, field, flush, type } from './render.tsx';
import { json } from './support.ts';

afterEach(closePage);

const SEARCH = '/billing/services/search';
const rows = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('tbody tr')];
const form = () =>
  must(document.querySelector<HTMLElement>('[data-testid="service-form"]'), 'form');
const checkbox = (root: HTMLElement, words: string) =>
  must(
    [...root.querySelectorAll<HTMLElement>('[role="checkbox"], [role="switch"]')].find(
      (c) => c.closest('label')?.textContent.includes(words) === true,
    ),
    words,
  );
const disabled = (el: HTMLElement) =>
  el.hasAttribute('disabled') ||
  el.getAttribute('aria-disabled') === 'true' ||
  el.hasAttribute('data-disabled');

async function openConsult(api = setupApi()) {
  const root = await openPage(api, SERVICES);
  await click(buttonNamed(root, CONSULT.name));
  await flush(60);
  return root;
}

describe('the list', () => {
  it('reads the price list with each price, branch price, types and state', async () => {
    const api = setupApi();
    const root = await openPage(api, SERVICES);
    expect(root.querySelector('h1')?.textContent).toBe('الأسعار والخدمات');
    expect(bodiesOf(api, SEARCH).at(-1)).toEqual({ active: 'all', limit: 50 });
    const [consult, filling, xray] = rows(root);
    expect(consult?.textContent).toContain('كشف عام');
    expect(consult?.textContent).toContain('D10');
    expect(consult?.textContent).toContain('1,500.00');
    expect(consult?.textContent).toContain('كالعيادة');
    expect(consult?.textContent).toContain('استشارة جديدة');
    expect(consult?.textContent).toContain('فعّالة');
    expect(filling?.textContent).toContain('فرع اعزاز: 20.00');
    expect(xray?.textContent).toContain('لا شيء');
    expect(xray?.textContent).toContain('موقوفة');
  });

  it('searches with the words in the body, never in the address, and filters by state', async () => {
    const api = setupApi();
    const root = await openPage(api, SERVICES);
    await type(field(root, 'بحث'), 'كشف');
    await flush(400);
    expect(bodiesOf(api, SEARCH).at(-1)).toEqual({ text: 'كشف', active: 'all', limit: 50 });
    expect(api.requested.some((r) => r.includes(encodeURIComponent('كشف')))).toBe(false);
    await click(
      must(
        [...root.querySelectorAll<HTMLElement>('[role="radio"]')].find(
          (r) => r.textContent.trim() === 'موقوفة',
        ),
        'filter',
      ),
    );
    await flush(60);
    expect(bodiesOf(api, SEARCH).at(-1)).toEqual({ text: 'كشف', active: 'false', limit: 50 });
  });

  it('says when nothing matches, and when there is no service yet', async () => {
    const api = setupApi();
    api.answers[`/api${SEARCH}`] = () => json(200, servicePage([]));
    const root = await openPage(api, SERVICES);
    expect(root.textContent).toContain('لا خدمات بعد');
    await type(field(root, 'بحث'), 'تقويم');
    await flush(400);
    expect(root.textContent).toContain('لا خدمة باسم «تقويم» أو رمزه');
  });
});

describe('a service', () => {
  it('opens with its price history and who changed it', async () => {
    const api = setupApi();
    await openConsult(api);
    expect(requestsTo(api, `/billing/services/${CONSULT.id}`)).toHaveLength(1);
    const text = form().textContent;
    expect(field(form(), 'اسم الخدمة').value).toBe('كشف عام');
    expect(field(form(), 'السعر').value).toBe('1500.00');
    expect(text).toContain('تغييرات السعر');
    expect(text).toContain('من 1,250.00 إلى 1,500.00');
    expect(text).toContain('أُضيفت بـ 1,250.00');
    expect(text).toContain(OWNER);
  });

  it('says that a price typed and not saved would be lost by a change of branch', async () => {
    await openConsult();
    expect(holdsUnsaved()).toBe(false);
    await type(field(form(), 'السعر'), '1750');
    expect(holdsUnsaved()).toBe(true);
  });

  it('a new price sends the price only, and says the drafts keep the old one', async () => {
    const api = setupApi();
    await openConsult(api);
    await type(field(form(), 'السعر'), '1750');
    expect(form().textContent).toContain('3 فواتير مسودة');
    await click(buttonNamed(form(), 'حفظ السعر الجديد'));
    await flush(60);
    expect(bodiesOf(api, `/billing/services/${CONSULT.id}`).at(-1)).toEqual({
      expectVersion: 3,
      price: '175000',
    });
    expect(document.body.textContent).toContain('حُفظت الخدمة');
  });

  it('asks for the price again when the currency changes', async () => {
    const api = setupApi();
    await openConsult(api);
    await chooseOption(form(), 'العملة', 'دولار');
    await click(buttonNamed(form(), 'حفظ السعر الجديد'));
    await flush(30);
    expect(bodiesOf(api, `/billing/services/${CONSULT.id}`)).toEqual([]);
    expect(form().textContent).toContain('أدخل السعر بالعملة الجديدة');
  });

  it('an inactive service starts no type: the types field is off and says why', async () => {
    const api = setupApi();
    await openConsult(api);
    await click(checkbox(form(), 'فعّالة'));
    expect(form().textContent).toContain('الخدمة الموقوفة لا تبدأ بها أنواع مواعيد');
    const types = must(
      [...form().querySelectorAll<HTMLInputElement>('input')].find((i) =>
        i.closest('[data-field="types"]'),
      ),
      'types field',
    );
    expect(disabled(types)).toBe(true);
    await click(buttonNamed(form(), 'حفظ'));
    await flush(60);
    expect(bodiesOf(api, `/billing/services/${CONSULT.id}`).at(-1)).toEqual({
      expectVersion: 3,
      active: false,
    });
  });

  it('says another member saved first', async () => {
    const api = setupApi();
    api.answers[`/api/billing/services/${CONSULT.id}`] = (body) =>
      body === undefined
        ? json(200, detail())
        : json(409, {
            error: {
              code: 'stale',
              message: 'Error',
              stale: { updatedAt: '2026-12-02T07:20:00.000Z', updatedByName: OWNER },
            },
          });
    await openConsult(api);
    await type(field(form(), 'السعر'), '1750');
    await click(buttonNamed(form(), 'حفظ السعر الجديد'));
    await flush(60);
    expect(form().textContent).toContain(OWNER);
    expect(hasButton(form(), 'إعادة التحميل')).toBe(true);
  });
});

describe('a new service', () => {
  it('adds a service with a branch price and its types', async () => {
    const api = setupApi();
    const root = await openPage(api, SERVICES);
    await click(buttonNamed(root, 'خدمة جديدة'));
    await type(field(form(), 'اسم الخدمة'), 'تنظيف أسنان');
    await chooseOption(form(), 'العملة', 'دولار');
    await type(field(form(), 'السعر'), '30');
    await click(checkbox(form(), 'سعر خاص في فرع اعزاز'));
    await type(field(form(), 'السعر في فرع اعزاز'), '25.5');
    await click(buttonNamed(form(), 'إضافة'));
    await flush(60);
    expect(bodiesOf(api, SERVICES).at(-1)).toEqual({
      name: 'تنظيف أسنان',
      currency: 'USD',
      price: '3000',
      branchPrices: [{ branchId: AZAZ, price: { currency: 'USD', minor: '2550' } }],
      appointmentTypeIds: [],
      active: true,
    });
    expect(document.body.textContent).toContain('أُضيفت الخدمة');
  });

  it('a name taken names the service and opens it', async () => {
    const api = setupApi();
    api.answers['/api/billing/services'] = () =>
      json(409, {
        error: {
          code: 'name_taken',
          message: 'Error',
          existingName: CONSULT.name,
          serviceId: CONSULT.id,
          serviceCode: 'D10',
        },
      });
    const root = await openPage(api, SERVICES);
    await click(buttonNamed(root, 'خدمة جديدة'));
    await type(field(form(), 'اسم الخدمة'), 'كشف عام');
    await type(field(form(), 'السعر'), '1500');
    await click(buttonNamed(form(), 'إضافة'));
    await flush(60);
    expect(form().textContent).toContain('في القائمة خدمة بهذا الاسم');
    expect(form().textContent).toContain('D10');
    await click(buttonNamed(form(), 'فتح الخدمة'));
    await flush(60);
    expect(field(form(), 'اسم الخدمة').value).toBe('كشف عام');
    expect(requestsTo(api, `/billing/services/${CONSULT.id}`)).toHaveLength(1);
  });

  it('says when a type moved from another service', async () => {
    const api = setupApi();
    api.answers[`/api/billing/services/${FILLING.id}`] = (body) =>
      body === undefined
        ? json(200, { ...FILLING, history: [], draftsAffected: 0 })
        : json(200, {
            ...FILLING,
            appointmentTypeIds: [CONSULT_TYPE],
            moved: [{ typeId: CONSULT_TYPE, fromServiceId: CONSULT.id }],
          });
    const root = await openPage(api, SERVICES);
    await click(buttonNamed(root, FILLING.name));
    await flush(60);
    await chooseOption(form(), 'أنواع المواعيد التي تبدأ بها', 'استشارة جديدة');
    await click(buttonNamed(form(), 'حفظ'));
    await flush(60);
    expect(bodiesOf(api, `/billing/services/${FILLING.id}`).at(-1)).toEqual({
      expectVersion: 3,
      appointmentTypeIds: [CONSULT_TYPE],
    });
    expect(document.body.textContent).toContain('نُقل');
  });
});

describe('who sees what', () => {
  it('tells the accountant the price list is the owner’s, and reads nothing', async () => {
    const api = setupApi('accountant');
    const root = await openPage(api, SERVICES);
    expect(root.textContent).toContain('الأسعار والخدمات للمالك');
    expect(bodiesOf(api, SEARCH)).toEqual([]);
  });

  it('shows a support session the list, read only', async () => {
    const root = await openPage(setupApi('support'), SERVICES);
    expect(root.textContent).toContain('لا يغيّر الدعم الفني أسعار العيادة.');
    expect(hasButton(root, 'خدمة جديدة')).toBe(false);
    expect(rows(root)).toHaveLength(3);
  });

  it('offline: the list as read, no new service', async () => {
    const root = await openPage(setupApi(), SERVICES);
    const back = await goOffline();
    await flush(40);
    expect(root.textContent).toContain('تعديل الأسعار يحتاج اتصالًا');
    expect(hasButton(root, 'خدمة جديدة')).toBe(false);
    await back();
  });
});
