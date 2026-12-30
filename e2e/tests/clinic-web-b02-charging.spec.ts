// Slice B-02-08: what is done on the teeth is charged, agreed on in installments, stopped and reviewed,
// against the built API and a real database (spec B-02b criteria 1 to 23 as seen on screen). The
// forty-fourth seeded clinic holds the dental world of seed-teeth.ts; one patient took the plan of the
// approved drawings. (1) «تم اليوم» charges by itself, and reception issues and is paid; (2) work of no
// plan is asked about, and taken back, before and after its invoice went out; (3) an assistant sees no
// price; (4) reception agrees on installments and takes the first; (5) then the second, and one is
// overdue; (6) a treatment that became impossible leaves its invoice; (7) a payment comes while a
// treatment is taken out, and what was paid too much is handed back; (8) the plan stops, and the rest
// stays as credit; (9) every other end of «حسابات تحتاج مراجعة»; (10) at a phone's width. In order (the
// links are one-time). Every screen looked at is axe clean in light and dark.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { DentalPlan, Invoice, PatientPlans, Reviews } from '@shifa/contracts';
import { damascusDate } from '../scripts/seed-a04.ts';
import { addMember } from '../scripts/seed-a05.ts';
import { BRIDGE, CANAL, CROWN, FILLING, IMPLANT, itemOf, offerPlan } from '../scripts/seed-plan.ts';
import { type DentalPatient, type DentalWorld, seedTeeth, teethOf } from '../scripts/seed-teeth.ts';
import { commandId } from '../support/app.ts';
import {
  account,
  closeDrawer,
  dialog,
  drawer,
  plans,
  press,
  record,
  review,
  reviews,
  take,
  teeth,
  tooth,
} from '../support/charging.ts';
import { enrol } from '../support/consents.ts';
import { look as lookAt } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { dueInThePast } from '../support/past.ts';
import { catchPrints, printed } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';

const PASSWORD = 'جملة-سرية-لرحلات-التحصيل';

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1366, height: 900 },
};
const contexts: BrowserContext[] = [];
let world: DentalWorld;
let owner: Page;
let dentist: Page;
let desk: Page;

async function look(page: Page, name: string) {
  if ((await dialog(page).count()) === 0)
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
  await lookAt(page, name);
}

