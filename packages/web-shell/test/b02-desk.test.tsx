// Slice B-02-05, the plan at reception and booking from it (spec B-02a criteria 22, 23; design/screens/
// dental-plans/desk, desk-offered, desk-expired, desk-none, desk-missed, desk-book): nothing of the chart, the
// patient's answer, the sum of the minutes, and what is free again.
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import {
  book,
  buttonIn,
  lastFreeTimeQuery,
  pickTime,
  radioNamed,
  textOf,
} from './a04-book-support.tsx';
import { AID, DOCTORS } from './a04-support.ts';
import { closePage, dialog, noDialog, toasts } from './a05d-support.ts';
import { PATIENT } from './a07-chart-support.ts';
import { callsTo } from './a07-visit-support.ts';
import { CREATE, DESK_API, DESK_KEYS, deskApi, openDesk } from './b02-desk-support.ts';
import {
  answersApi,
  BRIDGE,
  boxIn,
  CANAL,
  chartApi,
  FILLING,
  has,
  IMPLANT,
  inDialog,
  lastBody,
  openChartPlans,
  plansOn,
  press,
  row,
  rows,
  seen,
  sign,
  sums,
  withChoice,
  withPlan,
  words,
  ZIRCONIA,
} from './b02-plans-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

const offered = () => withPlan(plansOn()).offered();
const accepted = () =>
  offered().answered({ [FILLING.name]: 'yes', [CANAL.name]: 'yes', [ZIRCONIA.name]: 'yes' });
const minutesOf = (server: ReturnType<typeof offered>, ...names: string[]) =>
  server
    .view(server.first)
    .items.filter((i) => names.includes(i.name))
    .reduce((sum, i) => sum + i.minutes, 0);

describe('the plan at reception', () => {
  it('is the offer with its prices and answers, and nothing of the chart', async () => {
    const server = offered().answered({ [FILLING.name]: 'yes' });
    server.bookedFor(FILLING.name, '2027-01-12T07:30:00.000Z');
    const api = await openDesk(server);
    expect(rows()).toHaveLength(3);
    expect(row(FILLING.name).textContent).toContain('مقبول');
    expect(row(FILLING.name).textContent).toContain('محجوز 12/01/2027 الساعة 10:30');
    expect(sums()).toContain('العرض 2026-000318');
    expect(sums()).toContain('25 دولار');
    expect(sums()).toContain(server.first.dentist.name);
    // Its own read, once; no clinical one, and no word of the dentist's.
    expect(callsTo(api, `GET ${DESK_API}`)).toBe(1);
    expect(api.calls.filter((c) => c.includes('/api/clinical/'))).toEqual([]);
    for (const word of ['عدّل الخطة', 'أوقف الخطة', 'في تطبيق المريض', 'خطة أخرى'])
      expect(words()).not.toContain(word);
    expect(document.querySelector('button[aria-label^="خيارات"]')).toBeNull();
  });

  it('says when no offer was made, and a draft is not told', async () => {
    await openDesk(withPlan(plansOn()));
    expect(words()).toContain('لا عرض لهذا المريض بعد');
    expect(words()).toContain('تظهر الخطة هنا حين يقدّم الطبيب عرضها.');
  });

  it('shows no amount and no paper to who sees no prices', async () => {
    const server = offered();
    server.prices = false;
    await openDesk(
      server,
      deskApi(server, { keys: DESK_KEYS.filter((k) => k !== 'billing.view') }),
    );
    expect(words()).toContain('لا ترى الأسعار.');
    expect(words()).not.toContain('دولار');
    expect(has('اطبع العرض')).toBe(false);
    expect(has('سجّل رد المريض')).toBe(true);
  });

  it('is only read by the accountant', async () => {
    const server = accepted();
    await openDesk(server, deskApi(server, { keys: ['dental.plans.view', 'billing.view'] }));
    expect(sums()).toContain('235 دولار');
    expect(has('سجّل رد المريض')).toBe(false);
    expect(has('احجز من الخطة')).toBe(false);
    expect(has('اطبع العرض')).toBe(true);
  });

  it('is not of a member without the right: the record stays closed', async () => {
    const server = offered();
    const api = deskApi(server, { keys: [] });
    await openDesk(server, api).catch(() => undefined);
    expect(document.querySelector('[data-testid="plans"]')).toBeNull();
    expect(callsTo(api, `GET ${DESK_API}`)).toBe(0);
  });

  it('says a failure, and reads again on demand', async () => {
    const server = offered();
    const api = deskApi(server);
    const answer = api.answers[DESK_API];
    api.answers[DESK_API] = () => errorAnswer(503, 'unavailable');
    await openDesk(server, api);
    expect(words()).toContain('تعذّر فتح الخطط');
    if (answer) api.answers[DESK_API] = answer;
    await press('إعادة المحاولة');
    expect(rows()).toHaveLength(3);
  });

  it('asks for a new offer from the dentist once it is over', async () => {
    await openDesk(withPlan(plansOn()).offered(undefined, { days: 40 }));
    expect(words()).toContain('ولم تردّ المريضة');
    expect(words()).toContain('عرضًا جديدًا بأسعار اليوم.');
    expect(has('سجّل رد المريض')).toBe(false);
    expect(has('احجز من الخطة')).toBe(false);
  });
});

