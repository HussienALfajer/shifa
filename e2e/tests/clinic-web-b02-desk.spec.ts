// Slice B-02-05: a plan goes to its patient's app, comes back answered, and is dealt with at reception,
// against the built API and a real database (spec B-02a criteria 17 to 23 and 25 as seen on the clinic's
// screens). The forty-third seeded clinic holds the dental world of seed-teeth.ts and one more patient,
// Salma, whose plan of the approved drawings was offered. (1) the dentist sees what she will see and sends
// it; (2) she opens it on her phone and takes a part of it; (3) reception is told on the home page, opens
// the plan without the chart and follows the answer up; (4) two treatments are booked in one appointment
// as long as both; (5) she takes one of them back: the list says that its appointment stands, which is
// cancelled there; (6) she misses another, and what it was for is free again; (7) a new offer does not go
// by itself, and the plan is taken back from her phone; (8) from a signed visit; (9) at a phone's width.
// In order (the links are one-time). Every screen looked at is axe clean in light and dark.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type {
  AccountPerson,
  AppAnswers,
  AppointmentCard,
  AppointmentDetail,
  ChartLink,
  DentalPlan,
  DeskPlans,
  FoundChartList,
  PaperAnswered,
  PaperDetail,
  PaperList,
  PatientChart,
  PatientPlans,
  PlanCopy,
  ReadyTreatments,
  Schedule,
  ServiceRows,
  TotpEnrolStart,
  Visit,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { damascusDate } from '../scripts/seed-a04.ts';
import { addMember, command } from '../scripts/seed-a05.ts';
import { linkPlatform } from '../scripts/seed-a11.ts';
import { type DentalWorld, seedTeeth, teethOf } from '../scripts/seed-teeth.ts';
import { AppPhone, commandId } from '../support/app.ts';
import { look as lookAt } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { catchPrints, expectPrints } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الاستقبال';
const [FILLING, CANAL, CROWN, IMPLANT, BRIDGE, CLEANING] = [
  'حشوة ضوئية، سطح واحد',
  'معالجة لبّية لرحى',
  'تاج زيركون',
  'زرعة مع تاجها',
  'جسر زيركون',
  'تنظيف وتقليح',
];
const PRICES: readonly (readonly [name: string, dollars: number])[] = [
  [FILLING, 25],
  [CANAL, 90],
  [CROWN, 120],
  [IMPLANT, 450],
  [BRIDGE, 120],
  [CLEANING, 20],
];

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1366, height: 900 },
};
const random = createRandom(2027_08_02);
const SALMA = {
  ...generatePersonName(random, { sex: 'female', adult: true, region: 'aleppo' }),
  birthDate: '1990-05-14',
};
const PHONE = generatePhone(random, 'SY');
const NAME = `${SALMA.given} ${SALMA.father} ${SALMA.family}`;

const contexts: BrowserContext[] = [];
let world: DentalWorld;
let owner: Page;
let dentist: Page;
let desk: Page;
let salma: PatientChart;
let visitId: string;
const app = new AppPhone();

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}
async function look(page: Page, name: string) {
  if ((await dialog(page).count()) === 0)
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
  await lookAt(page, name);
}

const dialog = (page: Page) =>
  page.locator('[role="alertdialog"][data-open], [role="dialog"][data-open]');
const plans = (page: Page) => page.getByTestId('plans');
const row = (page: Page, name: string) =>
  page.getByTestId('plan-item').filter({ has: page.locator('b', { hasText: name }) });
const inApp = (page: Page) => page.getByTestId('plan-in-app');
const press = (page: Page, name: string) =>
  plans(page).getByRole('button', { name, exact: true }).click();
