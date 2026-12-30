// Slice B-02-03, from the offer to the last treatment (spec B-02a criteria 9–18; design/screens/dental-plans/
// offer, offered, answer, answer-minor, paper, accepted, part, expired, impossible, declined, completed,
// stopped, left, stop-light): what the patient is asked, how they said it, and what holds afterwards.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addDays } from '../src/appointments/time.ts';
import { chooseOption, radioNamed } from './a04-book-support.tsx';
import { TODAY } from './a04s-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  toasts,
} from './a05d-support.ts';
import { callsTo, visit } from './a07-visit-support.ts';
import { HEAD, printer } from './a08-documents-support.ts';
import { pressIn, pressTooth, recordRow } from './b01-teeth-support.ts';
import {
  act,
  answersApi,
  BRIDGE,
  boxIn,
  CANAL,
  FILLING,
  goTo,
  has,
  IMPLANT,
  lastBody,
  openChartPlans,
  openPlans,
  PLANS_API,
  PRINTS_API,
  planApi,
  plans,
  plansApi,
  plansOn,
  row,
  rows,
  sign,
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

let tray: ReturnType<typeof printer>;
beforeEach(() => {
  tray = printer();
});
afterEach(async () => {
  tray.restore();
  await closePage();
});

const press = async (name: string) => {
  await pressIn(plans(), name);
  await flush(80);
};
const inDialog = async (name: string) => {
  await pressIn(dialog(), name);
  await flush(80);
};
const offBy = (name: string) => buttonNamed(dialog(), name).disabled;
const stateOf = (name: string) => row(name).dataset['state'];
const badge = () => one('[data-testid="plan-state"]').textContent;
const offered = () => withPlan(plansOn()).offered();

describe('offering a plan', () => {
  it('sends the prices that were seen, and a day it ends on', async () => {
    const server = withPlan(plansOn());
    const api = await openPlans(server);
    await press('قدّم العرض للمريض');
    expect(dialog().textContent).toContain('235 دولار');
    expect(dialog().textContent).toContain('المدة المعتادة في العيادة 30 يومًا');
    await type(field(dialog(), 'صالح مدة'), '10');
    await inDialog('قدّم العرض');
    const body = lastBody(api, planApi(server.first.id, '/offer'));
    expect(body).toMatchObject({ validUntil: addDays(TODAY, 10) });
    expect((body['seen'] as { net: { minor: string } }[]).map((s) => s.net.minor)).toEqual([
      '2500',
      '9000',
      '12000',
    ]);
    expect(noDialog()).toBe(true);
    expect(badge()).toBe('معروضة');
    expect(sums()).toContain('العرض 2026-000318');
    expect(toasts()).toContain('قُدّم العرض 2026-000318');
    // The paper is what comes next to a patient who sits there.
    expect(has('سجّل رد المريض')).toBe(true);
    expect(plans().querySelectorAll('button[aria-label^="خيارات"]')).toHaveLength(0);
  });

  it('a day out of the range is not sent', async () => {
    await openPlans(withPlan(plansOn()));
    await press('قدّم العرض للمريض');
    await type(field(dialog(), 'صالح مدة'), '400');
    expect(dialog().textContent).toContain('بين 1 و365 يومًا');
    expect(offBy('قدّم العرض')).toBe(true);
  });

  it('a price that moved meanwhile is shown before anything is offered', async () => {
    const server = withPlan(plansOn());
    await openPlans(server);
    await press('قدّم العرض للمريض');
    server.treatments = TREATMENTS.map((t) =>
      t === CANAL ? { ...t, price: { currency: 'USD', minor: '9500' } } : t,
    );
    await inDialog('قدّم العرض');
    expect(dialog().textContent).toContain('تغيّر سعر قبل أن تقدّم العرض');
    expect(dialog().textContent).toContain('240 دولار');
    expect(server.first.offer).toBeNull();
    await inDialog('قدّم العرض');
    expect(badge()).toBe('معروضة');
  });

  it('a treatment whose tooth is gone is named, and nothing is offered', async () => {
    const server = withPlan(plansOn());
    await openPlans(server);
    await press('قدّم العرض للمريض');
    server.mouth.add('extracted', 26);
    await inDialog('قدّم العرض');
    expect(dialog().textContent).toContain('تغيّرت حال علاج في الخطة على المخطط');
    expect(dialog().textContent).toContain(FILLING.name);
    expect(server.first.offer).toBeNull();
  });

  it('is printed as it was offered, in colour or in grey', async () => {
    const server = offered();
    const api = await openPlans(server);
    await press('اطبع العرض');
    await inDialog('اطبع');
    expect(api.bodies[PRINTS_API]).toHaveLength(1);
    expect(tray.papers).toHaveLength(1);
    expect(tray.papers[0]).toContain(HEAD.number);
  });
});

describe('the patient’s answer', () => {
  it('part of a plan, signed on the screen', async () => {
    const server = offered();
    const api = await openPlans(server);
    await press('سجّل رد المريض');
    expect(hasButton(dialog(), 'علّم ما يقبله')).toBe(true);
    expect(offBy('علّم ما يقبله')).toBe(true);
    await click(boxIn(dialog(), CANAL.name));
    await click(boxIn(dialog(), FILLING.name));
    expect(dialog().textContent).toContain('115 دولار');
    expect(offBy('سجّل القبول (2)')).toBe(true);
    await sign(dialog());
    expect(offBy('سجّل القبول (2)')).toBe(false);
    await inDialog('سجّل القبول (2)');
    const body = lastBody(api, answersApi(server.first.id));
    expect(body).toMatchObject({ how: 'signed', offerNumber: '2026-000318', guardian: null });
    expect((body['items'] as { answer: string }[]).map((i) => i.answer).toSorted()).toEqual([
      'open',
      'yes',
      'yes',
    ]);
    expect(badge()).toBe('مقبولة جزئيًا');
    expect(stateOf(CANAL.name)).toBe('accepted');
    expect(stateOf(ZIRCONIA.name)).toBe('offered');
    expect(sums()).toContain('قبله المريض، بالدولار');
    expect(sums()).toContain('وينتظر رده 120 دولار');
    expect(sums()).toMatch(/سجّل .+ رد المريض، بتوقيعه/);
  });

  it('is signed again when it changed after the signature', async () => {
    await openPlans(offered());
    await press('سجّل رد المريض');
    await click(boxIn(dialog(), CANAL.name));
    await sign(dialog());
    expect(offBy('سجّل القبول (1)')).toBe(false);
    await click(boxIn(dialog(), FILLING.name));
    expect(offBy('سجّل القبول (2)')).toBe(true);
  });

  it('a signature too short to keep is told at once', async () => {
    await openPlans(offered());
    await press('سجّل رد المريض');
    await click(boxIn(dialog(), CANAL.name));
    await sign(dialog(), true);
    expect(offBy('سجّل القبول (1)')).toBe(true);
    expect(dialog().textContent).toContain('التوقيع أقصر من أن يُحفظ');
  });

  it('the whole of it, said aloud', async () => {
    const server = offered();
    const api = await openPlans(server);
    await press('سجّل رد المريض');
    await click(boxIn(dialog(), 'قبل الخطة كلها'));
    await pressIn(dialog(), 'أكّد شفهيًا');
    await inDialog('سجّل القبول (3)');
    expect(lastBody(api, answersApi(server.first.id))).toMatchObject({
      ...{ how: 'spoken', signature: null },
    });
    expect(badge()).toBe('مقبولة');
    expect(has('سجّل رد المريض')).toBe(true);
    expect(sums()).toContain('أسعار ما قُبل ثابتة حتى تنتهي الخطة');
  });

  it('one of the choices of a place, and not two', async () => {
    const server = withChoice(plansOn()).offered();
    const api = await openPlans(server);
    await press('سجّل رد المريض');
    expect(dialog().textContent).toContain('يختار واحدًا من هذه');
    await click(radioNamed(dialog(), BRIDGE.name));
    expect(dialog().textContent).toContain('360 دولار');
    await pressIn(dialog(), 'أكّد شفهيًا');
    await inDialog('سجّل القبول (1)');
    const items = lastBody(api, answersApi(server.first.id))['items'] as {
      id: string;
      answer: string;
    }[];
    const answerOf = (name: string) => items.find((i) => i.id === server.itemOf(name))?.answer;
    expect(answerOf(BRIDGE.name)).toBe('yes');
    expect(answerOf(IMPLANT.name)).not.toBe('yes');
    expect(stateOf(IMPLANT.name)).toBe('declined');
  });

  it('nothing of it: the plan is refused, without a signature', async () => {
    const server = offered();
    await openPlans(server);
    await press('سجّل رد المريض');
    await click(radioNamed(dialog(), 'رفض الخطة كلها'));
    await inDialog('سجّل الرفض');
    expect(badge()).toBe('مرفوضة');
    expect(rows().map((r) => r.dataset['state'])).toEqual(['declined', 'declined', 'declined']);
    expect(has('عدّل الخطة')).toBe(true);
  });

  it('a minor’s guardian answers, by name and relation', async () => {
    const server = offered();
    server.minor = true;
    const age = { years: 8, months: null, estimated: false };
    const api = plansApi(server, { patient: { ...visit().patient, age, ageBand: 'child' } });
    await openPlans(server, api);
    await press('سجّل رد المريض');
    await click(boxIn(dialog(), 'قبل الخطة كلها'));
    await pressIn(dialog(), 'أكّد شفهيًا');
    expect(offBy('سجّل القبول (3)')).toBe(true);
    await type(field(dialog(), 'اسم ولي الأمر'), 'ولي تجريبي');
    await chooseOption(dialog(), 'صلته بالمريض', 'الأم');
    await inDialog('سجّل القبول (3)');
    expect(lastBody(api, answersApi(server.first.id))).toMatchObject({
      guardian: { name: 'ولي تجريبي', relation: 'mother' },
    });
    expect(sums()).toContain('رد ولي تجريبي، الأم، شفهيًا');
  });

  it('another answer came first: nothing is overwritten', async () => {
    const server = offered();
    await openPlans(server);
    await press('سجّل رد المريض');
    await click(boxIn(dialog(), CANAL.name));
    await pressIn(dialog(), 'أكّد شفهيًا');
    server.answered({ [FILLING.name]: 'yes' });
    await inDialog('سجّل القبول (1)');
    expect(document.body.textContent).toContain('سُجّل رد آخر على هذا العرض قبلك');
    expect(stateOf(FILLING.name)).toBe('accepted');
    expect(stateOf(CANAL.name)).toBe('offered');
  });

  it('a lost answer is sent again as the same one', async () => {
    const server = offered();
    const api = plansApi(server);
    const path = answersApi(server.first.id);
    await openPlans(server, api);
    let lose = true;
    const fetch = api.fetch;
    api.fetch = async (request) => {
      const answer = await fetch(request);
      if (new URL(request.url).pathname !== path || !lose) return answer;
      lose = false;
      throw new TypeError('no network');
    };
    await press('سجّل رد المريض');
    await click(boxIn(dialog(), CANAL.name));
    await pressIn(dialog(), 'أكّد شفهيًا');
    await inDialog('سجّل القبول (1)');
    expect(noDialog()).toBe(false);
    await inDialog('سجّل القبول (1)');
    const sent = (api.bodies[path] ?? []) as { commandId: string }[];
    expect(sent).toHaveLength(2);
    expect(sent[0]?.commandId).toBe(sent[1]?.commandId);
    expect(server.first.answers).toHaveLength(1);
    expect(noDialog()).toBe(true);
  });

  it('when a signature cannot be kept now, it says what to do', async () => {
    const server = offered();
    const api = plansApi(server);
    api.answers[answersApi(server.first.id)] = () => errorAnswer(503, 'storage_unavailable');
    await openPlans(server, api);
    await press('سجّل رد المريض');
    await click(boxIn(dialog(), CANAL.name));
    await sign(dialog());
    await inDialog('سجّل القبول (1)');
    expect(dialog().textContent).toContain('تعذّر حفظ التوقيع الآن');
    // What was written stays, to be sent again.
    expect(boxIn(dialog(), CANAL.name).getAttribute('aria-checked')).toBe('true');
  });

  it('is told on a chart as well, by who may record it and not write the plan', async () => {
    const server = offered();
    server.writes = false;
    await openChartPlans(server);
    expect(has('سجّل رد المريض')).toBe(true);
    expect(has('عدّل الخطة')).toBe(false);
  });
});

describe('after the offer', () => {
  it('a change is a new offer; what was accepted keeps its price', async () => {
    const server = offered().answered({ [CANAL.name]: 'yes' });
    server.treatments = TREATMENTS.map((t) =>
      t === CANAL ? { ...t, price: { currency: 'USD', minor: '19000' } } : t,
    );
    const api = await openPlans(server);
    await press('عدّل الخطة');
    await press('أضف علاجًا');
    await chooseOption(dialog(), 'العلاج', WHITENING.name);
    await inDialog('أضفه');
    expect(words()).toContain('ولم تقدّم تعديلك للمريض بعد');
    expect(stateOf(CANAL.name)).toBe('accepted');
    expect(row(CANAL.name).querySelector('button')).toBeNull();
    await press('قدّم العرض الجديد');
    expect(dialog().textContent).toContain('ما قبله من قبل باقٍ كما هو');
    await inDialog('قدّم العرض');
    const seen = lastBody(api, planApi(server.first.id, '/offer'))['seen'] as { id: string }[];
    expect(seen.map((s) => s.id)).not.toContain(server.itemOf(CANAL.name));
    expect(sums()).toContain('العرض 2026-000319');
    expect(sums()).toContain('90 دولار');
    expect(stateOf(CANAL.name)).toBe('accepted');
  });

  it('a change that was not offered can be taken back', async () => {
    const server = offered();
    await openPlans(server);
    await press('عدّل الخطة');
    await act(CANAL.name, 'أخرجه من الخطة');
    expect(rows()).toHaveLength(2);
    await press('تراجع عن التعديل');
    expect(rows()).toHaveLength(3);
    expect(sums()).toContain('العرض 2026-000318');
    expect(server.first.draft).toBeNull();
  });

  it('what was refused is asked for again only by the dentist’s own hand', async () => {
    const server = offered().answered({ [CANAL.name]: 'no', [FILLING.name]: 'yes' });
    await openPlans(server);
    await press('عدّل الخطة');
    await act(CANAL.name, 'أعد عرضه على المريض');
    expect(stateOf(CANAL.name)).toBe('draft');
    expect(has('قدّم العرض الجديد')).toBe(true);
  });

  it('an offer whose days passed is offered anew at today’s prices', async () => {
    const server = withPlan(plansOn()).offered(undefined, { days: 40, valid: 30 });
    server.treatments = TREATMENTS.map((t) =>
      t === CANAL ? { ...t, price: { currency: 'USD', minor: '9500' } } : t,
    );
    await openPlans(server);
    expect(badge()).toBe('انتهى العرض');
    expect(words()).toContain('ولم يردّ المريض');
    expect(has('سجّل رد المريض')).toBe(false);
    await press('قدّم عرضًا جديدًا');
    expect(dialog().textContent).toContain('تغيّر سعر واحد منذ العرض السابق');
    expect(dialog().textContent).toContain('كانت 90 دولار، وصارت 95 دولار');
    await inDialog('قدّم العرض');
    expect(badge()).toBe('معروضة');
    expect(sums()).toContain('240 دولار');
  });

  it('what the tooth no longer allows leaves the total, and says why', async () => {
    const server = offered().answered({ [FILLING.name]: 'yes', [CANAL.name]: 'yes' });
    server.mouth.add('extracted', 26);
    await openPlans(server);
    expect(words()).toContain('لم يعد علاج في الخطة ممكنًا');
    expect(stateOf(FILLING.name)).toBe('impossible');
    expect(sums()).toContain('90 دولار');
  });

  it('a finished plan is only read and printed', async () => {
    const server = offered().answered({
      ...{ [FILLING.name]: 'yes', [CANAL.name]: 'yes', [ZIRCONIA.name]: 'yes' },
    });
    for (const t of [FILLING, CANAL, ZIRCONIA]) server.done(t.name);
    await openPlans(server);
    expect(badge()).toBe('مكتملة');
    expect(row(CANAL.name).textContent).toContain('أُنجز');
    expect(has('عدّل الخطة')).toBe(false);
    expect(has('أوقف الخطة')).toBe(false);
    expect(has('اطبع العرض')).toBe(true);
  });

  it('stops with a reason, and stays to be read', async () => {
    const server = offered().answered({ [CANAL.name]: 'yes' });
    const api = await openPlans(server);
    await press('أوقف الخطة');
    expect(offBy('أوقف الخطة')).toBe(true);
    await chooseOption(dialog(), 'السبب', 'سبب آخر');
    expect(offBy('أوقف الخطة')).toBe(true);
    await type(field(dialog(), 'اكتب السبب'), 'علاج في عيادة أخرى');
    await inDialog('أوقف الخطة');
    expect(lastBody(api, planApi(server.first.id, '/stop'))).toMatchObject({
      reason: 'علاج في عيادة أخرى',
    });
    expect(badge()).toBe('متوقفة');
    expect(sums()).toContain('علاج في عيادة أخرى');
    expect(has('أوقف الخطة')).toBe(false);
  });
});

describe('the teeth of a plan on the list of the teeth', () => {
  it('a planned treatment says which plan it is in', async () => {
    const server = withPlan(plansOn(), { name: 'خطة الشتاء', only: [CANAL] });
    const api = await openPlans(server);
    await goTo('الأسنان');
    await pressTooth(46);
    expect(recordRow('معالجة لبّية').textContent).toContain('في خطة «خطة الشتاء»');
    expect(recordRow('تاج').textContent).not.toContain('في خطة');
    // The plans that were read are what says it: the audited read is not made twice.
    expect(callsTo(api, `GET ${PLANS_API}`)).toBe(1);
  });
});