async function held({ chart }: DentalPatient): Promise<DentalPlan> {
  const path = `/clinical/patients/${chart.id}/plans?branchId=${world.branchId}`;
  const { plans: all } = await expectCall<PatientPlans>(dentist, 200, 'GET', path);
  const [plan] = all;
  if (!plan) throw new Error('no plan');
  return plan;
}
const invoiceOf = async (name: string): Promise<Invoice> => {
  const id = itemOf((await held(world.fresh)).items, name).charged?.invoiceId ?? '';
  return expectCall<Invoice>(owner, 200, 'GET', `/billing/invoices/${id}`);
};
async function openVisit(page: Page, { visitId }: DentalPatient) {
  await page.goto(`${urls().clinic}/visits/${visitId}`);
  await expect(page.getByTestId('teeth')).toBeVisible();
  await expect(tooth(page, 11)).toBeVisible();
}
/** «الخطط» of the patient's file, where the plan's account is. */
async function openAccount(page: Page) {
  await page.goto(`${urls().clinic}/patients/${world.fresh.chart.id}?tab=plans`);
  await plans(page).getByRole('tab', { name: 'الحساب' }).click();
}
async function openReviews(page: Page) {
  await page.goto(`${urls().clinic}/billing/reviews`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('حسابات تحتاج مراجعة');
}
test.beforeAll(async ({ browser }) => {
  const page = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    context.setDefaultTimeout(30_000);
    await context.addInitScript(() => {
      localStorage.setItem('shifa.mouth.drawing', 'flat');
    });
    return context.newPage();
  };
  const joined = async (link: string) => {
    const own = await page();
    await own.goto(`${urls().clinic}/sign-in`);
    const session = await consumeSetupLink(own, new URL(link).hash.slice(1), PASSWORD);
    if (session.mfaRequired && session.mfa !== 'verified') await enrol(own);
    return own;
  };
  const clinic = seeded().clinics[43];
  if (!clinic) throw new Error('the forty-fourth seeded clinic is missing');
  owner = await page();
  const admin = await page();
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.owner.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().chargesAdmin.token, PASSWORD);
  await enrol(admin);
  world = await seedTeeth({
    ...{ owner, admin, clinicId: clinic.tenantId, seed: 2027_09_01 },
    join: (member) => joined(member.link),
  });
  dentist = world.dentistPage;
  desk = await joined((await addMember(owner, 'receptionist', world.branchId)).link);
  await registerDevice(desk, 'استقبال التحصيل');
  await expectCall(owner, 201, 'POST', '/billing/rates', {
    ...{ currency: 'SYP', scope: 'clinic', receive: '145.25', give: '144.50' },
  });
  for (const own of [owner, desk]) {
    await catchPrints(own);
    await expectCall(own, 201, 'POST', '/billing/sessions', {
      branchId: world.branchId,
      float: [{ currency: 'USD', minor: '50000' }],
    });
  }
  const { chart, visitId } = world.fresh;
  await offerPlan(owner, world, { patientId: chart.id, visitId });
  const { id, offer, items } = await held(world.fresh);
  await expectCall(dentist, 200, 'POST', `/billing/plans/${id}/answers`, {
    ...{ commandId: commandId(), offerNumber: offer?.number, answersVersion: 0 },
    items: [FILLING, CANAL, CROWN, BRIDGE, IMPLANT].map((name) => ({
      id: itemOf(items, name).id,
      answer: name === IMPLANT ? 'no' : 'yes',
    })),
    ...{ how: 'spoken', signature: null, guardian: null },
  });
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) what is done is charged by itself, and reception is paid for it', async () => {
  await openVisit(dentist, world.fresh);
  await tooth(dentist, 26).click();
  await expect(record(dentist, 'حشوة')).toContainText('بسعر 25 دولار');
  await look(dentist, 'b02-today-planned');
  await press(record(dentist, 'حشوة'), 'تم اليوم');
  await expect(teeth(dentist)).toContainText('أُضيف 25 دولار إلى حساب الزيارة');
  await expect(account(dentist)).toContainText(FILLING);
  await expect(account(dentist)).toContainText('لم يصدر بعد');
  await look(dentist, 'b02-today-done');

  await desk.goto(`${urls().clinic}/billing`);
  await desk
    .getByRole('row')
    .filter({ hasText: world.fresh.chart.displayName })
    .getByRole('button')
    .click();
  await expect(drawer(desk)).toContainText(FILLING);
  await look(desk, 'b02-invoice-draft');
  await press(drawer(desk), 'إصدار ودفع');
  await take(desk, 25);
  await expect(drawer(desk)).toContainText('مدفوعة');
  // The dentist's page hears of it by itself.
  await expect(account(dentist)).toContainText('صدرت الفاتورة');
  expect((await invoiceOf(FILLING)).state).toBe('paid');
});

test('(2) work of no plan is asked about; taken back, it leaves the account', async () => {
  const page = dentist;
  await openVisit(page, world.records);
  await tooth(page, 14).click();
  await press(record(page, 'حشوة'), 'تم اليوم');
  await expect(dialog(page)).toContainText('ما يُحسب على السن 14');
  await look(page, 'b02-today-bare');
  await press(dialog(page), 'أضف 25 دولار إلى الحساب');
  await expect(dialog(page)).toHaveCount(0);
  await expect(account(page)).toContainText('25 دولار');
  await press(page, 'تراجع');
  await expect(teeth(page)).toContainText('أُزيل من حساب الزيارة.');
  await expect(account(page)).toContainText('لا شيء على الحساب بعد');

  // Again, and this time its invoice goes out before it is taken back.
  await press(record(page, 'حشوة'), 'تم اليوم');
  await press(dialog(page), 'أضف 25 دولار إلى الحساب');
  await expect(account(page)).toContainText('25 دولار');
  await desk.goto(`${urls().clinic}/billing`);
  await desk
    .getByRole('row')
    .filter({ hasText: world.records.chart.displayName })
    .getByRole('button')
    .click();
  await press(drawer(desk), 'إصدار ودفع');
  await take(desk, 25);
  await expect(account(page)).toContainText('صدرت الفاتورة');
  await press(page, 'تراجع');
  await expect(teeth(page)).toContainText('ينتظر قرارًا في «حسابات تحتاج مراجعة»');
  await look(page, 'b02-today-issued');
});

