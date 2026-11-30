// Slice A-03-09: reception's patient screens on clinic web against the built API and a real
// database (spec A-03 verification contract, "Screens"; criteria 7, 9, 26, 29, 30, 31 as seen on
// screen). The fifth seeded clinic's owner, in order: (1) registers a patient on a phone that
// already has a holder, picks the relation and sees the file number, then «فرد آخر من العائلة»
// keeps the phone; (2) a registration like an existing chart is warned of it and opens that chart
// instead; (3) a name typed another way (the shared variant samples) finds its chart, with ↓ and
// Enter; (4) the owner archives a chart and restores it. Every screen is axe clean in light and
// dark (`look()`), «المرضى» also at tablet and phone width.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { PatientChart, TotpEnrolStart } from '@shifa/contracts';
import {
  createRandom,
  generatePersonName,
  generatePhone,
  NAME_VARIANT_SAMPLES,
} from '@shifa/testing';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلة-ملفات-المرضى';
// Its own seed, so no phone is shared with another spec.
const random = createRandom(2026_12_02);
const name = (sex: 'male' | 'female') =>
  generatePersonName(random, { sex, adult: true, region: 'aleppo' });

test.describe.configure({ mode: 'serial' });
test.setTimeout(150_000);

let context: BrowserContext;
let page: Page;
const holderPhone = generatePhone(random, 'SY');
const holder = name('male');
const child = name('female');
const [listed, typed] = NAME_VARIANT_SAMPLES.variants.hamza.spellings;
const variant = { ...name('male'), given: listed };
const variantPhone = generatePhone(random, 'SY');
let holderChart: PatientChart;
let variantChart: PatientChart;

const register = (body: Record<string, unknown>) =>
  expectCall<PatientChart>(page, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    sex: 'male',
    age: { value: 40, unit: 'years' },
    ...body,
  });

test.afterAll(async () => {
  await context.close();
});

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 1000 },
    locale: 'ar-SY',
    serviceWorkers: 'block',
  });
  page = await context.newPage();
  const owner = seeded().clinics[4]?.owner;
  if (!owner) throw new Error('the fifth seeded clinic is missing');
  await page.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(page, owner.token, PASSWORD);
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
  holderChart = await register({
    givenName: holder.given,
    fatherName: holder.father,
    familyName: holder.family,
    contactPhone: holderPhone,
  });
  variantChart = await register({
    givenName: variant.given,
    fatherName: variant.father,
    familyName: variant.family,
    contactPhone: variantPhone,
  });
});

async function fillNew(given: string, father: string, phone: string, sex: 'ذكر' | 'أنثى') {
  const form = page.getByTestId('patient-form');
  await form.getByRole('textbox', { name: 'الاسم', exact: true }).fill(given);
  await form.getByLabel('اسم الأب', { exact: true }).fill(father);
  await form.getByRole('textbox', { name: 'هاتف التواصل', exact: true }).fill(phone);
  await form.getByRole('radio', { name: sex }).click();
  await form
    .getByRole('radio', { name: 'العمر فقط' })
    .or(form.getByRole('button', { name: 'العمر فقط' }))
    .first()
    .click();
  await form.getByRole('spinbutton', { name: 'العمر', exact: true }).fill('9');
  return form;
}

