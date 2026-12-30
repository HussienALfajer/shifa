// Slice B-02-03, «الخطط» in the visit and on the chart (spec B-02a criteria 3–9; design/screens/dental-plans/
// none, make, make-held, draft, add, add-outside, discount, discount-limit, several, read, no-prices): a
// plan is made of what is planned on the teeth, priced, ordered and discounted, on a server that works
// its sums out.
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { chooseOption } from './a04-book-support.tsx';
import { goOffline } from './a04s-support.ts';
import { closePage, dialog, hasButton, noDialog, one, openPage, toasts } from './a05d-support.ts';
import { callsTo, VISIT_PAGE } from './a07-visit-support.ts';
import { FakeMouth, nextId, pressIn } from './b01-teeth-support.ts';
import { COLLEAGUE, FakePlans, ME } from './b02-plans-server.ts';
import {
  act,
  BRIDGE,
  boxIn,
  CANAL,
  CHART_PLANS_API,
  chartApi,
  FILLING,
  goTo,
  has,
  IMPLANT,
  lastBody,
  METAL,
  menuItem,
  openChartPlans,
  openPlans,
  PLANS_API,
  planApi,
  plannedMouth,
  plans,
  plansApi,
  plansOn,
  row,
  rows,
  sums,
  TREATMENTS,
  WHITENING,
  withChoice,
  withPlan,
  words,
  ZIRCONIA,
} from './b02-plans-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer } from './support.ts';

let online: (() => Promise<void>) | undefined;
afterEach(async () => {
  await online?.();
  online = undefined;
  await closePage();
});

const press = (name: string) => pressIn(plans(), name);
const inDialog = async (name: string) => {
  await pressIn(dialog(), name);
  await flush(80);
};
const saved = (server: FakePlans) => planApi(server.first.id);
const stateOf = (name: string) => row(name).dataset['state'];
const names = () => rows().map((r) => r.querySelector('b')?.textContent);

describe('opening «الخطط»', () => {
  it('is read once, when it is first opened, whatever tab is in front afterwards', async () => {
    const api = await openPlans(withPlan(plansOn()));
    await goTo('الأسنان');
    await goTo('الخطط');
    expect(callsTo(api, `GET ${PLANS_API}`)).toBe(1);
    expect(words()).toContain('خطة العلاج');
    expect(one('[data-testid="plan-state"]').textContent).toBe('مسودة');
    expect(words()).toContain(ME.name);
  });

  it('without a plan it says what is planned and starts one', async () => {
    await openPlans(plansOn());
    expect(words()).toContain('لا خطة علاج بعد');
    expect(words()).toContain('على الأسنان 5 علاجات مخطط لها');
    expect(has('خطة جديدة')).toBe(true);
  });

  it('says why it is closed, and tries again after a failure', async () => {
    const server = withPlan(plansOn());
    const api = chartApi(server);
    const real = must(api.answers[CHART_PLANS_API], 'the plans');
    api.answers[CHART_PLANS_API] = () => errorAnswer(403, 'forbidden');
    await openChartPlans(server, api);
    expect(document.body.textContent).toContain('لا يحق لك رؤية خطط العلاج');
    await closePage();
    api.answers[CHART_PLANS_API] = () => errorAnswer(500, 'internal');
    await openChartPlans(server, api);
    expect(document.body.textContent).toContain('تعذّر فتح الخطط');
    api.answers[CHART_PLANS_API] = real;
    await click(one('[data-testid="plans"] button'));
    await flush(80);
    expect(words()).toContain('خطة العلاج');
  });

  it('is on the chart too, without a visit', async () => {
    await openChartPlans(withPlan(plansOn()));
    expect(names()).toEqual([FILLING.name, CANAL.name, ZIRCONIA.name]);
    expect(has('قدّم العرض للمريض')).toBe(true);
  });
});

