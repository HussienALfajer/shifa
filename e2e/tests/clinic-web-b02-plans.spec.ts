// Slice B-02-03: a clinic prices its dental treatments, and a dentist writes, offers and prints a plan
// and records what the patient says of it, against the built API and a real database (spec B-02a
// criteria 1 to 12, 15, 16 and 18 as seen on screen). The forty-second seeded clinic holds the dental
// world of seed-teeth.ts. (1) the owner takes treatments from the ready list and prices them; (2) a plan
// from what is planned on the teeth, with two ways for one place, discounts and phases; (3) the offer,
// and its paper; (4) the patient takes a part of it and signs; (5) a change is a new offer, what was
// accepted keeps its price; (6) two browsers on one plan: nothing is overwritten; (7) an assistant
// without prices; (8) the patient's file, a phone, and the list of the teeth; (9) a child, whose
// guardian answers; (10) it is stopped. In order (the links are one-time). Every screen looked at is axe
// clean in light and dark.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { DentalPlan, PatientPlans, TotpEnrolStart } from '@shifa/contracts';
import { type DentalPatient, type DentalWorld, seedTeeth, teethOf } from '../scripts/seed-teeth.ts';
import { look as lookAt } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice, signInInPage } from '../support/page.ts';
import { catchPrints, printed } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الخطط';
const [FILLING, CANAL, CROWN, METAL, IMPLANT, BRIDGE, WHITENING, CLEANING] = [
  'حشوة ضوئية، سطح واحد',
  'معالجة لبّية لرحى',
  'تاج زيركون',
  'تاج معدني',
  'زرعة مع تاجها',
  'جسر زيركون',
  'تبييض في العيادة',
  'تنظيف وتقليح',
];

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
/** The same dentist in another browser. */
let tablet: Page;

async function enrol(page: Page): Promise<string> {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
  return start.manualKey;
}

/** From its top, as it opens: what sticks while it scrolls stands in its place. */
async function look(page: Page, name: string) {
  if ((await dialog(page).count()) === 0)
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
  await lookAt(page, name);
}
const plans = (page: Page) => page.getByTestId('plans');
const row = (page: Page, name: string) =>
  page.getByTestId('plan-item').filter({ has: page.locator('b', { hasText: name }) });
const sums = (page: Page) => page.getByTestId('plan-sums');
const badge = (page: Page) => page.getByTestId('plan-state');
const dialog = (page: Page) => page.getByRole('dialog');
const press = (page: Page, name: string) =>
  plans(page).getByRole('button', { name, exact: true }).click();
