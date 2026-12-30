// Slice B-02-05, a plan in the patient's app (spec B-02a criterion 16; design/screens/dental-plans/send,
// no-account, newer): nothing goes before it was looked at, what became of it, a new offer that does not go
// by itself, and taking it back.
import { afterEach, describe, expect, it } from 'vitest';
import { closePage, dialog, hasButton, noDialog, one, openPage, toasts } from './a05d-support.ts';
import { callsTo, signedVisit, VISIT_API, VISIT_PAGE } from './a07-visit-support.ts';
import { visitRelease } from './a11b-clinic-support.ts';
import { pressIn } from './b01-teeth-support.ts';
import { COLLEAGUE } from './b02-plans-server.ts';
import {
  CANAL,
  FILLING,
  goTo,
  inDialog,
  lastBody,
  openPlans,
  PLANS_API,
  planApi,
  plansApi,
  plansOn,
  press,
  seen,
  withChoice,
  withPlan,
  words,
} from './b02-plans-support.ts';
import { flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

const card = () => one('[data-testid="plan-in-app"]');
const said = () => seen(card().textContent);
const offered = () => withPlan(plansOn()).offered();
const EARLIER = '2026-12-02T15:40:00.000Z';

describe('sending a plan', () => {
  it('shows it first as the patient reads it, then sends the offer that was looked at', async () => {
    const server = offered();
    const api = await openPlans(server);
    const { id } = server.first;
    expect(said()).toContain('لم تُرسل. حين ترسلها يراها المريض بأسعارها');
    await press('أرسلها إلى المريض');
    const phone = seen(one('[role="group"][aria-label="كما يراها المريض"]').textContent);
    expect(dialog().textContent).toContain('لا يصله تشخيصك ولا ملاحظاتك.');
    // The patient's words first, the clinic's own name for it under them, as the app says them.
    expect(phone).toContain(server.view(server.first).items[1]?.plain);
    expect(phone).toContain(`السن 46 · سن تجريبي · ${CANAL.name}`);
    expect(phone).toContain('المرحلة الأولى');
    expect(phone).toContain('مجموع الخطة');
    expect(phone).toContain('235 دولار');
    expect(callsTo(api, `PUT ${planApi(id, '/release')}`)).toBe(0);
    await inDialog('أرسلها إلى المريض');
    expect(lastBody(api, planApi(id, '/release'))).toMatchObject({
      ...{ expectVersion: 0, offerNumber: '2026-000318' },
    });
    expect(noDialog()).toBe(true);
    expect(toasts()).toContain('أُرسلت الخطة إلى المريض');
    expect(said()).toContain('أُرسلت إلى المريض اليوم. لم يفتحها بعد.');
    expect(hasButton(card(), 'أرسلها إلى المريض')).toBe(false);
    // Its answer is enough: the plans, and the copy, are audited reads.
    expect(callsTo(api, `GET ${PLANS_API}`)).toBe(1);
    expect(callsTo(api, `GET ${planApi(id, '/release/preview')}`)).toBe(1);
  });

  it('is kept for a patient without an account, who may take the paper meanwhile', async () => {
    const server = offered();
    server.account = 'none';
    await openPlans(server);
    await press('أرسلها إلى المريض');
    expect(dialog().textContent).toContain('لم يربط المريض حسابًا بعد');
    expect(dialog().textContent).toContain('يمكنك طباعتها له الآن');
    await inDialog('احفظها للمريض');
    expect(said()).toContain('محفوظة. يراها المريض حين يربط حسابه بملفه.');
    expect(said()).toContain('بلا حساب');
  });

  it('shows the ways for one place together, the recommended one counted', async () => {
    await openPlans(withChoice(plansOn()).offered());
    await press('أرسلها إلى المريض');
    const phone = seen(dialog().textContent);
    expect(phone).toContain('لهذا المكان أكثر من حل.');
    expect(phone).toContain('يقترحه الطبيب');
    expect(phone).toContain('الأسنان 35، 36، 37');
    expect(phone).toContain('محسوب فيه الحل الذي يقترحه الطبيب.');
  });

  it('is not of a plan that was not offered, nor of one that is over', async () => {
    await openPlans(withPlan(plansOn()));
    expect(document.querySelector('[data-testid="plan-in-app"]')).toBeNull();
    await closePage();
    await openPlans(withPlan(plansOn()).offered(undefined, { days: 40 }));
    expect(card().querySelectorAll('button')).toHaveLength(0);
  });
});

describe('what became of it', () => {
  it('says that it was opened, and that it was answered', async () => {
    await openPlans(offered().sentToApp({ at: EARLIER, openedAt: EARLIER }));
    expect(said()).toContain('أُرسلت إلى المريض 02/12/2026، وفتحها. لم يردّ على كل ما فيها.');
    expect(said()).toContain('فتحها');
    await closePage();
    await openPlans(
      offered()
        .sentToApp({ openedAt: EARLIER })
        .answeredInApp({ [FILLING.name]: 'yes' }),
    );
    expect(said()).toContain('ردّ المريض من التطبيق 03/12/2026 الساعة 11:10.');
    expect(said()).toContain('وصل رده');
  });

  it('a new offer does not go by itself: the patient keeps the old one, which they cannot accept', async () => {
    const server = offered().sentToApp({ openedAt: EARLIER });
    const { id } = server.first;
    server.save(id, {
      ...{ commandId: crypto.randomUUID(), expectVersion: server.first.version, name: 'خطة' },
      ...{ phases: [{ name: null, was: 0 }], totalDiscounts: [], discountReasonCode: null },
      items: server
        .view(server.first)
        .items.slice(1)
        .map(({ serviceId, recordIds, ...i }) => ({
          ...{ id: i.id, serviceId, recordIds, phase: 0, choice: null, discount: null },
        })),
    });
    server.offered(id);
    const api = await openPlans(server);
    expect(said()).toContain('لم يُرسل الجديد');
    expect(said()).toContain('لا يستطيع قبوله بعد أن عُرض غيره.');
    expect(hasButton(card(), 'اسحبها من التطبيق')).toBe(true);
    await press('أرسل العرض الجديد');
    await inDialog('أرسلها إلى المريض');
    expect(lastBody(api, planApi(id, '/release'))).toMatchObject({
      ...{ expectVersion: 1, offerNumber: '2026-000319' },
    });
    expect(said()).toContain('لم يفتحها بعد');
  });

  it('is taken back after a question, and may be sent again', async () => {
    const server = offered().sentToApp();
    const { id } = server.first;
    const api = await openPlans(server);
    await press('اسحبها من التطبيق');
    expect(dialog().textContent).toContain('ما ردّ به يبقى محفوظًا في الخطة');
    expect(callsTo(api, `POST ${planApi(id, '/release/withdraw')}`)).toBe(0);
    await inDialog('اسحبها من التطبيق');
    expect(lastBody(api, planApi(id, '/release/withdraw'))).toMatchObject({ expectVersion: 1 });
    expect(said()).toContain('سُحبت الخطة من التطبيق.');
    expect(said()).toContain('مسحوبة');
    expect(hasButton(card(), 'أرسلها إلى المريض')).toBe(true);
    expect(hasButton(card(), 'اسحبها من التطبيق')).toBe(false);
  });
});

describe('when it cannot be sent', () => {
  it('a newer offer meanwhile: nothing is sent, and the plan is read again', async () => {
    const server = offered();
    const { id } = server.first;
    const api = await openPlans(server);
    await press('أرسلها إلى المريض');
    api.answers[planApi(id, '/release')] = () => errorAnswer(409, 'offer_changed');
    await inDialog('أرسلها إلى المريض');
    expect(noDialog()).toBe(true);
    expect(words()).toContain('صدر عرض أحدث من الذي فتحته، ولم يُرسل شيء.');
    expect(callsTo(api, `GET ${PLANS_API}`)).toBe(2);
  });

  it('changed on another device: its state now, and no words about an edit that was lost', async () => {
    const server = offered();
    const api = await openPlans(server);
    await press('أرسلها إلى المريض');
    server.sentToApp();
    await inDialog('أرسلها إلى المريض');
    expect(words()).toContain('تغيّر ما في تطبيق المريض وأنت تنظر');
    expect(words()).not.toContain('لم يُحفظ تعديلك الأخير');
    expect(said()).toContain('لم يفتحها بعد');
    expect(callsTo(api, `GET ${PLANS_API}`)).toBe(2);
  });

  it('a lost answer: the same press sends the same command', async () => {
    const server = offered();
    const path = planApi(server.first.id, '/release');
    const api = await openPlans(server);
    await press('أرسلها إلى المريض');
    const answer = api.answers[path];
    api.answers[path] = () => errorAnswer(503, 'unavailable');
    await inDialog('أرسلها إلى المريض');
    expect(dialog().textContent).toContain('لم يصل الحفظ');
    if (answer) api.answers[path] = answer;
    else delete api.answers[path];
    await inDialog('أرسلها إلى المريض');
    const ids = (api.bodies[path] ?? []).map((b) => (b as { commandId: string }).commandId);
    expect(new Set(ids).size).toBe(1);
  });

  it('a preview that fails or is refused offers no sending', async () => {
    const server = offered();
    const api = plansApi(server);
    const path = planApi(server.first.id, '/release/preview');
    api.answers[path] = () => errorAnswer(503, 'unavailable');
    await openPlans(server, api);
    await press('أرسلها إلى المريض');
    expect(dialog().textContent).toContain('تعذّر تحضير ما يراه المريض');
    api.answers[path] = () => errorAnswer(409, 'offer_expired');
    await inDialog('إعادة المحاولة');
    expect(dialog().textContent).toContain('انتهى آخر يوم لهذا العرض');
    const send = [...dialog().querySelectorAll('button')].find(
      (b) => b.textContent === 'أرسلها إلى المريض',
    );
    expect(send?.disabled).toBe(true);
  });

  it('is read without a button by who may not send it', async () => {
    const server = offered();
    server.sends = false;
    await openPlans(server);
    expect(said()).toContain('لم تُرسل إلى المريض.');
    expect(card().querySelectorAll('button')).toHaveLength(0);
    await closePage();
    const left = offered();
    left.first.dentist = { ...COLLEAGUE, active: false };
    await openPlans(left);
    expect(said()).toContain('يرسلها طبيب الأسنان الذي يتولى الخطة.');
  });
});

it('goes also from what the patient sees of a signed visit, over the one read', async () => {
  const server = offered();
  const api = plansApi(server, { ...signedVisit({ own: true }), teeth: 'read' });
  api.answers[`${VISIT_API}/release`] = () => json(200, visitRelease());
  await openPage(api, VISIT_PAGE);
  await flush(150);
  await goTo('الملاحظة');
  const panel = one('[data-testid="release-plans"]');
  expect(seen(panel.textContent)).toContain('خطة العلاج');
  expect(panel.textContent).toContain('لم تُرسل');
  await pressIn(panel, 'أرسلها إلى المريض');
  await flush(80);
  await inDialog('أرسلها إلى المريض');
  expect(panel.textContent).toContain('لم يفتحها بعد');
  await goTo('الخطط');
  expect(said()).toContain('لم يفتحها بعد');
  expect(callsTo(api, `GET ${PLANS_API}`)).toBe(1);
});

it('nothing of plans stands in a signed visit of a patient who was offered none', async () => {
  const api = plansApi(plansOn(), { ...signedVisit({ own: true }), teeth: 'read' });
  api.answers[`${VISIT_API}/release`] = () => json(200, visitRelease());
  await openPage(api, VISIT_PAGE);
  await flush(150);
  expect(document.querySelector('[data-testid="release-plans"]')).toBeNull();
});