describe('making a plan', () => {
  it('takes the records that are ticked, each with the treatment that fits', async () => {
    const server = plansOn();
    const api = await openPlans(server);
    await press('خطة جديدة');
    expect(field(dialog(), 'اسم الخطة').value).toBe('خطة العلاج');
    // The crown says no material: the dentist picks, of what is priced.
    expect(dialog().textContent).toContain('لم يُسجَّل نوع تاج على السن');
    await click(boxIn(dialog(), METAL.name, 'radio'));
    await click(boxIn(dialog(), FILLING.name));
    await inDialog('أنشئ الخطة (4)');
    expect(noDialog()).toBe(true);
    expect(lastBody(api, PLANS_API)).toMatchObject({ name: 'خطة العلاج' });
    expect(names()).toContain(METAL.name);
    expect(names()).not.toContain(FILLING.name);
  });

  it('two ways to fill one gap become choices, of which one counts', async () => {
    const server = plansOn();
    const api = await openPlans(server);
    await press('خطة جديدة');
    for (const t of [FILLING, CANAL]) await click(boxIn(dialog(), t.name));
    await click(boxIn(dialog(), 'تاج'));
    expect(dialog().textContent).toContain('حلّان بديلان للمكان نفسه');
    await inDialog('أنشئ الخطة (2)');
    const { items } = lastBody(api, saved(server)) as {
      items: { choice: { recommended: boolean } | null }[];
    };
    expect(items.map((i) => i.choice?.recommended).toSorted()).toEqual([false, true]);
    expect(words()).toContain('يختار المريض واحدًا');
    expect(row(BRIDGE.name).textContent).toContain('35 إلى 37');
    expect(row(BRIDGE.name).textContent).toContain('3 وحدات × 120 دولار');
  });

  it('says what has no price, and what another plan holds', async () => {
    const server = new FakePlans(plannedMouth(), [CANAL]);
    withPlan(server, { name: 'خطة قديمة', only: [CANAL] });
    await openPlans(server);
    await press('خطة أخرى');
    expect(dialog().textContent).toContain('في «خطة قديمة»');
    expect(dialog().textContent).toContain('لا علاج مسعّر لهذا');
    expect(field(dialog(), 'اسم الخطة').value).toBe('');
    await type(field(dialog(), 'اسم الخطة'), 'تجميل');
    await inDialog('أنشئها وأضف من القائمة');
    expect(server.kept.map((p) => p.name)).toEqual(['تجميل', 'خطة قديمة']);
    expect(words()).toContain('لا علاج في هذه الخطة بعد');
    await press('خطط المريض (2)');
    await pressIn(dialog(), 'افتحها');
    expect(names()).toEqual([CANAL.name]);
  });

  it('after a lost answer the same plan is made, not a second', async () => {
    const server = plansOn();
    const api = await openPlans(server);
    const real = api.answers[PLANS_API];
    let lose = true;
    api.answers[PLANS_API] = (body, url) => {
      const answer = real?.(body, url);
      if (body === undefined || !lose) return answer ?? errorAnswer(500, 'internal');
      lose = false;
      throw new TypeError('no network');
    };
    await press('خطة جديدة');
    await inDialog('أنشئ الخطة (5)');
    expect(dialog().textContent).toContain('لم يُحفظ');
    await inDialog('أنشئ الخطة (5)');
    expect(noDialog()).toBe(true);
    expect(server.kept).toHaveLength(1);
  });
});