const answer = async (page: Page, name: string) => {
  await dialog(page).getByRole('button', { name, exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
};
async function act(page: Page, name: string, item: string) {
  await row(page, name)
    .getByRole('button', { name: /^خيارات/ })
    .click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
}
async function choose(page: Page, label: string, option: string) {
  // A required one ends with its mark.
  await dialog(page)
    .getByLabel(new RegExp(`^${label}\\s*\\*?$`))
    .click();
  await page
    .getByRole('option', { name: new RegExp(`^${option}`) })
    .first()
    .click();
}
/** What the server holds of a patient's plans. */
const held = ({ chart }: DentalPatient) =>
  expectCall<PatientPlans>(
    world.dentistPage,
    200,
    'GET',
    `/clinical/patients/${chart.id}/plans?branchId=${world.branchId}`,
  );
const first = async (patient: DentalPatient): Promise<DentalPlan> => {
  const [plan] = (await held(patient)).plans;
  if (!plan) throw new Error('no plan');
  return plan;
};
async function open(page: Page, { visitId }: DentalPatient) {
  await page.goto(`${urls().clinic}/visits/${visitId}`);
  await page.getByRole('tab', { name: 'الخطط' }).click();
  await expect(plans(page)).toBeVisible();
}
async function sign(page: Page) {
  const pad = dialog(page).getByRole('img', { name: /^توقيع/ });
  await pad.scrollIntoViewIfNeeded();
  const box = await pad.boundingBox();
  if (!box) throw new Error('no pad');
  const at = (x: number, y: number) => [box.x + box.width * x, box.y + box.height * y] as const;
  await page.mouse.move(...at(0.2, 0.6));
  await page.mouse.down();
  for (const [x, y] of [
    [0.3, 0.3],
    [0.4, 0.7],
    [0.5, 0.35],
    [0.65, 0.65],
    [0.8, 0.4],
  ] as const)
    await page.mouse.move(...at(x, y), { steps: 8 });
  await page.mouse.up();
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
  const clinic = seeded().clinics[41];
  if (!clinic) throw new Error('the forty-second seeded clinic is missing');
  owner = await page();
  const admin = await page();
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.owner.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().plansAdmin.token, PASSWORD);
  await enrol(admin);
  let dentistKey = '';
  world = await seedTeeth({
    ...{ owner, admin, clinicId: clinic.tenantId, seed: 2027_06_07 },
    join: async (member) => {
      const own = await page();
      await own.goto(`${urls().clinic}/sign-in`);
      const token = new URL(member.link).hash.slice(1);
      const session = await consumeSetupLink(own, token, PASSWORD);
      if (session.mfaRequired && session.mfa !== 'verified') dentistKey = await enrol(own);
      return own;
    },
  });
  await expectCall(owner, 201, 'POST', '/billing/rates', {
    ...{ currency: 'SYP', scope: 'clinic', receive: '145.25', give: '144.50' },
  });
  dentist = world.dentistPage;
  // The teeth of the approved drawings: 36 is to be replaced one way or the other.
  const { add } = await teethOf(dentist, world.fresh.chart.id, world.fresh.visitId);
  const planned = { status: 'planned' };
  await add('missing', 36);
  await add('filling', 26, { ...planned, surfaces: ['O'], detail: 'composite' });
  await add('root_canal', 46, planned);
  await add('crown', 46, planned);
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
  tablet = await page();
  await tablet.goto(`${urls().clinic}/sign-in`);
  await expect(tablet.getByRole('heading', { level: 1 })).toBeVisible();
  await signInInPage(tablet, world.dentist.phone, PASSWORD);
  if (dentistKey !== '')
    await expectCall(tablet, 200, 'POST', '/auth/mfa/challenge', {
      code: await nextCode(dentistKey),
    });
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the owner takes ready treatments into the list, and prices them', async () => {
  const page = owner;
  await page.goto(`${urls().clinic}/billing/services`);
  await expect(page.getByText('لا علاجات أسنان بعد')).toBeVisible();
  await look(page, 'b02-services-empty');
  await page.getByRole('button', { name: 'اختر من قائمة شفاء' }).first().click();
  for (const [name, price] of [
    [FILLING, '25'],
    [CANAL, '90'],
    [CROWN, '120'],
    [METAL, ''],
    [IMPLANT, '450'],
    [BRIDGE, '120'],
    [WHITENING, '1600'],
    [CLEANING, '20'],
  ] as const) {
    await dialog(page).getByRole('textbox', { name: 'بحث' }).fill(name);
    await dialog(page).getByRole('checkbox', { name, exact: true }).click();
    if (price !== '')
      await dialog(page)
        .getByRole('textbox', { name: `سعر ${name}`, exact: true })
        .fill(price);
  }
  await dialog(page).getByRole('textbox', { name: 'بحث' }).fill('');
  await look(page, 'b02-services-pick');
  await answer(page, 'أضف إلى قائمتي (8)');
  await expect(page.getByText('علاج واحد بلا سعر')).toBeVisible();
  await look(page, 'b02-services');
  await page.getByRole('button', { name: 'ضع الأسعار' }).click();
  await dialog(page)
    .getByRole('textbox', { name: `سعر ${METAL}`, exact: true })
    .fill('50');
  await look(page, 'b02-services-prices');
  await answer(page, 'احفظ الأسعار');
  await expect(page.getByText('علاج واحد بلا سعر')).toHaveCount(0);
});

