// Slice B-02-03: «علاجات الأسنان» on «الأسعار والخدمات» as the owner approved the drawings list,
// list-pick and list-empty (spec B-02a criteria 1–3): the clinic's treatments with their sign on the
// chart and what is not priced yet; Shifa's ready list, taken with or without a price; many prices at
// once, all or none; one treatment changed, for the clinic or for one branch; one of the clinic's own;
// how long an offer stands; and a clinic without the dental chart, which sees what it always saw.
import { afterEach, describe, expect, it } from 'vitest';
import { chooseOption, radioNamed } from './a04-book-support.tsx';
import { goOffline } from './a04s-support.ts';
import { SERVICES, SETTINGS, service, settings, setupApi } from './a06-setup-support.ts';
import {
  AZAZ,
  AZAZ_NAME,
  bodiesOf,
  buttonNamed,
  closePage,
  hasButton,
  must,
  openPage,
} from './a06-support.ts';
import {
  BRIDGE,
  CLEANING,
  dentalApi,
  FILLING_ONE,
  LIST,
  PICK,
  PRICES,
  READY_LIST,
  ROOT_MOLAR,
  SEARCH,
  WHITENING,
  ZIRCONIA,
} from './b02-services-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let back: (() => Promise<void>) | undefined;
afterEach(async () => {
  await back?.();
  back = undefined;
  await closePage();
});

/** Of the treatments' table; the whole price list has another. */
const rows = (root: ParentNode) =>
  [...root.querySelectorAll<HTMLElement>('[role="row"], tbody tr')].filter(
    (r) => r.querySelector('[role="columnheader"]') === null,
  );
const rowOf = (root: ParentNode, name: string) =>
  must(
    rows(root).find((r) => r.textContent.includes(name)),
    `row ${name}`,
  );
const dialog = () => must(document.querySelector<HTMLElement>('[role="dialog"]'), 'dialog');
const isOpen = () => document.querySelector('[role="dialog"]') !== null;
const said = () => document.body.textContent;
/** The price box, or the choice of currency, of one treatment in a list of many. */
const priceOf = (name: string) =>
  must(
    dialog().querySelector<HTMLInputElement>(`input[aria-label="سعر ${name}"]`),
    `price ${name}`,
  );
const currencyOf = (name: string) =>
  must(dialog().querySelector<HTMLElement>(`[aria-label="عملة ${name}"]`), `currency ${name}`);
const tick = async (name: string) => {
  const box = [...dialog().querySelectorAll<HTMLElement>('[role="checkbox"]')].find(
    (c) => c.closest('label')?.textContent.startsWith(name) === true,
  );
  await click(must(box, `checkbox ${name}`));
};
const press = async (root: ParentNode, name: string) => {
  await click(buttonNamed(root, name));
  await flush(60);
};
const openRow = async (root: HTMLElement, name: string) => {
  await click(rowOf(root, name));
  await flush(60);
};

const pathOf = (id: string) => `/billing/services/${id}`;