const confirm = async (page: Page, name: string) => {
  await dialog(page).getByRole('button', { name, exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
};
const answers = (page: Page) => page.getByTestId('plan-answer');

/** What the server holds of Salma's plan, as its dentist reads it. */
async function held(): Promise<DentalPlan> {
  const { plans: all } = await expectCall<PatientPlans>(
    dentist,
    200,
    'GET',
    `/clinical/patients/${salma.id}/plans?branchId=${world.branchId}`,
  );
  const [plan] = all;
  if (!plan) throw new Error('no plan');
  return plan;
}
const itemOf = <T extends { name: string }>(items: readonly T[], name: string): T => {
  const item = items.find((i) => i.name === name);
  if (!item) throw new Error(`no treatment ${name}`);
  return item;
};
async function openVisit(page: Page) {
  await page.goto(`${urls().clinic}/visits/${visitId}`);
  await page.getByRole('tab', { name: 'الخطط' }).click();
  await expect(plans(page)).toBeVisible();
}
async function openPlan(page: Page) {
  await page.goto(`${urls().clinic}/patients/${salma.id}?tab=plans`);
  await expect(row(page, CANAL)).toBeVisible();
}

/** The plan's paper on her phone. */
async function paper(): Promise<{ id: string; plan: PlanCopy } | null> {
  const { items } = await app.call<PaperList>(200, 'GET', '/patient/papers');
  const found = items.find((p) => p.kind === 'plan');
  if (!found) return null;
  const { plan } = await app.call<PaperDetail>(200, 'GET', `/patient/papers/${found.id}`);
  if (!plan) throw new Error('not a plan');
  return { id: found.id, plan };
}
/** She answers on her phone. */
async function says(said: Readonly<Record<string, 'yes' | 'no'>>): Promise<PaperAnswered> {
  const mine = await paper();
  if (!mine) throw new Error('no plan on the phone');
  const { offerNumber, answersVersion, items } = mine.plan;
  return app.call<PaperAnswered>(200, 'POST', `/patient/papers/${mine.id}/answers`, {
    ...{ commandId: commandId(), offerNumber, answersVersion, lockProven: null },
    items: Object.entries(said).map(([name, answer]) => ({ id: itemOf(items, name).id, answer })),
  });
}

const write = (plan: DentalPlan) => ({ commandId: commandId(), expectVersion: plan.version });
/** Offered for two months, its treatments as they are priced. */
async function offer(plan: DentalPlan): Promise<DentalPlan> {
  const { items } = plan.draftOf ?? plan;
  return expectCall<DentalPlan>(dentist, 200, 'POST', `/clinical/plans/${plan.id}/offer`, {
    ...write(plan),
    validUntil: damascusDate(60),
    seen: items.filter((i) => i.state === 'draft').map(({ id, net }) => ({ id, net })),
  });
}
/** The plan of the approved drawings: a gap filled by a bridge or an implant, in two phases. */
async function offered(): Promise<void> {
  const { add } = await teethOf(dentist, salma.id, visitId);
  const planned = { status: 'planned' };
  await add('missing', 36);
  await add('filling', 26, { ...planned, surfaces: ['O'], detail: 'composite' });
  await add('root_canal', 46, planned);
  await add('crown', 46, { ...planned, detail: 'zirconia' });
  await add(
    'bridge',
    [
      { tooth: 35, role: 'abutment' },
      { tooth: 36, role: 'pontic' },
      { tooth: 37, role: 'abutment' },
    ],
    { ...planned, detail: 'zirconia' },
  );
  await add('implant', 36, planned);
  const ready = await expectCall<ReadyTreatments>(
    owner,
    200,
    'GET',
    '/billing/services/dental-ready',
  );
  const { items: services } = await expectCall<ServiceRows>(
    owner,
    201,
    'POST',
    '/billing/services/dental',
    {
      commandId: commandId(),
      picks: PRICES.map(([name, dollars]) => ({
        readyKey: ready.items.find((r) => r.name === name)?.key,
        price: String(dollars * 100),
        currency: 'USD',
      })),
    },
  );
  const { free } = await expectCall<PatientPlans>(
    dentist,
    200,
    'GET',
    `/clinical/patients/${salma.id}/plans?branchId=${world.branchId}`,
  );
  const recordsOf = (item: string) => free.find((r) => r.item === item)?.recordIds ?? [];
  const serviceOf = (name: string) => itemOf(services, name).id;
  const made = await expectCall<DentalPlan>(
    dentist,
    201,
    'POST',
    `/clinical/patients/${salma.id}/plans`,
    {
      ...{ commandId: commandId(), name: 'خطة العلاج', branchId: world.branchId },
      records: (
        [
          ['filling', FILLING],
          ['root_canal', CANAL],
          ['crown', CROWN],
          ['bridge', BRIDGE],
          ['implant', IMPLANT],
        ] as const
      ).map(([item, name]) => ({ recordIds: recordsOf(item), serviceId: serviceOf(name) })),
    },
  );
  const groupId = crypto.randomUUID();
  const saved = await expectCall<DentalPlan>(dentist, 200, 'PUT', `/clinical/plans/${made.id}`, {
    ...write(made),
    name: made.name,
    phases: [
      { was: null, name: null },
      { was: null, name: null },
    ],
    items: made.items.map(({ id, serviceId, recordIds, name }) => ({
      ...{ id, serviceId, recordIds, discount: null },
      phase: name === CANAL || name === FILLING ? 0 : 1,
      choice:
        name === BRIDGE || name === IMPLANT ? { groupId, recommended: name === BRIDGE } : null,
    })),
    ...{ totalDiscounts: [], discountReasonCode: null },
  });
  await offer(saved);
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
  const clinic = seeded().clinics[42];
  if (!clinic) throw new Error('the forty-third seeded clinic is missing');
  owner = await page();
  const admin = await page();
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.owner.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().deskAdmin.token, PASSWORD);
  await enrol(admin);
  await linkPlatform(admin);
  world = await seedTeeth({
    ...{ owner, admin, clinicId: clinic.tenantId, seed: 2027_08_01 },
    join: (member) => joined(member.link),
  });
  dentist = world.dentistPage;
  desk = await joined((await addMember(owner, 'receptionist', world.branchId)).link);
  salma = await expectCall<PatientChart>(owner, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    ...{ givenName: SALMA.given, fatherName: SALMA.father, familyName: SALMA.family },
    ...{ contactPhone: PHONE, sex: 'female', birthDate: SALMA.birthDate },
    acknowledgedCandidateIds: [],
  });
  visitId = (
    await expectCall<Visit>(dentist, 200, 'POST', '/clinical/visits', {
      ...{ commandId: commandId(), patientId: salma.id, branchId: world.branchId },
      visitTypeId: world.typeId,
    })
  ).id;
  // Numbers today, whatever the hour; from tomorrow on, times.
  const path = `/scheduling/schedules/${world.dentist.id}`;
  const { updatedAt } = await expectCall<Schedule>(
    owner,
    200,
    'GET',
    `${path}?branchId=${world.branchId}`,
  );
  const today = (new Date(`${damascusDate()}T00:00:00Z`).getUTCDay() + 1) % 7;
  await expectCall(owner, 200, 'PUT', path, {
    ...{ branchId: world.branchId, stepMinutes: 15, overbookLimit: 2, effectiveUntil: null },
    expectedUpdatedAt: updatedAt,
    shifts: [0, 1, 2, 3, 4, 5, 6].map((weekday) =>
      weekday === today
        ? { weekday, start: '00:00', end: '24:00', mode: 'queue', capacity: 40 }
        : { weekday, start: '09:00', end: '17:00', mode: 'slot', capacity: null },
    ),
  });
  await offered();
  // Her phone holds her file.
  expect(await app.signIn(PHONE)).toBe('open');
  const self = await app.call<AccountPerson>(200, 'PUT', '/patient/persons/self', {
    name: { given: SALMA.given, father: SALMA.father, family: SALMA.family },
    ...{ sex: 'female', birthDate: SALMA.birthDate, expectVersion: 0 },
  });
  const found = await app.call<FoundChartList>(200, 'GET', '/patient/charts/found');
  await app.call<ChartLink>(200, 'POST', `/patient/charts/found/${found.items[0]?.id ?? ''}/link`, {
    ...{ commandId: commandId(), personId: self.id, birthYear: 1990 },
  });
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the dentist sees the plan as the patient will, and sends it', async () => {
  const page = dentist;
  await openVisit(page);
  await expect(inApp(page)).toContainText('لم تُرسل');
  await inApp(page).getByRole('button', { name: 'أرسلها إلى المريض' }).click();
  const phone = dialog(page).getByRole('group', { name: 'كما يراها المريض' });
  await expect(phone).toContainText(CANAL);
  await expect(phone).toContainText('السن 46');
  await look(page, 'b02-send');
  // Only looked at so far.
  expect(await paper()).toBeNull();
  await confirm(page, 'أرسلها إلى المريض');
  await expect(inApp(page)).toContainText('لم يفتحها بعد');
  await look(page, 'b02-sent');
});