test('(2) a plan of what is planned on the teeth, with its choices and discounts', async () => {
  const page = dentist;
  await open(page, world.fresh);
  await expect(plans(page)).toContainText('على الأسنان 5 علاجات مخطط لها');
  await look(page, 'b02-plans-none');
  await press(page, 'خطة جديدة');
  await dialog(page)
    .getByRole('radio', { name: new RegExp(CROWN) })
    .click();
  await look(page, 'b02-plans-make');
  await answer(page, 'أنشئ الخطة (5)');
  await expect(plans(page)).toContainText('يختار المريض واحدًا');
  await act(page, IMPLANT, 'اجعله الخيار المقترح');
  await expect(sums(page)).toContainText('685 دولار');

  await act(page, CANAL, 'حسم على هذا العلاج');
  await dialog(page).getByLabel('الحسم', { exact: true }).fill('10');
  await expect(dialog(page)).toContainText('81 دولار');
  await look(page, 'b02-plans-discount');
  await answer(page, 'احفظ الحسم');
  await expect(sums(page)).toContainText('676 دولار');
  await act(page, CROWN, 'انقله إلى المرحلة التالية');
  await expect(plans(page)).toContainText('المرحلة الثانية');

  await press(page, 'أضف علاجًا');
  await choose(page, 'العلاج', CLEANING);
  await look(page, 'b02-plans-add');
  await answer(page, 'أضفه');
  await expect(row(page, CLEANING)).toBeVisible();
  // On a tooth that had nothing: planned on it first.
  await press(page, 'أضف علاجًا');
  await choose(page, 'العلاج', FILLING);
  await dialog(page).getByLabel('رقم السن', { exact: true }).fill('16');
  await dialog(page).getByRole('checkbox', { name: 'الإطباقي' }).click();
  await answer(page, 'أضفه');
  await expect(row(page, FILLING)).toHaveCount(2);
  await expect(sums(page)).toContainText('721 دولار');
  await look(page, 'b02-plans-draft');
  const plan = await first(world.fresh);
  expect(plan.state).toBe('draft');
  expect(plan.totals?.map((t) => [t.currency, t.net.minor])).toEqual([['USD', '72100']]);
});

test('(3) it is offered with a number and a last day, and printed', async () => {
  const page = dentist;
  await catchPrints(page);
  await press(page, 'قدّم العرض للمريض');
  await expect(dialog(page)).toContainText('721 دولار');
  await look(page, 'b02-plans-offer');
  await answer(page, 'قدّم العرض');
  await expect(badge(page)).toHaveText('معروضة');
  const { offer } = await first(world.fresh);
  await expect(sums(page)).toContainText(offer?.number ?? 'a number');
  await look(page, 'b02-plans-offered');
  await press(page, 'اطبع العرض');
  await expect(dialog(page).locator('iframe').first()).toBeVisible();
  await look(page, 'b02-plans-paper');
  await printed(page, async () => {
    await dialog(page).getByRole('button', { name: 'اطبع', exact: true }).click();
  });
  const paper = await page.evaluate(() => window.__shifaPrints?.at(-1) ?? '');
  expect(paper).toContain(offer?.number ?? 'a number');
  if ((await dialog(page).count()) > 0) await page.keyboard.press('Escape');
});

test('(4) the patient takes a part of it, one of the two ways, and signs', async () => {
  const page = dentist;
  await press(page, 'سجّل رد المريض');
  await dialog(page)
    .getByRole('checkbox', { name: new RegExp(CANAL) })
    .click();
  await dialog(page)
    .getByRole('radio', { name: new RegExp(BRIDGE) })
    .click();
  await expect(dialog(page)).toContainText('441 دولار');
  await sign(page);
  await look(page, 'b02-plans-answer');
  await answer(page, 'سجّل القبول (2)');
  await expect(badge(page)).toHaveText('مقبولة جزئيًا');
  await expect(row(page, BRIDGE)).toHaveAttribute('data-state', 'accepted');
  await expect(row(page, IMPLANT)).toHaveAttribute('data-state', 'declined');
  await expect(row(page, CROWN)).toHaveAttribute('data-state', 'offered');
  await expect(sums(page)).toContainText('441 دولار');
  await look(page, 'b02-plans-accepted');
});

test('(5) a change is a new offer, and what was accepted keeps its price', async () => {
  const before = await first(world.fresh);
  // The clinic's prices go up; what the patient took stays as they took it.
  await owner.reload();
  await owner.getByText(CANAL).click();
  await dialog(owner).getByLabel('السعر', { exact: true }).fill('150');
  await look(owner, 'b02-services-one');
  await dialog(owner).getByRole('button', { name: 'احفظ', exact: true }).click();
  await expect(dialog(owner)).toHaveCount(0);

  const page = dentist;
  await press(page, 'عدّل الخطة');
  await press(page, 'أضف علاجًا');
  await choose(page, 'العلاج', WHITENING);
  await answer(page, 'أضفه');
  await expect(plans(page)).toContainText('ولم تقدّم تعديلك للمريض بعد');
  await look(page, 'b02-plans-edited');
  await press(page, 'قدّم العرض الجديد');
  await answer(page, 'قدّم العرض');
  const after = await first(world.fresh);
  expect(after.offer?.number).not.toBe(before.offer?.number);
  const canal = (plan: DentalPlan) => plan.items.find((i) => i.name === CANAL);
  expect(canal(after)).toMatchObject({ state: 'accepted', net: canal(before)?.net });
});