describe('the treatments', () => {
  it('stand first, each with its sign, what it is counted by, its price and its consent', async () => {
    const api = dentalApi();
    const root = await openPage(api, SERVICES);
    expect(bodiesOf(api, SEARCH)).toContainEqual({ active: 'all', dental: true, limit: 100 });
    expect(rows(root)).toHaveLength(LIST.length);
    const crown = rowOf(root, ZIRCONIA.name).textContent;
    expect(crown).toContain('تاج · زيركون');
    expect(crown).toContain('الوحدة');
    expect(crown).toContain('120 دولار');
    expect(crown).toContain('لا تلزم');
    expect(rowOf(root, ROOT_MOLAR.name).textContent).toContain('سحب عصب');
    expect(rowOf(root, BRIDGE.name).textContent).toContain('جسر · زيركون');
    expect(rowOf(root, WHITENING.name).textContent).toContain('لا علامة على المخطط');
  });

  it('say which have no price, and that no plan takes them', async () => {
    const root = await openPage(dentalApi(), SERVICES);
    expect(root.textContent).toContain('علاجان بلا سعر');
    expect(root.textContent).toContain('لا يدخل علاج خطة قبل أن يُسعَّر.');
    expect(rowOf(root, CLEANING.name).textContent).toContain('بلا سعر');
  });

  it('leave the whole price list one press away', async () => {
    const root = await openPage(dentalApi(), SERVICES);
    await click(radioNamed(root, 'كل الخدمات'));
    await flush(60);
    expect(rowOf(root, 'كشف عام')).toBeTruthy();
    await press(root, 'خدمة جديدة');
    expect(root.querySelector('[data-testid="service-form"]')).not.toBeNull();
  });

  it('start from the ready list when there are none', async () => {
    const api = dentalApi([]);
    const root = await openPage(api, SERVICES);
    const empty = must(
      [...root.querySelectorAll('*')].find((e) => e.textContent === 'لا علاجات أسنان بعد'),
      'the empty state',
    );
    expect(empty).toBeTruthy();
    await press(root, 'اختر من قائمة شفاء');
    expect(dialog().textContent).toContain(FILLING_ONE.name);
  });

  it('say that they could not be read, and read them again', async () => {
    const api = dentalApi();
    const answer = must(api.answers[`/api${SEARCH}`]);
    let down = true;
    api.answers[`/api${SEARCH}`] = (body, url) =>
      down ? errorAnswer(503, 'unavailable') : answer(body, url);
    const root = await openPage(api, SERVICES);
    expect(root.textContent).toContain('تعذّر فتح علاجات الأسنان');
    down = false;
    await press(root, 'إعادة المحاولة');
    expect(rows(root)).toHaveLength(LIST.length);
  });

  it('are only read offline', async () => {
    const root = await openPage(dentalApi(), SERVICES);
    back = await goOffline();
    await flush(30);
    expect(hasButton(root, 'اختر من قائمة شفاء')).toBe(false);
    expect(hasButton(root, 'ضع الأسعار')).toBe(false);
    await openRow(root, ZIRCONIA.name);
    expect(isOpen()).toBe(false);
  });

  it('are not there for a clinic without the dental chart', async () => {
    const api = setupApi();
    const root = await openPage(api, SERVICES);
    expect(root.textContent).not.toContain('علاجات الأسنان');
    expect(bodiesOf(api, SEARCH).every((b) => !('dental' in (b as object)))).toBe(true);
  });
});

describe('the ready list', () => {
  it('offers what the clinic does not have, by name or by group', async () => {
    const root = await openPage(dentalApi(), SERVICES);
    await press(root, 'اختر من قائمة شفاء');
    expect(dialog().textContent).not.toContain(ZIRCONIA.name);
    expect(dialog().textContent).toContain('حشوة أملغم');
    await type(field(dialog(), 'بحث'), 'الأشعة');
    await flush(30);
    expect(dialog().textContent).toContain('صورة بانورامية');
    expect(dialog().textContent).not.toContain('حشوة أملغم');
  });

  it('takes several at once, with a price or without one', async () => {
    const api = dentalApi();
    const root = await openPage(api, SERVICES);
    await press(root, 'اختر من قائمة شفاء');
    await tick('حشوة أملغم');
    await tick('قلع بسيط');
    await type(priceOf('حشوة أملغم'), '18.5');
    expect(dialog().textContent).toContain('علاج واحد بلا سعر: يُضاف ولا يدخل خطة حتى تسعّره.');
    await press(dialog(), 'أضف إلى قائمتي (2)');
    expect(bodiesOf(api, PICK)).toEqual([
      {
        commandId: expect.any(String) as string,
        picks: [
          { readyKey: 'filling_amalgam', price: '1850', currency: 'USD' },
          { readyKey: 'extraction', price: null, currency: 'USD' },
        ],
      },
    ]);
    expect(isOpen()).toBe(false);
    expect(said()).toContain('أُضيف علاجان');
  });

  it('sends the same command again after a lost answer', async () => {
    const api = dentalApi();
    const root = await openPage(api, SERVICES);
    await press(root, 'اختر من قائمة شفاء');
    await tick('قلع بسيط');
    const answer = must(api.answers[`/api${PICK}`]);
    api.answers[`/api${PICK}`] = () => Promise.reject(new TypeError('lost'));
    await press(dialog(), 'أضف إلى قائمتي (1)');
    expect(dialog().textContent).toContain('لم يصل الحفظ');
    api.answers[`/api${PICK}`] = answer;
    await press(dialog(), 'أضف إلى قائمتي (1)');
    const [first, second] = bodiesOf(api, PICK);
    expect(second).toEqual(first);
    expect(isOpen()).toBe(false);
  });

  it('names the one whose name another service has', async () => {
    const api = dentalApi();
    api.answers[`/api${PICK}`] = () =>
      errorAnswer(409, 'name_taken', { readyKey: 'extraction', serviceId: FILLING_ONE.id });
    const root = await openPage(api, SERVICES);
    await press(root, 'اختر من قائمة شفاء');
    await tick('قلع بسيط');
    await press(dialog(), 'أضف إلى قائمتي (1)');
    expect(dialog().textContent).toContain('«قلع بسيط» في قائمتك باسمه من قبل');
  });

  it('is asked for once a dialog', async () => {
    const api = dentalApi();
    const root = await openPage(api, SERVICES);
    expect(api.requested.some((r) => r.includes(READY_LIST))).toBe(false);
    await press(root, 'اختر من قائمة شفاء');
    expect(api.requested.filter((r) => r.includes(READY_LIST))).toHaveLength(1);
  });
});

