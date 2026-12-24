// Slice A-08-07: clinic drugs, templates and plan bundles on clinic web against the built API and a
// real database (spec A-08 criteria 4, 17, 18, 45, 46, 54 as seen on screen). The twenty-fifth seeded
// clinic holds the A-05 world. (1) the doctor adds a drug of the clinic's own, archives it and
// brings it back; (2) writes a template with it; (3) keeps a visit's plan as a bundle and adds a
// follow-up and advice to it; (4) adds it to the visit of a patient allergic to one of its drugs,
// which stays out, and takes it all back; (5) adds it from the prescription, and the owner sees the
// clinic's drugs from the settings. In order. Every screen looked at is axe clean in light and dark,
// at the drawings' three widths.
import {
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';
import type { Prescription, TotpEnrolStart, Visit } from '@shifa/contracts';
import type { A04Member } from '../scripts/seed-a04.ts';
import { type A05World, command, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الباقات';
const SYRUP = 'شراب مهدئ';
const PENICILLIN = 'بنسلين ف';
const TEMPLATE = 'سعال جاف';
const BUNDLE = 'التهاب بلعوم بسيط';
const ADVICE = 'راحة ثلاثة أيام وسوائل دافئة.';

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1280, height: 900 },
};
const contexts: BrowserContext[] = [];
let owner: Page;
let doctor: Page;
let world: A05World;

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

/** Their one-time link; the second factor when their role owes one. */
async function activate(page: Page, member: A04Member) {
  await page.goto(`${urls().clinic}/sign-in`);
  const session = await consumeSetupLink(page, new URL(member.link).hash.slice(1), PASSWORD);
  if (session.mfaRequired && session.mfa !== 'verified') await enrol(page);
}

async function lookAtAll(page: Page, name: string) {
  for (const [size, width, height] of [
    ['phone', 390, 844],
    ['tablet', 768, 1024],
    ['desktop', 1280, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await look(page, `a08-${name}-${size}`);
  }
}

const press = (within: Page | Locator, name: string | RegExp) =>
  within.getByRole('button', { name, exact: typeof name === 'string' }).click();
const dialog = () => doctor.getByRole('dialog');
const editor = () => doctor.getByTestId('template-editor');
const rows = () => doctor.getByTestId('template-row');
const applied = () => doctor.getByTestId('bundle-applied');

/** A visit of the chart `n`, begun now. */
const begin = (n: number) =>
  expectCall<Visit>(doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: world.charts[n]?.id,
    visitTypeId: world.type.id,
    branchId: world.branchId,
  });

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    return context.newPage();
  };
  [owner, doctor] = [await open(), await open()];
  const clinic = seeded().clinics[24]?.owner;
  if (!clinic) throw new Error('the twenty-fifth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  // OD-180 (A-05-13): the owner's reception writes come from a registered device.
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, (member) => activate(doctor, member), 2026_12_31);
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) a drug of the clinic’s own is added, archived and brought back', async () => {
  await doctor.goto(`${urls().clinic}/account`);
  await doctor.getByRole('link', { name: 'أدوية العيادة', exact: true }).click();
  const page = doctor.getByTestId('clinic-drugs');
  await expect(page).toContainText('لا أدوية بعد');
  await press(page, 'أضف دواء');
  await dialog()
    .getByRole('textbox', { name: /^الاسم كما/ })
    .fill(SYRUP);
  await dialog()
    .getByRole('textbox', { name: /^العيار/ })
    .fill('120 mg/5 ml');
  await dialog().getByRole('combobox', { name: 'الشكل' }).click();
  await doctor.getByRole('option', { name: 'شراب', exact: true }).click();
  await lookAtAll(doctor, 'clinic-drug-new');
  await press(dialog(), 'احفظ');
  await expect(dialog()).toHaveCount(0);
  await expect(rows()).toHaveCount(1);
  await expect(rows()).toContainText('دون مجموعة: لا تُفحص تلقائيًا');
  await lookAtAll(doctor, 'clinic-drugs');

  // The very same one is there already.
  await press(page, 'أضف دواء');
  await dialog()
    .getByRole('textbox', { name: /^الاسم كما/ })
    .fill(SYRUP);
  await dialog()
    .getByRole('textbox', { name: /^العيار/ })
    .fill('120 mg/5 ml');
  await dialog().getByRole('combobox', { name: 'الشكل' }).click();
  await doctor.getByRole('option', { name: 'شراب', exact: true }).click();
  await press(dialog(), 'احفظ');
  await expect(dialog()).toContainText('موجود في أدوية العيادة');
  await press(dialog(), 'رجوع');

  await press(rows(), /^أرشف/);
  await press(doctor.getByRole('alertdialog'), 'أرشفه');
  await expect(rows()).toHaveCount(0);
  await press(page, 'المؤرشفة 1');
  await expect(rows()).toHaveCount(1);
  await press(rows(), /^أعد/);
  await expect(rows()).toHaveCount(0);
  await press(page, 'المتاحة 1');
  await expect(rows()).toContainText(SYRUP);
});

test('(2) a template is written with it, from the account', async () => {
  await doctor.goto(`${urls().clinic}/account`);
  await doctor.getByRole('link', { name: 'افتح القوالب والباقات' }).click();
  const page = doctor.getByTestId('templates');
  await expect(page).toContainText('لا قوالب بعد');
  await lookAtAll(doctor, 'templates-empty');
  await page.getByRole('button', { name: 'قالب جديد' }).first().click();
  await editor().getByRole('textbox', { name: /^الاسم/ }).fill(TEMPLATE);
  await editor().getByRole('combobox', { name: 'أضف دواء' }).fill(SYRUP);
  await doctor
    .getByRole('option', { name: new RegExp(SYRUP) })
    .first()
    .click();
  const line = doctor.getByTestId('line-editor');
  await line.getByRole('button', { name: /^5 مل/ }).click();
  await press(line, '3 مرات');
  await press(line, '5 أيام');
  await lookAtAll(doctor, 'template-editor');
  await press(line, 'تم');
  await press(editor(), 'احفظ');
  await expect(editor()).toHaveCount(0);
  await expect(rows()).toContainText(TEMPLATE);
  await expect(rows()).toContainText(SYRUP);
});