test('(1) registers on a family phone with the relation, then another of the family', async () => {
  await page.goto(`${urls().clinic}/patients`);
  await expect(page.getByRole('heading', { name: 'المرضى', level: 1 })).toBeVisible();
  await look(page, 'a03-search-idle');
  await page.getByRole('button', { name: 'مريض جديد' }).click();
  const form = await fillNew(child.given, holder.given, holderPhone, 'أنثى');
  await expect(form.getByText('على هذا الهاتف عائلة من 1')).toBeVisible();
  // The holder's row links to their chart.
  await expect(
    form
      .locator(`a[href="/patients/${holderChart.id}"]`)
      .filter({ hasText: holderChart.displayName }),
  ).toBeVisible();
  await form.getByRole('combobox', { name: 'صلة المريض بصاحب الهاتف' }).click();
  await page.getByRole('option', { name: 'ابنة' }).click();
  await look(page, 'a03-register-family');
  await form.getByRole('button', { name: 'حفظ الملف' }).click();
  await expect(form.getByText(/سُجّل الملف \d+/)).toBeVisible();
  await look(page, 'a03-register-saved');
  await form.getByRole('button', { name: 'فرد آخر من العائلة' }).click();
  await expect(form.getByRole('textbox', { name: 'هاتف التواصل', exact: true })).not.toHaveValue(
    '',
  );
  await expect(form.getByRole('textbox', { name: 'الاسم', exact: true })).toHaveValue('');
});

test('(2) a registration like an existing chart is warned and opens that chart', async () => {
  await page.goto(`${urls().clinic}/patients`);
  await page.getByRole('button', { name: 'مريض جديد' }).click();
  const form = page.getByTestId('patient-form');
  await form.getByRole('textbox', { name: 'الاسم', exact: true }).fill(holder.given);
  await form.getByLabel('اسم الأب', { exact: true }).fill(holder.father);
  await form.getByLabel('الكنية', { exact: true }).fill(holder.family);
  await form.getByRole('textbox', { name: 'هاتف التواصل', exact: true }).fill(holderPhone);
  const box = form.getByRole('region', { name: 'ملفات مشابهة' });
  await expect(box).toBeVisible();
  await expect(
    box.getByText(`ملف ${String(holderChart.fileNumber)}`, { exact: true }).first(),
  ).toBeVisible();
  await look(page, 'a03-register-duplicate');
  await box.getByRole('button', { name: 'فتح الملف' }).first().click();
  await expect(page).toHaveURL(new RegExp(`/patients/${holderChart.id}$`));
  await expect(
    page.getByRole('heading', { level: 1, name: holderChart.displayName }),
  ).toBeVisible();
  await look(page, 'a03-chart-owner');
});

test('(3) a name typed another way finds its chart; ↓ and Enter open it', async () => {
  await page.goto(`${urls().clinic}/patients`);
  const box = page.getByLabel('ابحث عن مريض', { exact: true });
  await box.fill(`${typed} ${variant.family}`);
  const results = page
    .getByRole('list', { name: 'نتائج البحث' })
    .or(page.getByLabel('نتائج البحث'));
  await expect(results.first().locator(`a[href="/patients/${variantChart.id}"]`)).toBeVisible();
  await look(page, 'a03-search-results');
  await box.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/patients/${variantChart.id}$`));
  for (const [label, width, height] of [
    ['tablet', 768, 1024],
    ['phone', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(`${urls().clinic}/patients`);
    await page.getByLabel('ابحث عن مريض', { exact: true }).fill(variant.family);
    await expect(
      page.getByLabel('نتائج البحث').locator(`a[href="/patients/${variantChart.id}"]`),
    ).toBeVisible();
    await look(page, `a03-search-${label}`);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
});

test('(4) the owner archives a chart and restores it', async () => {
  await page.goto(`${urls().clinic}/patients/${variantChart.id}`);
  await page.getByRole('button', { name: 'المزيد' }).click();
  await page.getByRole('menuitem', { name: /أرشفة الملف/ }).click();
  const ask = page.getByRole('alertdialog');
  await expect(ask).toContainText(String(variantChart.fileNumber));
  await look(page, 'a03-chart-archive-ask');
  await ask.getByRole('button', { name: 'أرشفة الملف' }).click();
  await expect(page.getByText('هذا الملف مؤرشف')).toBeVisible();
  await look(page, 'a03-chart-archived');
  await page.getByRole('button', { name: 'استعادة الملف' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'استعادة الملف' }).click();
  await expect(page.getByText('هذا الملف مؤرشف')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'تعديل' })).toBeVisible();
});
