// Slice A-03-10: the owner's patient tools on clinic web against the built API and a real database
// (spec A-03 verification contract, "Screens"; criteria 8, 11, 14, 15, 17, 34–41 as seen on
// screen). The sixth seeded clinic's owner, in order: (1) merges two charts of one person and the
// merged number then leads to the kept chart; (2) turns «مرضاي فقط» on, and a doctor no longer
// finds nor opens a chart they do not treat (search and the direct link); (3) adds «جهة الإحالة»
// (searchable; a text field, since choices are never searchable, OD-146), fills it on a
// registration and finds the chart by it; (4) the limit full at 20. Every screen is axe clean in
// light and dark (`look()`); the fields page also at tablet and phone width.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type {
  MemberAdded,
  PatientChart,
  PatientFieldDefinitions,
  SessionView,
  TotpEnrolStart,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلة-أدوات-المالك';
// Its own seed, so no phone is shared with another spec.
const random = createRandom(2026_12_10);
const name = (sex: 'male' | 'female') =>
  generatePersonName(random, { sex, adult: true, region: 'aleppo' });

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
let owner: BrowserContext;
let page: Page;
let doctorContext: BrowserContext;
let doctorPage: Page;

const twin = name('female');
const kept = { phone: generatePhone(random, 'SY') };
const merged = { phone: generatePhone(random, 'SY') };
let keptChart: PatientChart;
let mergedChart: PatientChart;

const register = (body: Record<string, unknown>) =>
  expectCall<PatientChart>(page, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    sex: 'female',
    age: { value: 34, unit: 'years' },
    ...body,
  });