describe('the patient’s answer at reception', () => {
  it('is signed as with the dentist, and says only what is new', async () => {
    const server = offered().answered({ [FILLING.name]: 'yes' });
    const api = await openDesk(server);
    await press('سجّل رد المريض');
    await click(boxIn(dialog(), CANAL.name));
    await sign(dialog());
    await inDialog('سجّل القبول (2)');
    const body = lastBody(api, answersApi(server.first.id));
    // What was accepted before is not sent again: its own offer may be over.
    expect(body['items']).toEqual([{ id: server.itemOf(CANAL.name), answer: 'yes' }]);
    expect(body).toMatchObject({ how: 'signed', answersVersion: 1, offerNumber: '2026-000318' });
    expect(noDialog()).toBe(true);
    expect(toasts()).toContain('سُجّل رد المريض');
    expect(row(CANAL.name).dataset['state']).toBe('accepted');
    expect(callsTo(api, `GET ${DESK_API}`)).toBe(1);
  });

  it('is of no treatment that is on an invoice, nor of the other ways of its place', async () => {
    const server = withChoice(plansOn())
      .offered()
      .answered({ [IMPLANT.name]: 'yes' });
    server.charged.set(server.itemOf(IMPLANT.name), { invoiceId: AID(981), by: 'agreement' });
    const api = await openDesk(server);
    await press('سجّل رد المريض');
    const asked = dialog().textContent;
    expect(asked).toContain(CANAL.name);
    for (const { name } of [IMPLANT, BRIDGE]) expect(asked).not.toContain(name);
    await inDialog('قبل الخطة كلها');
    await inDialog('أكّد شفهيًا');
    await inDialog('سجّل القبول (1)');
    expect(lastBody(api, answersApi(server.first.id))['items']).toEqual([
      { id: server.itemOf(CANAL.name), answer: 'yes' },
    ]);
    expect(row(CANAL.name).dataset['state']).toBe('accepted');
  });

  it('charged meanwhile: it is told, and the plan is read again', async () => {
    const server = offered();
    const api = await openDesk(server);
    await press('سجّل رد المريض');
    server.answered({ [FILLING.name]: 'yes' });
    server.first.answersVersion -= 1;
    server.charged.set(server.itemOf(FILLING.name), { invoiceId: AID(981), by: 'agreement' });
    await click(radioNamed(dialog(), 'رفض الخطة كلها'));
    await inDialog('سجّل الرفض');
    expect(noDialog()).toBe(true);
    expect(words()).toContain('صار علاج مما علّمته على فاتورة');
    expect(callsTo(api, `GET ${DESK_API}`)).toBe(2);
  });

  it('another answer meanwhile: it is told, and the plan is read again', async () => {
    const server = offered();
    const api = await openDesk(server);
    await press('سجّل رد المريض');
    server.answered({ [FILLING.name]: 'no' });
    await inDialog('قبل الخطة كلها');
    await inDialog('أكّد شفهيًا');
    await inDialog('سجّل القبول (3)');
    expect(noDialog()).toBe(true);
    expect(words()).toContain('سُجّل رد آخر على هذا العرض قبلك');
    expect(row(FILLING.name).dataset['state']).toBe('declined');
    expect(callsTo(api, `GET ${DESK_API}`)).toBe(2);
  });
});