test('(3) a visit’s plan becomes a bundle, and is written further', async () => {
  const { id } = await begin(0);
  await expectCall(doctor, 200, 'POST', `/clinical/visits/${id}/diagnoses`, {
    ...command(),
    kind: 'free_text',
    text: 'التهاب بلعوم',
    certainty: 'confirmed',
  });
  const draft = await expectCall<Prescription>(
    doctor,
    200,
    'POST',
    `/clinical/visits/${id}/prescriptions`,
    { commandId: crypto.randomUUID() },
  );
  const free = (name: string, instruction: string) => ({
    id: crypto.randomUUID(),
    drug: null,
    freeText: { name, instruction },
    dose: null,
    quantity: null,
    note: null,
  });
  await expectCall(doctor, 200, 'PUT', `/clinical/prescriptions/${draft.id}`, {
    ...command(),
    expectVersion: draft.version,
    lines: [free('شاي بالعسل', 'كوب مساءً'), free(PENICILLIN, 'حبة كل 8 ساعات · 7 أيام')],
    advice: null,
  });
  await doctor.goto(`${urls().clinic}/visits/${id}`);
  await press(doctor, 'باقة');
  await expect(dialog()).toContainText('لا باقات بعد');
  await lookAtAll(doctor, 'bundle-none');
  await press(dialog(), 'احفظ خطة هذه الزيارة');
  await dialog().getByRole('textbox', { name: /^الاسم/ }).fill(BUNDLE);
  await lookAtAll(doctor, 'bundle-save');
  await press(dialog(), 'احفظ');
  await expect(dialog()).toHaveCount(0);

  await doctor.goto(`${urls().clinic}/account/templates`);
  await doctor.getByRole('tab', { name: /^باقات الخطة/ }).click();
  await expect(rows()).toContainText('تشخيص · دواءان');
  await press(rows(), /^عدّل/);
  await editor()
    .getByRole('textbox', { name: /^نصائح/ })
    .fill(ADVICE);
  await press(editor(), 'أسبوع');
  await editor()
    .getByRole('checkbox', { name: /^شاركها/ })
    .click();
  await lookAtAll(doctor, 'bundle-editor');
  await press(editor(), 'احفظ');
  await expect(rows()).toContainText('نصائح · متابعة بعد أسبوع');
  await expect(rows()).toContainText('مشتركة مع العيادة');
  await lookAtAll(doctor, 'bundles');
});

test('(4) it joins the visit without the drug that meets an allergy, and is taken back', async () => {
  const { id } = await begin(1);
  await expectCall(doctor, 200, 'POST', `/clinical/patients/${world.charts[1]?.id ?? ''}/history`, {
    type: 'allergy',
    agent: 'بنسلين',
    reaction: 'طفح',
    severity: 'severe',
  });
  await doctor.goto(`${urls().clinic}/visits/${id}`);
  await press(doctor, 'باقة');
  await expect(dialog()).toContainText(BUNDLE);
  await lookAtAll(doctor, 'bundle-pick');
  await press(dialog(), `اختر «${BUNDLE}»`);
  await expect(doctor.getByTestId('bundle-allergy')).toContainText('بنسلين');
  await expect(
    doctor.getByTestId('bundle-allergy').getByRole('checkbox', { name: /مع ذلك/ }),
  ).not.toBeChecked();
  await lookAtAll(doctor, 'bundle-apply');
  await press(dialog(), 'أضف ما عدا دواء الحساسية');
  await expect(dialog()).toHaveCount(0);
  await expect(applied()).toContainText(`أُضيفت باقة «${BUNDLE}»`);
  await expect(applied()).toContainText(PENICILLIN);
  await expect(doctor.getByTestId('visit-prescriptions')).toContainText('وصفة · مسودة');
  await expect(doctor.locator('textarea').filter({ hasText: ADVICE })).toHaveCount(1);
  await lookAtAll(doctor, 'bundle-applied');

  await press(applied(), `تراجع عن باقة «${BUNDLE}»`);
  await expect(applied()).toHaveCount(0);
  await expect(doctor.locator('textarea').filter({ hasText: ADVICE })).toHaveCount(0);
  await expect(doctor.getByTestId('visit-prescriptions')).toContainText('لا وصفة');
});

test('(5) it joins a prescription too; the owner sees the clinic’s drugs', async () => {
  const { id } = await begin(2);
  await doctor.goto(`${urls().clinic}/visits/${id}`);
  await doctor
    .getByTestId('visit-prescriptions')
    .getByRole('button', { name: 'وصفة جديدة' })
    .click();
  const drugs = doctor.getByTestId('rx-drugs');
  await expect(drugs).toContainText('لا أدوية بعد');
  await press(doctor, 'باقة');
  await press(dialog(), `اختر «${BUNDLE}»`);
  await press(dialog(), 'أضف الكل');
  await expect(dialog()).toHaveCount(0);
  await expect(drugs.locator('[data-line]')).toHaveCount(2);
  await expect(applied()).toContainText(BUNDLE);
  await lookAtAll(doctor, 'bundle-in-rx');

  await owner.goto(`${urls().clinic}/settings`);
  await owner.getByRole('link', { name: 'أدوية العيادة' }).click();
  await expect(owner.getByTestId('template-row')).toContainText(SYRUP);
});