test('(3) an assistant marks it done and sees no price', async () => {
  const page = world.assistantPage;
  await openVisit(page, world.records);
  await expect(account(page)).toContainText('الأسعار لا تظهر لك');
  await tooth(page, 46).click();
  await press(record(page, 'تاج'), 'تم اليوم');
  await expect(dialog(page)).toContainText(CROWN);
  await expect(dialog(page)).not.toContainText('دولار');
  await look(page, 'b02-today-no-prices');
  await dialog(page)
    .getByRole('radio', { name: /دون حساب/ })
    .click();
  await press(dialog(page), 'أُنجز دون حساب');
  await expect(teeth(page)).toContainText('أُنجز دون حساب');
  await expect(page.locator('body')).not.toContainText('دولار');
});

test('(4) reception agrees on installments, and takes the first', async () => {
  const page = desk;
  await openAccount(page);
  await expect(plans(page)).toContainText('المتفق عليه');
  await look(page, 'b02-account-first');
  await press(plans(page), 'اتفاق تقسيط');
  const agreement = page.getByTestId('agreement');
  // The canal, the crown and the bridge of three units.
  await expect(agreement).toContainText('570 دولار');
  await expect(agreement).toContainText('المجموع 570 دولار، كما في الفاتورة');
  await look(page, 'b02-agree');
  await press(agreement, 'أصدر الفاتورة');
  await expect(page.getByText('تم الاتفاق، وصدرت فاتورة واحدة')).toBeVisible();
  await expect(page.getByText('خذ الدفعة الأولى: 114 دولار.')).toBeVisible();
  await look(page, 'b02-agree-done');
  await printed(page, () => press(page, 'اطبع الاتفاق'));
  await press(page, 'سجّل الدفعة الأولى');
  await take(page, 114);
  await closeDrawer(page);
  await expect(page.getByText('سُجّلت الدفعة الأولى.')).toBeVisible();
  await press(page, 'عد إلى الخطة');
  const made = await invoiceOf(BRIDGE);
  expect(made.plan?.installments).toHaveLength(4);
  expect(made.totals).toMatchObject({ total: { minor: '57000' }, paid: { minor: '11400' } });
});

test('(5) then the second; one that is late is said to who treats her too', async () => {
  const page = desk;
  await openAccount(page);
  await press(plans(page), 'سجّل دفعة');
  await take(page, 286);
  await closeDrawer(page);
  await expect(plans(page)).toContainText('425 دولار');
  const late = (await invoiceOf(BRIDGE)).plan?.installments.at(-1);
  if (!late) throw new Error('no installment');
  await dueInThePast(late.id, damascusDate(-1));
  await openAccount(page);
  await expect(plans(page)).toContainText('متأخر');
  await look(page, 'b02-account');
  await dentist.goto(`${urls().clinic}/visits/${world.fresh.visitId}`);
  await expect(dentist.getByText(/^قسط متأخر: .* منذ/).first()).toBeVisible();
  await look(dentist, 'b02-overdue');
});