test('(6) two browsers on one plan: the second is told, and nothing is overwritten', async () => {
  await open(tablet, world.fresh);
  await press(tablet, 'عدّل الخطة');
  await expect(row(tablet, WHITENING)).toBeVisible();
  const page = dentist;
  await press(page, 'عدّل الخطة');
  await act(page, WHITENING, 'أخرجه من الخطة');
  await expect(row(page, WHITENING)).toHaveCount(0);
  await act(tablet, CROWN, 'أخرجه من الخطة');
  await expect(plans(tablet)).toContainText('تغيّرت هذه الخطة على جهاز آخر');
  await expect(plans(tablet)).toContainText(`إخراج ${CROWN}`);
  await look(tablet, 'b02-plans-conflict');
  await press(tablet, 'افتح النسخة الأحدث');
  await expect(row(tablet, CROWN)).toBeVisible();
  await expect(row(tablet, WHITENING)).toHaveCount(0);
  await press(tablet, 'تراجع عن التعديل');
  await expect(row(tablet, WHITENING)).toBeVisible();
});

test('(7) an assistant reads the treatments, and no price', async () => {
  const page = world.assistantPage;
  await open(page, world.fresh);
  await expect(row(page, CANAL)).toBeVisible();
  await expect(plans(page)).toContainText('لا ترى الأسعار');
  await expect(plans(page)).not.toContainText(/دولار|ل\.س|ل\.ت/);
  await look(page, 'b02-plans-no-prices');
});

test('(8) the patient’s file, a phone, and the teeth that are in a plan', async () => {
  const page = dentist;
  await page.goto(`${urls().clinic}/patients/${world.fresh.chart.id}`);
  await page.getByRole('tab', { name: 'الخطط' }).click();
  await expect(row(page, CANAL)).toBeVisible();
  await look(page, 'b02-plans-chart');
  await page.setViewportSize({ width: 390, height: 844 });
  await look(page, 'b02-plans-phone');
  await page.setViewportSize(DESKTOP.viewport);
  await open(page, world.fresh);
  await page.getByRole('tab', { name: 'الأسنان' }).click();
  await page.locator('[data-tooth="46"]').click();
  await expect(page.getByTestId('tooth-record').filter({ hasText: 'معالجة لبّية' })).toContainText(
    'في «خطة العلاج»',
  );
  await look(page, 'b02-plans-teeth');
});

test('(9) a guardian answers for a child', async () => {
  const page = dentist;
  const { add } = await teethOf(page, world.child.chart.id, world.child.visitId);
  await add('filling', 16, { status: 'planned', surfaces: ['O'], detail: 'composite' });
  await open(page, world.child);
  await press(page, 'خطة جديدة');
  await answer(page, 'أنشئ الخطة (1)');
  await press(page, 'قدّم العرض للمريض');
  await answer(page, 'قدّم العرض');
  await press(page, 'سجّل رد المريض');
  await dialog(page).getByRole('button', { name: 'قبل الخطة كلها' }).click();
  await dialog(page).getByLabel('اسم ولي الأمر').fill('ولي تجريبي');
  await choose(page, 'صلته بالمريض', 'الأم');
  await dialog(page).getByText('أكّد شفهيًا', { exact: true }).click();
  await look(page, 'b02-plans-guardian');
  await answer(page, 'سجّل القبول (1)');
  await expect(badge(page)).toHaveText('مقبولة');
  await expect(sums(page)).toContainText('ولي تجريبي');
});

test('(10) a plan is stopped with its reason, and stays to be read', async () => {
  const page = dentist;
  await open(page, world.fresh);
  await press(page, 'أوقف الخطة');
  await choose(page, 'السبب', '(سافر المريض|سافرت المريضة)');
  await look(page, 'b02-plans-stop');
  await answer(page, 'أوقف الخطة');
  await expect(badge(page)).toHaveText('متوقفة');
  await expect(sums(page)).toContainText('سافر المريض');
  await look(page, 'b02-plans-stopped');
  expect((await first(world.fresh)).state).toBe('stopped');
});