test('(2) she reads it and takes a part of it from her phone', async () => {
  const mine = await paper();
  expect(mine?.plan.mayAnswer).toBe(true);
  // What the preview showed is what arrived: the same treatments, in her words, at the same prices.
  const plan = await held();
  for (const { id, net } of plan.items) {
    expect(mine?.plan.items.find((i) => i.id === id)?.net).toEqual(net);
  }
  await openVisit(dentist);
  await expect(inApp(dentist)).toContainText('وفتحها');
  await says({ [CANAL]: 'yes', [FILLING]: 'yes', [BRIDGE]: 'yes', [CROWN]: 'no' });
  await openVisit(dentist);
  await expect(inApp(dentist)).toContainText('وصل رده');
  await expect(row(dentist, CANAL)).toHaveAttribute('data-state', 'accepted');
  await expect(row(dentist, IMPLANT)).toHaveAttribute('data-state', 'declined');
  await look(dentist, 'b02-app-answered');
});

test('(3) reception is told, opens the plan without the chart, and follows it up', async () => {
  const page = desk;
  await page.goto(`${urls().clinic}/`);
  const waits = page.getByTestId('home').getByText('ردود جديدة من التطبيق');
  await expect(waits).toBeVisible();
  await look(page, 'b02-home');
  await waits.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ردود جديدة من التطبيق');
  await expect(answers(page)).toHaveCount(1);
  // The two ways for one place are one of four; the way that was not taken was not refused.
  await expect(answers(page)).toContainText('قبلت 3 من 4، ورفضت 1');
  await look(page, 'b02-answers');
  await page.getByRole('button', { name: `افتح الخطة، ${NAME}` }).click();
  await expect(row(page, CANAL)).toBeVisible();
  await expect(plans(page)).toContainText('مقبولة جزئيًا');
  await look(page, 'b02-desk');
  const read = await expectCall<DeskPlans>(page, 200, 'GET', `/billing/patients/${salma.id}/plans`);
  expect(read.plans).toHaveLength(1);

  await page.goBack();
  await page.getByRole('button', { name: `تمت متابعته، ${NAME}` }).click();
  await expect(answers(page)).toHaveCount(0);
  await expect(page.getByText(`خرج رد ${NAME} من القائمة`)).toBeVisible();
  await expect(page.getByText('لا ردود تنتظر')).toBeVisible();
  await look(page, 'b02-answers-none');
});