/** The two-step enrolment through the API, from the page's own session. */
async function enrol(target: Page) {
  const start = await expectCall<TotpEnrolStart>(target, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(target, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

test.beforeAll(async ({ browser }) => {
  owner = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  page = await owner.newPage();
  const clinic = seeded().clinics[5]?.owner;
  if (!clinic) throw new Error('the sixth seeded clinic is missing');
  await page.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(page, clinic.token, PASSWORD);
  await enrol(page);
  // Two charts of one person: the older is kept by default.
  keptChart = await register({
    givenName: twin.given,
    fatherName: twin.father,
    familyName: twin.family,
    contactPhone: kept.phone,
  });
  mergedChart = await register({
    givenName: twin.given,
    fatherName: twin.father,
    familyName: twin.family,
    contactPhone: merged.phone,
    acknowledgedCandidateIds: [keptChart.id],
  });
});

test.afterAll(async () => {
  await doctorContext.close();
  await owner.close();
});

test('(1) the owner merges two charts; the merged number opens the kept chart', async () => {
  await page.goto(`${urls().clinic}/patients/${keptChart.id}`);
  await page.getByRole('button', { name: 'المزيد' }).click();
  await page.getByRole('menuitem', { name: /دمج مع ملف آخر/ }).click();
  await expect(
    page.getByRole('heading', { name: 'دمج ملفين للمريض نفسه', level: 1 }),
  ).toBeVisible();
  await page
    .getByRole('searchbox', { name: 'ابحث عن الملف الآخر' })
    .fill(String(mergedChart.fileNumber));
  const list = page.getByRole('list', { name: 'ملفات للدمج' }).or(page.getByLabel('ملفات للدمج'));
  await expect(list.getByText(String(mergedChart.fileNumber)).first()).toBeVisible();
  await look(page, 'a03-merge-pick');
  await list.getByRole('button', { name: 'اختيار' }).first().click();
  await expect(page.getByRole('heading', { name: '2. أي ملف يبقى؟' })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'هاتف التواصل' })).toBeVisible();
  await look(page, 'a03-merge-compare');
  const label = `دمج ${String(mergedChart.fileNumber)} في ${String(keptChart.fileNumber)}`;
  await page.getByRole('button', { name: label }).click();
  const ask = page.getByRole('alertdialog');
  await expect(
    ask.getByText(
      `دمج الملف ${String(mergedChart.fileNumber)} في الملف ${String(keptChart.fileNumber)}؟`,
    ),
  ).toBeVisible();
  await look(page, 'a03-merge-confirm');
  await ask.getByRole('button', { name: 'دمج نهائيًا' }).click();
  await expect(
    page.getByText(
      `دُمج الملف ${String(mergedChart.fileNumber)} في الملف ${String(keptChart.fileNumber)}`,
    ),
  ).toBeVisible();
  await look(page, 'a03-merge-done');
  // The merged number, searched, leads to the kept chart.
  await page.goto(`${urls().clinic}/patients`);
  await page.getByRole('searchbox').first().fill(String(mergedChart.fileNumber));
  const row = page.locator(`a[href="/patients/${keptChart.id}"]`).first();
  await expect(row).toBeVisible();
  await row.click();
  await expect(page).toHaveURL(`${urls().clinic}/patients/${keptChart.id}`);
});

test('(2) «مرضاي فقط» hides a chart from a doctor, in search and by its link', async ({
  browser,
}) => {
  const doctor = name('male');
  const added = await expectCall<MemberAdded>(page, 201, 'POST', '/team/members', {
    name: `${doctor.given} ${doctor.family}`,
    phone: generatePhone(random, 'SY'),
    roles: [{ role: 'doctor', branchId: null }],
  });
  doctorContext = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  doctorPage = await doctorContext.newPage();
  await doctorPage.goto(`${urls().clinic}/sign-in`);
  const session: SessionView = await consumeSetupLink(
    doctorPage,
    new URL(added.link.url).hash.slice(1),
    PASSWORD,
  );
  if (session.mfaRequired && session.mfa !== 'verified') await enrol(doctorPage);
  // One chart the doctor treats, one they do not.
  const mine = name('female');
  const theirs = name('female');
  const treated = await register({
    givenName: mine.given,
    fatherName: mine.father,
    familyName: mine.family,
    contactPhone: generatePhone(random, 'SY'),
    treatingDoctorIds: [added.member.id],
  });
  const other = await register({
    givenName: theirs.given,
    fatherName: theirs.father,
    familyName: theirs.family,
    contactPhone: generatePhone(random, 'SY'),
  });

  await page.goto(`${urls().clinic}/settings`);
  const card = page.getByTestId('my-patients');
  await expect(card.getByRole('heading', { name: 'مرضاي فقط' })).toBeVisible();
  await expect(card.getByText('أثر الإعداد')).toBeVisible();
  await look(page, 'a03-my-patients-off');
  await card.getByRole('switch', { name: 'يرى الطبيب ملفات مرضاه فقط' }).click();
  await expect(card.getByText('فُعّل «مرضاي فقط»')).toBeVisible();
  await look(page, 'a03-my-patients-saved');

  await doctorPage.goto(`${urls().clinic}/patients`);
  const box = doctorPage.getByRole('searchbox').first();
  await box.fill(theirs.given);
  await expect(doctorPage.locator(`a[href="/patients/${other.id}"]`)).toHaveCount(0);
  await box.fill(mine.given);
  await expect(doctorPage.locator(`a[href="/patients/${treated.id}"]`).first()).toBeVisible();
  await doctorPage.goto(`${urls().clinic}/patients/${other.id}`);
  await expect(doctorPage.getByRole('heading', { level: 1 })).toContainText('لا يوجد هذا الملف');
});

test('(3) the owner adds «جهة الإحالة»; a registration fills it and search finds the chart by it', async () => {
  await page.goto(`${urls().clinic}/settings/patient-fields`);
  await expect(page.getByRole('heading', { name: 'حقول ملف المريض', level: 1 })).toBeVisible();
  await expect(page.getByText('لا حقول بعد')).toBeVisible();
  await look(page, 'a03-fields-empty');
  await page.getByRole('button', { name: 'حقل جديد' }).first().click();
  const panel = page.getByTestId('field-panel');
  // Required fields: their names carry the asterisk, so by role (as the A-03-09 journeys).
  await panel.getByRole('textbox', { name: 'الاسم بالعربية', exact: true }).fill('جهة الإحالة');
  await panel.getByRole('textbox', { name: 'القسم', exact: true }).fill('الإحالة');
  await panel.getByRole('switch', { name: 'قابل للبحث' }).click();
  await look(page, 'a03-fields-new');
  await panel.getByRole('button', { name: 'حفظ الحقل' }).click();
  await expect(panel).toBeHidden();
  await expect(
    page.getByLabel('الإحالة', { exact: true }).getByText('جهة الإحالة', { exact: true }).first(),
  ).toBeVisible();
  await look(page, 'a03-fields-list');

  const patient = name('male');
  const referral = 'مستوصف الكلاسة';
  await page.goto(`${urls().clinic}/patients`);
  await page.getByRole('button', { name: 'مريض جديد' }).click();
  const form = page.getByTestId('patient-form');
  await form.getByRole('textbox', { name: 'الاسم', exact: true }).fill(patient.given);
  await form.getByLabel('اسم الأب', { exact: true }).fill(patient.father);
  await form
    .getByRole('textbox', { name: 'هاتف التواصل', exact: true })
    .fill(generatePhone(random, 'SY'));
  await form.getByRole('radio', { name: 'ذكر' }).click();
  await form
    .getByRole('radio', { name: 'العمر فقط' })
    .or(form.getByRole('button', { name: 'العمر فقط' }))
    .first()
    .click();
  await form.getByRole('spinbutton', { name: 'العمر', exact: true }).fill('40');
  await form.getByLabel('جهة الإحالة', { exact: true }).fill(referral);
  await form.getByRole('button', { name: 'حفظ الملف' }).click();
  await expect(form.getByText(/سُجّل الملف \d+/)).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto(`${urls().clinic}/patients`);
  await page.getByRole('searchbox').first().fill(referral);
  await expect(page.getByText(patient.given).first()).toBeVisible();
});

test('(4) at 20 fields «حقل جديد» is disabled and says why', async () => {
  const list = await expectCall<PatientFieldDefinitions>(
    page,
    200,
    'GET',
    '/patients/fields/definitions',
  );
  for (let i = list.limits.used; i < list.limits.max; i += 1) {
    await expectCall(page, 201, 'POST', '/patients/fields', {
      label: `حقل إداري ${String(i)}`,
      type: 'text',
      section: 'إداري',
      viewRoles: ['owner'],
    });
  }
  await page.goto(`${urls().clinic}/settings/patient-fields`);
  await expect(page.getByText('وصلت إلى 20 حقلًا')).toBeVisible();
  await expect(page.getByRole('button', { name: 'حقل جديد' }).first()).toBeDisabled();
  await look(page, 'a03-fields-full');
  for (const width of [1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('heading', { name: 'حقول ملف المريض', level: 1 })).toBeVisible();
    await look(page, `a03-fields-${String(width)}`);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
});