test('(6) a treatment that is no longer possible leaves its invoice', async () => {
  const { chart, visitId } = world.fresh;
  const { items } = await held(world.fresh);
  const { add } = await teethOf(dentist, chart.id, visitId);
  await add('extracted', 46, {
    ...{ status: 'done_here', reasonText: 'كسر عمودي' },
    ends: [CANAL, CROWN].flatMap((name) => itemOf(items, name).recordIds),
  });
  const page = owner;
  await openReviews(page);
  const row = review(page, CANAL);
  await expect(row).toContainText('لم يعد ممكنًا');
  await expect(row).toContainText('بمبلغ 90 دولار');
  await look(page, 'b02-review');
  // Reception may not reduce: it is told who does.
  await openReviews(desk);
  await expect(review(desk, CANAL)).toContainText('يخفّضها المحاسب أو صاحب العيادة');
  await look(desk, 'b02-review-desk');

  await press(row, /^خفّض الفاتورة 90 دولار/);
  await expect(dialog(page)).toContainText('المجموع بعده');
  await expect(dialog(page)).toContainText('480 دولار');
  await dialog(page)
    .getByLabel(/^السبب/)
    .fill('قُلع السن');
  await look(page, 'b02-review-reduce');
  await press(dialog(page), 'خفّضها 90 دولار');
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText(/خُفّضت الفاتورة .* بمبلغ 90 دولار/)).toBeVisible();
  await expect(review(page, CANAL)).toHaveCount(0);
  const reduced = await invoiceOf(BRIDGE);
  expect(reduced.due.minor).toBe('48000');
  expect(reduced.reductions).toHaveLength(1);
});

const why = async (page: Page) => {
  await page.getByLabel(/^لماذا؟/).click();
  await page.getByRole('option').first().click();
};
const excess = (page: Page, name: RegExp) =>
  page.getByTestId('stop').getByRole('radio', { name }).click();

test('(7) a payment comes while a treatment is taken out; the excess is handed back', async () => {
  const page = owner;
  await openAccount(page);
  await press(plans(page), 'أوقف الخطة أو أخرج علاجًا');
  const stop = page.getByTestId('stop');
  await stop.getByRole('checkbox', { name: new RegExp(BRIDGE) }).click();
  await expect(page.getByTestId('stop-sums')).toContainText('360 دولار');
  await why(page);
  await excess(page, /تُردّ إليها الآن: 40 دولار/);
  await look(page, 'b02-stop-one');

  await openAccount(desk);
  await press(plans(desk), 'سجّل دفعة');
  await take(desk, 10);
  await press(stop, 'أخرج العلاجين');
  await press(dialog(page), 'أكّد التخفيض');
  await expect(stop).toContainText('سُجّلت دفعة على هذه الفاتورة قبل لحظات');
  await look(page, 'b02-stop-clash');
  expect((await invoiceOf(BRIDGE)).due.minor).toBe('48000');
  await press(stop, 'اعرض المبالغ الجديدة');
  await excess(page, /تُردّ إليها الآن: 50 دولار/);
  await press(stop, 'أخرج العلاجين');
  await expect(dialog(page)).toContainText('ويُردّ إلى المريضة 50 دولار نقدًا.');
  await look(page, 'b02-stop-sure');
  await printed(page, () => press(dialog(page), 'أكّد التخفيض'));
  await expect(page.getByTestId('stop-done')).toContainText('أعطِ المريضة الآن: 50 دولار');
  await expect(page.getByTestId('reduced-invoice')).toContainText('رُدّ إلى المريضة نقدًا');
  await look(page, 'b02-stop-one-done');
  await printed(page, () => press(page, 'اطبع الفاتورة بالتخفيض'));
  const paper = await page.evaluate(() => window.__shifaPrints?.at(-1) ?? '');
  expect(paper).toContain('المجموع بعد التخفيض');
  expect((await invoiceOf(BRIDGE)).totals.paid.minor).toBe('36000');
});

test('(8) the plan stops, and what was paid for the rest stays as credit', async () => {
  const page = owner;
  await press(page, 'عد إلى الخطة');
  await openAccount(page);
  await press(plans(page), 'أوقف الخطة أو أخرج علاجًا');
  const stop = page.getByTestId('stop');
  await expect(page.getByTestId('stop-sums')).toContainText('360 دولار');
  // Their own words are read on the invoice, and the field says so.
  await page.getByLabel(/^لماذا؟/).click();
  await page.getByRole('option', { name: 'سبب آخر', exact: true }).click();
  await expect(page.getByLabel(/^اكتب السبب/)).toHaveAccessibleDescription(/يظهر على الفاتورة/);
  await look(page, 'b02-stop-other');
  await why(page);
  await excess(page, /تبقى رصيدًا لها في العيادة/);
  await look(page, 'b02-stop');
  await press(stop, 'أوقف الخطة');
  await press(dialog(page), 'أكّد التخفيض');
  await expect(page.getByTestId('stop-done')).toContainText('توقفت الخطة');
  await expect(page.getByTestId('reduced-invoice')).toContainText('بقي رصيدًا لها في العيادة');
  await look(page, 'b02-stop-done');
  const { state, items } = await held(world.fresh);
  expect(state).toBe('stopped');
  // What was done and paid for stays.
  expect(itemOf(items, FILLING).state).toBe('done');
});