test('(4) two treatments are booked in one appointment, as long as both', async () => {
  const page = desk;
  await openPlan(page);
  await press(page, 'احجز من الخطة');
  for (const name of [CANAL, FILLING, BRIDGE]) {
    const box = dialog(page).getByRole('checkbox', { name: new RegExp(name) });
    if ((await box.isChecked()) !== (name !== BRIDGE)) await box.click();
  }
  const { items } = await held();
  const minutes = itemOf(items, CANAL).minutes + itemOf(items, FILLING).minutes;
  await expect(dialog(page)).toContainText(String(minutes));
  await look(page, 'b02-desk-book');
  await dialog(page).getByRole('button', { name: 'اختر الموعد' }).click();
  const form = page.getByTestId('book-form');
  await expect(form).toContainText(NAME);
  const [year = '', month = '', day = ''] = damascusDate(1).split('-');
  for (const [segment, typed] of [
    ['السنة', year],
    ['الشهر', month],
    ['اليوم', day],
  ] as const)
    await form.getByRole('spinbutton', { name: segment }).pressSequentially(typed);
  await form.getByRole('radio', { name: /09:00/ }).first().click();
  await look(page, 'b02-desk-book-time');
  await form.getByRole('button', { name: 'حفظ الموعد' }).click();
  await expect(form.getByText('حُجز الموعد')).toBeVisible();
  await look(page, 'b02-desk-booked');
  await form.getByRole('button', { name: 'تم' }).click();
  await expect(row(page, CANAL)).toContainText('محجوز');
  await expect(row(page, FILLING)).toContainText('محجوز');
  await expect(row(page, BRIDGE)).not.toContainText('محجوز');

  const booked = itemOf((await held()).items, CANAL).appointment;
  const appointment = await expectCall<AppointmentDetail>(
    page,
    200,
    'GET',
    `/appointments/${booked?.id ?? ''}`,
  );
  expect(Date.parse(appointment.end ?? '') - Date.parse(appointment.start ?? '')).toBe(
    minutes * 60_000,
  );
});