describe('many prices at once', () => {
  it('puts those without one first, and sends what changed only', async () => {
    const api = dentalApi();
    const root = await openPage(api, SERVICES);
    await press(root, 'ضع الأسعار');
    const names = [...dialog().querySelectorAll('li b')].map((b) => b.textContent);
    expect(names.slice(0, 2)).toEqual([CLEANING.name, WHITENING.name]);
    await type(priceOf(CLEANING.name), '300');
    await click(radioNamed(currencyOf(CLEANING.name), 'ل.س'));
    await type(priceOf(ZIRCONIA.name), '130');
    await press(dialog(), 'احفظ الأسعار');
    expect(bodiesOf(api, PRICES)).toEqual([
      {
        commandId: expect.any(String) as string,
        rows: [
          { id: CLEANING.id, expectVersion: 3, price: '30000', currency: 'SYP' },
          { id: ZIRCONIA.id, expectVersion: 3, price: '13000', currency: 'USD' },
        ],
      },
    ]);
    expect(said()).toContain('حُفظ سعران');
  });

  it('saves nothing of them when one was changed before, and reads them again', async () => {
    const api = dentalApi();
    api.answers[`/api${PRICES}`] = () => errorAnswer(409, 'stale', { serviceIds: [CLEANING.id] });
    const root = await openPage(api, SERVICES);
    await press(root, 'ضع الأسعار');
    await type(priceOf(CLEANING.name), '30');
    await press(dialog(), 'احفظ الأسعار');
    expect(dialog().textContent).toContain('ولم يُحفظ شيء من أسعارك');
    const reads = bodiesOf(api, SEARCH).length;
    await press(dialog(), 'إعادة التحميل');
    expect(isOpen()).toBe(false);
    expect(bodiesOf(api, SEARCH).length).toBeGreaterThan(reads);
  });
});