test('(9) every other end of the review list', async () => {
  // Without the question, as a device that was offline sends it: nothing is charged by a guess.
  const { add } = await teethOf(dentist, world.records.chart.id, world.records.visitId);
  await add('filling', 27, { status: 'done_here', surfaces: ['O'], detail: 'composite' });
  await add('veneer', 21, { status: 'done_here', detail: 'porcelain' });
  await add('filling', 34, { status: 'done_here', surfaces: ['O'], detail: 'composite' });
  const page = owner;
  await openReviews(page);
  await expect(reviews(page)).not.toHaveCount(0);
  await look(page, 'b02-reviews');

  // Charged at the list's price, with one press.
  await press(review(page, '، 27'), /^أضف 25 دولار إلى الحساب/);
  await expect(page.getByText(/أُضيف 25 دولار إلى فاتورة لم تصدر بعد/)).toBeVisible();
  await expect(review(page, '، 27')).toHaveCount(0);

  // Given a price of the list.
  await press(review(page, 'وجه خزفي، 21'), /^ضع سعره وأضفه/);
  await dialog(page).getByRole('combobox', { name: 'العلاج' }).fill(CROWN);
  await page.getByRole('option', { name: new RegExp(CROWN) }).click();
  await look(page, 'b02-review-price');
  await press(dialog(page), 'أضفه إلى الحساب');
  await expect(dialog(page)).toHaveCount(0);
  await expect(review(page, 'وجه خزفي، 21')).toHaveCount(0);

  // Left as it is, with its reason; what has no price of the clinic is still called by its name.
  for (const [what, reason] of [
    ['، 34', 'أُعيدت حشوة قديمة'],
    ['حشوة، 16', 'هدية من العيادة'],
    ['قلع، 46', 'ضمن علاج سابق'],
  ] as const) {
    await press(review(page, what), /^أبقه دون حساب/);
    await dialog(page)
      .getByLabel(/^السبب/)
      .fill(reason);
    if (what === '، 34') await look(page, 'b02-review-keep');
    await press(dialog(page), 'احفظ');
    await expect(page.getByText(`بقي كما هو. السبب: ${reason}`)).toBeVisible();
  }

  // Taken back after it was paid: its invoice is reduced, and the money stays as credit.
  await press(review(page, '، 14'), /^خفّض الفاتورة 25 دولار/);
  await dialog(page)
    .getByLabel(/^السبب/)
    .fill('لم تُنجز');
  await dialog(page)
    .getByRole('radio', { name: /تبقى رصيدًا له/ })
    .click();
  await press(dialog(page), 'خفّضها 25 دولار');
  await expect(page.getByText(/وبقيت الزيادة رصيدًا للمريض/)).toBeVisible();
  await look(page, 'b02-review-ended');
  const { rows } = await expectCall<Reviews>(owner, 200, 'GET', '/billing/reviews');
  expect(rows).toEqual([]);
  await openReviews(page);
  await expect(page.getByText('كل ما أُنجز محسوب')).toBeVisible();
  await look(page, 'b02-review-none');
});

test('(10) at a phone’s width', async () => {
  const phone = { width: 390, height: 844 };
  await dentist.setViewportSize(phone);
  await openVisit(dentist, world.records);
  await look(dentist, 'b02-phone-visit');
  await owner.setViewportSize(phone);
  await openAccount(owner);
  await look(owner, 'b02-phone-account');
  const { add } = await teethOf(dentist, world.records.chart.id, world.records.visitId);
  await add('filling', 35, { status: 'done_here', surfaces: ['O'], detail: 'composite' });
  await openReviews(owner);
  await expect(reviews(owner)).toHaveCount(1);
  await look(owner, 'b02-phone-review');
});