test('(5) she takes one back: its appointment stands until reception cancels it', async () => {
  const { stillBooked } = await says({ [CANAL]: 'no' });
  expect(stillBooked).toHaveLength(1);
  const page = desk;
  await page.goto(`${urls().clinic}/`);
  await expect(page.getByTestId('home')).toContainText('أولها تراجع عن علاج موعده غدًا');
  await look(page, 'b02-home-took-back');
  await page.goto(`${urls().clinic}/plan-answers`);
  await expect(answers(page)).toContainText(`تراجعت عن «${CANAL}، 46»، ولها موعد غدًا`);
  await expect(answers(page)).toContainText('الموعد باقٍ حتى تلغيه');
  await look(page, 'b02-answers-took-back');
  await page.getByRole('button', { name: `افتح الموعد، ${NAME}` }).click();
  await page.getByRole('button', { name: 'إلغاء الموعد' }).first().click();
  await page.getByRole('radio', { name: 'طلب المريض' }).click();
  await look(page, 'b02-answers-cancel');
  await page.getByRole('button', { name: 'إلغاء الموعد' }).last().click();
  await expect(page.getByText('أُلغي هذا الموعد')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(answers(page)).toContainText('رفضت 1 من 4');
  await expect(answers(page)).not.toContainText('الموعد باقٍ');
  const { rows } = await expectCall<AppAnswers>(page, 200, 'GET', '/billing/plan-answers');
  expect(rows[0]?.takesBack).toBeNull();
  await page.getByRole('button', { name: `تمت متابعته، ${NAME}` }).click();
  await expect(answers(page)).toHaveCount(0);
});

test('(6) what a missed appointment was for is free to be booked again, and is said', async () => {
  const bridge = itemOf((await held()).items, BRIDGE);
  const { id } = await expectCall<AppointmentCard>(owner, 201, 'POST', '/appointments', {
    ...{ id: crypto.randomUUID(), patientId: salma.id, branchId: world.branchId },
    ...{ doctorId: world.dentist.id, typeId: world.typeId, start: null },
    queue: { date: damascusDate(), shiftId: '00:00' },
    ...{ roomId: null, note: null, source: 'phone', overbook: false },
    planItemIds: [bridge.id],
  });
  await openPlan(desk);
  await expect(row(desk, BRIDGE)).toContainText('محجوز');
  await expectCall(owner, 200, 'POST', `/appointments/${id}/no-show`, command());
  await openPlan(desk);
  await expect(plans(desk)).toContainText('لم يحضر المريض موعد');
  await expect(row(desk, BRIDGE)).not.toContainText('محجوز');
  await look(desk, 'b02-desk-missed');
  await press(desk, 'احجز من الخطة');
  await expect(dialog(desk).getByRole('checkbox', { name: new RegExp(BRIDGE) })).toBeVisible();
  await desk.keyboard.press('Escape');

  // The paper of the offer, without a word of the chart.
  await catchPrints(desk);
  await openPlan(desk);
  await press(desk, 'اطبع العرض');
  await expect(dialog(desk).locator('iframe').first()).toBeVisible();
  await look(desk, 'b02-desk-paper');
  await dialog(desk).getByRole('button', { name: 'اطبع', exact: true }).click();
  await expectPrints(desk, 1);
});

test('(7) a new offer does not go by itself; and the plan is taken back from the phone', async () => {
  await openVisit(dentist);
  await press(dentist, 'عدّل الخطة');
  await row(dentist, CROWN)
    .getByRole('button', { name: /^خيارات/ })
    .click();
  await dentist.getByRole('menuitem', { name: 'أعد عرضه على المريض', exact: true }).click();
  await press(dentist, 'قدّم العرض الجديد');
  await confirm(dentist, 'قدّم العرض');
  await expect(inApp(dentist)).toContainText('عند المريض العرض السابق');
  await look(dentist, 'b02-app-newer');
  const old = await paper();
  expect(old?.plan).toMatchObject({ mayAnswer: false, whyNot: 'newer_not_sent' });

  await inApp(dentist).getByRole('button', { name: 'أرسل العرض الجديد' }).click();
  await confirm(dentist, 'أرسلها إلى المريض');
  await expect(inApp(dentist)).not.toContainText('عند المريض العرض السابق');
  expect((await paper())?.plan.mayAnswer).toBe(true);

  await inApp(dentist).getByRole('button', { name: 'اسحبها من التطبيق' }).click();
  await look(dentist, 'b02-withdraw');
  await confirm(dentist, 'اسحبها من التطبيق');
  await expect(inApp(dentist)).toContainText('سُحبت الخطة من التطبيق');
  expect(await paper()).toBeNull();
});

test('(8) it is sent from what the patient sees of a signed visit too', async () => {
  const path = `/clinical/visits/${visitId}`;
  const read = await expectCall<Visit>(dentist, 200, 'GET', path);
  await expectCall(dentist, 200, 'POST', `${path}/sign`, {
    ...{ expectVersion: read.version, expectServices: read.servicesVersion },
  });
  await dentist.goto(`${urls().clinic}/visits/${visitId}`);
  const card = dentist.getByTestId('release-plans');
  await expect(card).toBeVisible();
  await card.scrollIntoViewIfNeeded();
  await lookAt(dentist, 'b02-release-plans');
  await card.getByRole('button', { name: /^أرسل/ }).click();
  await confirm(dentist, 'أرسلها إلى المريض');
  await expect(card).toContainText('لم يفتحها بعد');
  expect(await paper()).not.toBeNull();
});

test('(9) at a phone’s width: the plan at reception, the answers and the sending', async () => {
  await says({ [CROWN]: 'yes' });
  await desk.setViewportSize({ width: 390, height: 844 });
  await openPlan(desk);
  await look(desk, 'b02-desk-phone');
  await press(desk, 'احجز من الخطة');
  await look(desk, 'b02-desk-book-phone');
  await desk.goto(`${urls().clinic}/plan-answers`);
  await expect(answers(desk)).toHaveCount(1);
  await look(desk, 'b02-answers-phone');
  await dentist.setViewportSize({ width: 390, height: 844 });
  await openVisit(dentist);
  await inApp(dentist).scrollIntoViewIfNeeded();
  await lookAt(dentist, 'b02-sent-phone');
});