describe('booking from the plan', () => {
  it('takes what was chosen, with the sum of its minutes, to the usual booking', async () => {
    const server = accepted();
    const api = await openDesk(server);
    await press('احجز من الخطة');
    // The first is chosen; the reminder names no treatment.
    expect(dialog().textContent).toContain('ولا تذكر العلاج.');
    expect(boxIn(dialog(), FILLING.name).getAttribute('aria-checked')).toBe('true');
    await click(boxIn(dialog(), CANAL.name));
    const minutes = minutesOf(server, FILLING.name, CANAL.name);
    expect(dialog().textContent).toContain(`مدة الموعد${String(minutes)} دقيقة`);
    expect(dialog().textContent).toContain(server.first.dentist.name);
    await inDialog('اختر الموعد');
    await flush(150);
    expect(textOf(book())).toContain(FILLING.name);
    const query = new URLSearchParams(lastFreeTimeQuery(api).split('?')[1]);
    expect(query.get('durationMinutes')).toBe(String(minutes));
    expect(query.get('doctorId')).toBe(server.first.dentist.id);
    await pickTime(book(), '10:30');
    await click(buttonIn(book(), 'حفظ الموعد'));
    await flush(100);
    expect(lastBody(api, CREATE)).toMatchObject({
      ...{ patientId: PATIENT, doctorId: server.first.dentist.id, durationMinutes: minutes },
      planItemIds: [server.itemOf(FILLING.name), server.itemOf(CANAL.name)],
    });
    await click(buttonIn(book(), 'تم'));
    await flush(100);
    expect(row(CANAL.name).textContent).toContain('محجوز');
    expect(row(ZIRCONIA.name).textContent).not.toContain('محجوز');
    expect(callsTo(api, `GET ${DESK_API}`)).toBe(2);
    // The next booking is of what is left.
    await press('احجز من الخطة');
    expect(dialog().querySelectorAll('[role="checkbox"]')).toHaveLength(1);
  });

  it('booked meanwhile by a colleague: nothing is saved, and the plan is read again', async () => {
    const server = accepted();
    await openDesk(server);
    await press('احجز من الخطة');
    await inDialog('اختر الموعد');
    await flush(150);
    server.bookedFor(FILLING.name, '2027-01-12T07:30:00.000Z');
    await pickTime(book(), '10:30');
    await click(buttonIn(book(), 'حفظ الموعد'));
    await flush(100);
    expect(textOf(book())).toContain('حُجز علاج مما اخترته قبل أن تحفظ');
    await click(buttonIn(book(), 'عُد إلى الخطة'));
    await flush(100);
    expect(document.querySelector('[data-testid="book-form"]')).toBeNull();
    expect(row(FILLING.name).textContent).toContain('محجوز 12/01/2027 الساعة 10:30');
  });

  it('is of accepted treatments that wait for an appointment alone', async () => {
    const server = offered();
    await openDesk(server);
    expect(has('احجز من الخطة')).toBe(false);
    await closePage();
    const booked = offered().answered({ [CANAL.name]: 'yes' });
    booked.bookedFor(CANAL.name, '2027-01-12T07:30:00.000Z');
    await openDesk(booked);
    expect(has('احجز من الخطة')).toBe(false);
  });

  it('a missed appointment frees the treatment, and says so', async () => {
    const server = accepted();
    server.missed.set(server.itemOf(CANAL.name), '2027-01-12T07:30:00.000Z');
    await openDesk(server);
    expect(words()).toContain('لم تحضر المريضة موعد 12/01/2027');
    expect(words()).toContain(`عاد «${CANAL.name} 46» إلى ما يحتاج حجزًا.`);
    // It is what is booked again, though it is not the first of the plan.
    await press('احجز من الخطة');
    expect(boxIn(dialog(), CANAL.name).getAttribute('aria-checked')).toBe('true');
    expect(boxIn(dialog(), FILLING.name).getAttribute('aria-checked')).toBe('false');
  });

  it('a dentist who left: another is chosen while booking', async () => {
    const server = accepted();
    server.first.dentist = { ...server.first.dentist, active: false };
    await openDesk(server);
    await press('احجز من الخطة');
    expect(dialog().textContent).toContain('اختر طبيبًا آخر في شاشة الحجز.');
  });

  it('a dentist without hours here is never changed for another unsaid', async () => {
    const server = accepted();
    const api = deskApi(server);
    api.answers['/api/scheduling/doctors'] = () => json(200, DOCTORS);
    await openDesk(server, api);
    await press('احجز من الخطة');
    await inDialog('اختر الموعد');
    await flush(150);
    const { name } = server.first.dentist;
    expect(textOf(book())).toContain(`لا دوام لطبيب الخطة ${name} في هذا الفرع.`);
    expect(api.requested.some((r) => r.includes('/scheduling/free-time'))).toBe(false);
  });

  it('a plan of a branch where the member does nothing is only read', async () => {
    const server = accepted();
    const api = deskApi(server);
    const session = must(api.session, 'a session');
    const [role] = session.roles;
    api.session = { ...session, roles: [{ ...must(role, 'a role'), branchId: AID(990) }] };
    await openDesk(server, api);
    expect(rows()).toHaveLength(3);
    expect(has('احجز من الخطة')).toBe(false);
    expect(has('سجّل رد المريض')).toBe(false);
    expect(has('اطبع العرض')).toBe(true);
  });

  it('longer than an appointment can be is not booked in one', async () => {
    const server = accepted();
    for (const { line } of server.first.items) Object.assign(line, { minutes: 200 });
    await openDesk(server);
    await press('احجز من الخطة');
    await click(boxIn(dialog(), CANAL.name));
    await click(boxIn(dialog(), ZIRCONIA.name));
    expect(seen(dialog().textContent)).toContain('أطول موعد 480 دقيقة.');
    const next = [...dialog().querySelectorAll('button')].find(
      (b) => b.textContent === 'اختر الموعد',
    );
    expect(next?.disabled).toBe(true);
  });

  it('stands in the dentist’s own view of the plan too, for who books', async () => {
    await openChartPlans(accepted());
    expect(has('احجز من الخطة')).toBe(false);
    await closePage();
    const server = accepted();
    const api = chartApi(server);
    const { session } = api;
    if (session)
      api.session = {
        ...session,
        permissions: [...session.permissions, 'appointments.manage', 'dental.plans.accept'],
      };
    await openChartPlans(server, api);
    expect(has('عدّل الخطة')).toBe(true);
    await press('احجز من الخطة');
    expect(dialog().querySelectorAll('[role="checkbox"]')).toHaveLength(3);
  });
});

it('several plans, the ways for one place, and what was chosen of them', async () => {
  const server = withChoice(plansOn())
    .offered()
    .answered({ [IMPLANT.name]: 'yes' });
  withPlan(server, { name: 'خطة ثانية', only: [FILLING] }).offered();
  await openDesk(server);
  await press('خطط المريض (2)');
  await click(
    [...dialog().querySelectorAll('button')].find((b) => b.textContent === 'افتحها') ?? dialog(),
  );
  await flush(60);
  expect(words()).toContain('يُحسب في المجموع ما اختاره.');
  expect(row(IMPLANT.name).dataset['state']).toBe('accepted');
});