describe('writing a draft', () => {
  it('has one total for each currency, never one of two', async () => {
    const server = withPlan(plansOn());
    await openPlans(server);
    await press('أضف علاجًا');
    await chooseOption(dialog(), 'العلاج', WHITENING.name);
    await inDialog('أضفه');
    expect(sums()).toContain('235 دولار');
    expect(sums()).toContain('1,600 ل.ت');
    expect(row(WHITENING.name).textContent).toContain('أُضيف من القائمة');
  });

  it('a discount is said before it is saved, and shown with the price before it', async () => {
    const server = withPlan(plansOn());
    const api = await openPlans(server);
    await act(CANAL.name, 'حسم على هذا العلاج');
    await type(field(dialog(), 'الحسم'), '10');
    expect(dialog().textContent).toContain('81 دولار');
    await inDialog('احفظ الحسم');
    expect(lastBody(api, saved(server))).toMatchObject({ discountReasonCode: null });
    expect(row(CANAL.name).textContent).toContain('90 دولار');
    expect(row(CANAL.name).textContent).toContain('81 دولار');
    expect(row(CANAL.name).textContent).toContain('حسم 10%');
    expect(sums()).toContain('226 دولار');
    await act(CANAL.name, 'حسم على هذا العلاج');
    await inDialog('أزل الحسم');
    expect(sums()).toContain('235 دولار');
  });

  it('above the clinic’s limit it is refused with the most that is allowed', async () => {
    const server = withPlan(plansOn());
    await openPlans(server);
    await act(CANAL.name, 'حسم على هذا العلاج');
    await type(field(dialog(), 'الحسم'), '25');
    expect(dialog().textContent).toContain('حد الحسم المسموح لك 10%');
    expect(dialog().textContent).toContain('9 دولار');
    const save = [...dialog().querySelectorAll('button')].find(
      (b) => b.textContent.trim() === 'احفظ الحسم',
    );
    expect(save?.disabled).toBe(true);
  });

  it('who may go above it says why', async () => {
    const server = withPlan(plansOn());
    server.above = true;
    const api = await openPlans(server);
    await act(CANAL.name, 'حسم على هذا العلاج');
    await type(field(dialog(), 'الحسم'), '25');
    await chooseOption(dialog(), 'السبب', 'حالة إنسانية');
    await inDialog('احفظ الحسم');
    expect(lastBody(api, saved(server))).toMatchObject({ discountReasonCode: 'humanitarian' });
    expect(row(CANAL.name).textContent).toContain('67.5');
  });

  it('a discount on the total is shared over the treatments', async () => {
    const server = withPlan(plansOn());
    const api = await openPlans(server);
    await press('حسم على المجموع');
    await pressIn(dialog(), 'مبلغ');
    await type(field(dialog(), 'الحسم'), '15');
    expect(dialog().textContent).toContain('220 دولار');
    await inDialog('احفظ الحسم');
    expect(lastBody(api, saved(server))).toMatchObject({
      totalDiscounts: [{ currency: 'USD', kind: 'amount', value: '1500' }],
    });
    expect(sums()).toContain('220 دولار');
    expect(sums()).toContain('منه حسم على المجموع: 15 دولار');
  });

  it('a treatment moves to a phase of its own, and back', async () => {
    const server = withPlan(plansOn());
    await openPlans(server);
    expect(words()).toContain('المرحلة الأولى');
    expect(words()).not.toContain('المرحلة الثانية');
    await act(ZIRCONIA.name, 'انقله إلى المرحلة التالية');
    expect(words()).toContain('المرحلة الثانية');
    await act(ZIRCONIA.name, 'انقله إلى المرحلة السابقة');
    expect(words()).not.toContain('المرحلة الثانية');
  });

  it('one taken out comes back by «تراجع»', async () => {
    const server = withPlan(plansOn());
    await openPlans(server);
    await act(CANAL.name, 'أخرجه من الخطة');
    expect(names()).toEqual([FILLING.name, ZIRCONIA.name]);
    expect(toasts()).toContain(`أُخرج ${CANAL.name} من الخطة`);
    await pressIn(document, 'تراجع');
    await flush(80);
    expect(names()).toEqual([FILLING.name, CANAL.name, ZIRCONIA.name]);
  });

  it('another way is added beside a treatment, and may be the recommended one', async () => {
    const server = withPlan(plansOn());
    await openPlans(server);
    await act(ZIRCONIA.name, 'أضف بديلًا عنه');
    await chooseOption(dialog(), 'العلاج', METAL.name);
    await inDialog('أضف البديل');
    expect(sums()).toContain('235 دولار');
    await act(METAL.name, 'اجعله الخيار المقترح');
    expect(sums()).toContain('165 دولار');
    expect(row(METAL.name).textContent).toContain('الخيار المقترح');
  });

  it('a treatment for a tooth is planned on the tooth first, in the visit', async () => {
    const server = withPlan(plansOn());
    const api = await openPlans(server);
    await press('أضف علاجًا');
    await chooseOption(dialog(), 'العلاج', CANAL.name);
    await type(field(dialog(), 'رقم السن'), '36');
    expect(dialog().textContent).toContain('هذا العلاج لا يناسب');
    await type(field(dialog(), 'رقم السن'), '99');
    expect(dialog().textContent).toContain('لا سن بهذا الرقم');
    await type(field(dialog(), 'رقم السن'), '16');
    await inDialog('أضفه');
    await flush(120);
    expect(server.mouth.standing()).toContain('16 root_canal planned');
    const { items } = lastBody(api, saved(server)) as { items: { recordIds: string[] }[] };
    expect(items.at(-1)?.recordIds).toEqual([server.mouth.idOf('root_canal', 16)]);
    expect(rows()).toHaveLength(4);
  });

  it('the bridge that may stand for an implant is planned over its gap', async () => {
    const mouth = new FakeMouth().add('missing', 36).add('implant', 36, { status: 'planned' });
    const server = withPlan(plansOn(mouth), { only: [IMPLANT] });
    await openPlans(server);
    await act(IMPLANT.name, 'أضف بديلًا عنه');
    await chooseOption(dialog(), 'العلاج', BRIDGE.name);
    await type(field(dialog(), 'من السن'), '35');
    await type(field(dialog(), 'إلى السن'), '37');
    expect(dialog().textContent).toContain('360 دولار');
    await inDialog('أضف البديل');
    await flush(120);
    expect(mouth.standing()).toEqual(
      expect.arrayContaining(['35 bridge planned', '36 bridge planned', '36 implant planned']),
    );
    expect(sums()).toContain('450 دولار');
    expect(words()).toContain('حلول للمكان نفسه');
  });

  it('outside a visit it takes what is planned, and no new tooth', async () => {
    const server = withPlan(plansOn(), { only: [CANAL] });
    await openChartPlans(server);
    await press('أضف علاجًا');
    await chooseOption(dialog(), 'العلاج', FILLING.name);
    expect(dialog().textContent).toContain('مخطط له على الأسنان، وليس في خطة');
    await click(boxIn(dialog(), '26', 'radio'));
    await inDialog('أضفه');
    expect(names()).toEqual([CANAL.name, FILLING.name]);
    await press('أضف علاجًا');
    await chooseOption(dialog(), 'العلاج', FILLING.name);
    expect(dialog().textContent).toContain('هذا العلاج على سن، ويُسجَّل في زيارة');
  });

  it('what another device changed is not overwritten: the change is named, to be made again', async () => {
    const server = withPlan(plansOn());
    await openPlans(server);
    const { id, version } = server.first;
    const kept = server.view(server.first);
    server.save(id, {
      ...{ commandId: nextId(), expectVersion: version, name: 'خطة معدّلة' },
      phases: [{ name: null, was: null }],
      items: kept.items.map(({ id: item, serviceId, recordIds }) => ({
        ...{ id: item, serviceId, recordIds, phase: 0, discount: null, choice: null },
      })),
      ...{ totalDiscounts: [], discountReasonCode: null },
    });
    await act(CANAL.name, 'أخرجه من الخطة');
    expect(words()).toContain('تغيّرت هذه الخطة على جهاز آخر');
    expect(words()).toContain(`إخراج ${CANAL.name}`);
    expect(has('قدّم العرض للمريض')).toBe(false);
    await press('افتح النسخة الأحدث');
    await flush(80);
    expect(words()).toContain('خطة معدّلة');
    expect(names()).toHaveLength(3);
  });

  it('nothing is written without a connection, and what was read stays', async () => {
    const server = withPlan(plansOn());
    await openPlans(server);
    online = await goOffline();
    await flush(20);
    expect(words()).toContain('لا اتصال بالشبكة');
    expect(names()).toHaveLength(3);
    const offer = [...plans().querySelectorAll('button')].find(
      (b) => b.textContent.trim() === 'قدّم العرض للمريض',
    );
    expect(offer?.disabled).toBe(true);
  });
});