describe('one treatment', () => {
  it('changes its price alone, and says what was accepted keeps its own', async () => {
    const api = dentalApi();
    const root = await openPage(api, SERVICES);
    await openRow(root, ZIRCONIA.name);
    expect(dialog().textContent).toContain('ما قُبل يبقى على سعره');
    await type(field(dialog(), 'السعر'), '135');
    await press(dialog(), 'احفظ');
    expect(bodiesOf(api, pathOf(ZIRCONIA.id))).toEqual([{ expectVersion: 3, price: '13500' }]);
    expect(said()).toContain('حُفظ العلاج.');
  });

  it('has another price in one branch', async () => {
    const api = dentalApi();
    const root = await openPage(api, SERVICES);
    await openRow(root, ZIRCONIA.name);
    await chooseOption(dialog(), 'لأي فرع هذا السعر؟', AZAZ_NAME);
    await type(field(dialog(), 'السعر'), '110');
    await press(dialog(), 'احفظ');
    expect(bodiesOf(api, pathOf(ZIRCONIA.id))).toEqual([
      {
        expectVersion: 3,
        branchPrices: [{ branchId: AZAZ, price: { currency: 'USD', minor: '11000' } }],
      },
    ]);
  });

  it('changes what it is on the teeth', async () => {
    const api = dentalApi();
    const root = await openPage(api, SERVICES);
    await openRow(root, WHITENING.name);
    await type(field(dialog(), 'ما يقرؤه المريض'), 'تبييض الأسنان في العيادة');
    await chooseOption(dialog(), 'الموافقة التي يحتاجها', 'عامة');
    await press(dialog(), 'احفظ');
    const [body] = bodiesOf(api, pathOf(WHITENING.id)) as [{ dental: object }];
    expect(body).toMatchObject({
      expectVersion: 3,
      dental: { plain: 'تبييض الأسنان في العيادة', consentKind: 'general', fits: [] },
    });
    expect(body.dental).not.toHaveProperty('readyKey');
  });

  it('is not saved without what the patient reads', async () => {
    const api = dentalApi();
    const root = await openPage(api, SERVICES);
    await openRow(root, ZIRCONIA.name);
    await type(field(dialog(), 'ما يقرؤه المريض'), ' ');
    await press(dialog(), 'احفظ');
    expect(dialog().textContent).toContain('اكتب ما يقرؤه المريض.');
    expect(bodiesOf(api, pathOf(ZIRCONIA.id))).toEqual([]);
  });

  it('changed by a colleague before is read again', async () => {
    const api = dentalApi();
    api.answers[`/api${pathOf(ZIRCONIA.id)}`] = () => errorAnswer(409, 'stale');
    const root = await openPage(api, SERVICES);
    await openRow(root, ZIRCONIA.name);
    await type(field(dialog(), 'السعر'), '135');
    await press(dialog(), 'احفظ');
    expect(dialog().textContent).toContain('تغيّر هذا العلاج قبل أن تحفظ');
    await press(dialog(), 'إعادة التحميل');
    expect(isOpen()).toBe(false);
  });

  it('of the clinic’s own is a service, then its details; the details alone are sent again', async () => {
    const api = dentalApi();
    const made = service(9, { name: 'ترميم حافة', version: 1 });
    api.answers['/api/billing/services'] = () => json(201, { ...made, moved: [] });
    let lost = true;
    api.answers[`/api${pathOf(made.id)}`] = () => {
      if (lost) return Promise.reject(new TypeError('lost'));
      return json(200, { ...made, moved: [] });
    };
    const root = await openPage(api, SERVICES);
    await press(root, 'خدمة جديدة');
    await type(field(dialog(), 'اسم العلاج'), 'ترميم حافة');
    await type(field(dialog(), 'السعر'), '40');
    await chooseOption(dialog(), 'العلامة على المخطط', 'حشوة · كومبوزيت');
    await press(dialog(), 'احفظ');
    expect(dialog().textContent).toContain('ولم تُحفظ تفاصيل الأسنان بعد');
    lost = false;
    await press(dialog(), 'احفظ');
    expect(bodiesOf(api, '/billing/services')).toHaveLength(1);
    const sent = bodiesOf(api, pathOf(made.id));
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatchObject({
      dental: {
        plain: 'ترميم حافة',
        per: 'tooth',
        fits: [{ item: 'filling', details: ['composite'] }],
      },
    });
    expect(isOpen()).toBe(false);
  });
});

it('a price is not carried to another currency', async () => {
  const api = dentalApi();
  const root = await openPage(api, SERVICES);
  await press(root, 'ضع الأسعار');
  await click(radioNamed(currencyOf(ZIRCONIA.name), 'ل.س'));
  expect(priceOf(ZIRCONIA.name).value).toBe('');
  expect(dialog().textContent).toContain('تتغير العملة لكل الفروع');
  await click(radioNamed(currencyOf(ZIRCONIA.name), 'دولار'));
  expect(priceOf(ZIRCONIA.name).value).toBe('120');
  expect(dialog().textContent).not.toContain('تتغير العملة لكل الفروع');
});

describe('the billing settings', () => {
  const saved = (root: HTMLElement) => press(root, 'حفظ');

  it('hold how long an offer usually stands', async () => {
    const api = dentalApi();
    const root = await openPage(api, SETTINGS);
    const days = field(root, 'مدة عرض خطة العلاج المعتادة');
    expect(days.value).toBe('30');
    await type(days, '45');
    await saved(root);
    expect(bodiesOf(api, SETTINGS).at(-1)).toEqual({ expectVersion: 4, offerDays: 45 });
  });

  it('do not ask it of a clinic without the dental chart', async () => {
    const root = await openPage(setupApi(), SETTINGS);
    expect(root.textContent).not.toContain('مدة عرض خطة العلاج');
  });

  it('name the plans that hold a currency', async () => {
    const api = dentalApi();
    api.answers['/api/billing/settings'] = (body) =>
      body === undefined
        ? json(
            200,
            settings({ branches: [{ branchId: AZAZ, enabled: ['TRY', 'USD'], lockedOn: [] }] }),
          )
        : errorAnswer(409, 'currency_in_use', {
            plans: [
              {
                planId: ZIRCONIA.id,
                planName: 'علاج الفك السفلي',
                fileNumber: 10233,
                currency: 'TRY',
              },
            ],
          });
    const root = await openPage(api, SETTINGS);
    const off = [...root.querySelectorAll<HTMLElement>('[role="switch"]')].find(
      (s) => s.closest('label')?.textContent.includes('تركي') === true,
    );
    await click(must(off, 'the lira'));
    await saved(root);
    expect(root.textContent).toContain('«علاج الفك السفلي» في ملف 10233');
  });
});