describe('who reads and does not write', () => {
  it('another dentist’s plan is only read, and may be taken over', async () => {
    const server = plansOn();
    server.me = COLLEAGUE;
    withPlan(server);
    server.me = ME;
    server.first.dentist = { ...COLLEAGUE, active: false };
    await openPlans(server);
    expect(words()).toContain(`لم يعد ${COLLEAGUE.name} طبيب أسنان في العيادة`);
    expect(has('أضف علاجًا')).toBe(false);
    await press('تولَّ الخطة');
    await flush(80);
    expect(server.first.dentist).toEqual(ME);
    expect(has('أضف علاجًا')).toBe(true);
  });

  it('who sees no prices sees no amount at all', async () => {
    const server = withPlan(plansOn()).offered();
    server.prices = false;
    server.writes = false;
    server.answersToo = false;
    const api = await openPlans(server);
    expect(names()).toHaveLength(3);
    expect(words()).toContain('لا ترى الأسعار');
    expect(words()).toContain('للقراءة فقط');
    expect(words()).not.toMatch(/دولار|ل\.س|ل\.ت|حسم/);
    expect(plans().querySelectorAll('button[aria-label^="خيارات"]')).toHaveLength(0);
    expect(api.calls.filter((c) => c.includes('/billing/'))).toEqual([]);
  });

  it('a clinic without the pack reads its plans', async () => {
    const server = withPlan(plansOn()).offered();
    server.pack = false;
    server.writes = false;
    await openChartPlans(server);
    expect(document.body.textContent).toContain('خطط العلاج ليست في اشتراك العيادة الآن');
    expect(names()).toHaveLength(3);
    expect(has('اطبع العرض')).toBe(true);
    expect(has('خطة أخرى')).toBe(false);
  });

  it('a visit without teeth has no «الخطط»', async () => {
    const server = plansOn();
    await openPage(plansApi(server, { teeth: null }), VISIT_PAGE);
    expect([...document.querySelectorAll('[role="tab"]')]).toHaveLength(0);
  });
});

describe('the choices of a place', () => {
  it('one refused by the patient beside the one they took is struck out', async () => {
    const server = withChoice(plansOn()).offered();
    server.answered({ [BRIDGE.name]: 'yes' });
    await openPlans(server);
    expect(stateOf(BRIDGE.name)).toBe('accepted');
    expect(stateOf(IMPLANT.name)).toBe('declined');
    expect(words()).toContain('يُحسب في المجموع ما اختاره');
  });

  it('at most three stand for one place', async () => {
    const server = withChoice(plansOn());
    server.treatments = TREATMENTS;
    await openPlans(server);
    await act(IMPLANT.name, 'أضف بديلًا عنه');
    await chooseOption(dialog(), 'العلاج', WHITENING.name);
    await inDialog('أضف البديل');
    await click(one('button[aria-label^="خيارات"]', row(IMPLANT.name)));
    await flush(40);
    expect(menuItem('أضف بديلًا عنه').getAttribute('aria-disabled')).toBe('true');
    expect(hasButton(plans(), 'أضف علاجًا')).toBe(true);
  });
});
