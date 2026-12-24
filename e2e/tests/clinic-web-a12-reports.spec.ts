// Slice A-12-05: the reports on clinic web against the built API, a real database and real storage
// (spec A-12 criteria 1–6, 27, 30, 43, 55, 56 as seen on screen; drawings `A12Home`, `A12Report`,
// `A12Files`). In the twenty-seventh seeded clinic, with one invoice paid today and one owed by an
// installment due today, in order: (1) the owner opens this month's money, whose figure is the same on
// the card, in the report and over its rows; (2) opens an invoice from its row; (3) takes the report
// as an Excel file and downloads it from «ملفاتي»; (4) the receptionist, on a phone, calls about the
// installment, and the owner reads what came of it. Every screen is axe clean in light and dark.
import { type Browser, devices, expect, type Page, test } from '@playwright/test';
import type {
  BillingSettings,
  Branch,
  BranchList,
  Invoice,
  MemberAdded,
  PatientChart,
  RatesNow,
  SessionView,
  TotpEnrolStart,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلة-التقارير';
// A seed no other journey or seed script uses: equal seeds give equal phones (409 on consume).
const random = createRandom(2027_01_12);
const person = (sex: 'male' | 'female') =>
  generatePersonName(random, { sex, adult: true, region: 'aleppo' });
const nameOf = (n: { given: string; family: string }) => `${n.given} ${n.family}`;

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const CONTEXT = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
const PRICE = '150000';
let owner: Page;
let reception: Page;
let home: Branch;
const patients: string[] = [];

async function enrol(target: Page) {
  const start = await expectCall<TotpEnrolStart>(target, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(target, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

/** A member invited by the owner signs in on a page of their own. */
async function invite(browser: Browser, role: 'doctor' | 'receptionist', width: number) {
  const added = await expectCall<MemberAdded>(owner, 201, 'POST', '/team/members', {
    name: nameOf(person('male')),
    phone: generatePhone(random, 'SY'),
    roles: [{ role, branchId: role === 'doctor' ? null : home.id }],
  });
  const context = await browser.newContext({ ...CONTEXT, viewport: { width, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${urls().clinic}/sign-in`);
  const token = new URL(added.link.url).hash.slice(1);
  const session: SessionView = await consumeSetupLink(page, token, PASSWORD);
  if (session.mfaRequired && session.mfa !== 'verified') await enrol(page);
  return { page, memberId: added.member.id };
}

/** An issued invoice of one service for a new patient. */
async function invoiceFor(doctorMemberId: string, serviceId: string): Promise<Invoice> {
  const n = person('female');
  patients.push(nameOf(n));
  const chart = await expectCall<PatientChart>(owner, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    givenName: n.given,
    familyName: n.family,
    contactPhone: generatePhone(random, 'SY'),
    sex: 'female',
    age: { value: 34, unit: 'years' },
  });
  const now = () => ({ commandId: crypto.randomUUID(), deviceTime: new Date().toISOString() });
  const draft = await expectCall<Invoice>(owner, 201, 'POST', '/billing/invoices', {
    ...now(),
    patientId: chart.id,
    branchId: home.id,
    doctorMemberId,
  });
  const priced = await expectCall<Invoice>(owner, 200, 'PUT', `/billing/invoices/${draft.id}`, {
    expectVersion: draft.version,
    lines: [{ serviceId, quantity: 1 }],
  });
  return expectCall<Invoice>(owner, 200, 'POST', `/billing/invoices/${draft.id}/issue`, {
    ...now(),
    expectVersion: priced.version,
  });
}

const damascusDay = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Damascus' }).format(new Date());

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({
    ...CONTEXT,
    acceptDownloads: true,
    viewport: { width: 1440, height: 1000 },
  });
  owner = await context.newPage();
  const clinic = seeded().clinics[26];
  if (!clinic) throw new Error('the twenty-seventh seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.owner.token, PASSWORD);
  await enrol(owner);
  const { active } = await expectCall<BranchList>(owner, 200, 'GET', '/branches');
  if (!active[0]) throw new Error('the clinic has no branch');
  home = active[0];
  await expectCall(owner, 200, 'POST', '/me/switch', {
    tenantId: clinic.tenantId,
    branchId: home.id,
  });
  const doctor = await invite(browser, 'doctor', 1440);
  await doctor.page.context().close();
  reception = (await invite(browser, 'receptionist', 390)).page;

  await registerDevice(owner, 'استقبال التقارير');
  const settings = await expectCall<BillingSettings>(owner, 200, 'GET', '/billing/settings');
  await expectCall(owner, 200, 'PUT', '/billing/settings', {
    expectVersion: settings.version,
    cashUnits: [
      { currency: 'SYP', unit: '10' },
      { currency: 'TRY', unit: '1' },
      { currency: 'USD', unit: '1' },
    ],
  });
  for (const [currency, receive, give] of [
    ['SYP', '145.25', '144.50'],
    ['TRY', '41.80', '41.80'],
  ])
    await expectCall(owner, 201, 'POST', '/billing/rates', {
      currency,
      scope: 'clinic',
      receive,
      give,
    });
  await expectCall(owner, 201, 'POST', '/billing/sessions', {
    branchId: home.id,
    float: [{ currency: 'SYP', minor: '5000000' }],
  });
  const service = await expectCall<{ id: string }>(owner, 201, 'POST', '/billing/services', {
    name: 'معاينة',
    currency: 'SYP',
    price: PRICE,
  });

  const paid = await invoiceFor(doctor.memberId, service.id);
  const rates = await expectCall<RatesNow>(
    owner,
    200,
    'GET',
    `/billing/rates/now?branchId=${home.id}`,
  );
  await expectCall(owner, 201, 'POST', '/billing/payments', {
    commandId: crypto.randomUUID(),
    deviceTime: new Date().toISOString(),
    kind: 'payment',
    invoiceIds: [paid.id],
    tenders: [{ currency: 'SYP', amount: PRICE }],
    changeCurrencies: [],
    ratesSeen: rates.rates.flatMap((t) => (t.current ? [t.current.id] : [])),
  });
  const owed = await invoiceFor(doctor.memberId, service.id);
  await expectCall(owner, 200, 'PUT', `/billing/invoices/${owed.id}/plan`, {
    expectVersion: owed.version,
    downPayment: '0',
    installments: [{ dueDate: damascusDay(), amount: PRICE }],
  });
});

/** «هذا الشهر»: the page opens on the last one in a month's first days. */
async function thisMonth(page: Page) {
  await page.getByRole('combobox', { name: 'المدة' }).click();
  await page.getByRole('option', { name: 'هذا الشهر' }).click();
}

const AMOUNT = /[\d,]+\.\d{2}/;
const amountIn = async (text: Promise<string | null>) => AMOUNT.exec((await text) ?? '')?.[0];
const rows = () => owner.getByTestId('report-rows');

test('(1) one figure on the card, in the report and over its rows', async () => {
  await owner.goto(urls().clinic);
  await owner.getByRole('navigation').getByRole('link', { name: 'التقارير' }).click();
  await expect(owner.getByRole('heading', { name: 'التقارير', level: 1 })).toBeVisible();
  await thisMonth(owner);
  const card = owner.getByTestId('report-card-revenue');
  await expect(card).toContainText(/10\.3\d/);
  const collected = await amountIn(card.textContent());
  await look(owner, 'a12-home');
  await card.click();
  await expect(owner.getByRole('heading', { name: 'الإيراد والتحصيل', level: 1 })).toBeVisible();
  await expect(owner.getByTestId('report-summary')).toContainText('مقارنةً بـ');
  await expect(owner.getByTestId('reconciliation')).toContainText('الحساب متطابق');
  await look(owner, 'a12-revenue');
  await owner
    .getByRole('button', { name: /التحصيل/ })
    .first()
    .click();
  await expect(rows()).toContainText('مجموع صف واحد');
  await expect(rows()).toContainText(patients[0] ?? '');
  await expect(rows()).not.toContainText(patients[1] ?? '');
  expect(await amountIn(rows().textContent())).toBe(collected);
  await look(owner, 'a12-rows');
});

test('(2) a row opens its document and leads back to the list', async () => {
  await rows().getByRole('listitem').getByRole('button').click();
  const receipt = owner.getByRole('dialog', { name: /إيصال/ });
  await expect(receipt).toContainText('1,500.00 ل.س');
  await look(owner, 'a12-receipt');
  await receipt.getByRole('button', { name: 'افتح الفاتورة' }).click();
  await expect(owner.getByTestId('invoice-drawer')).toContainText('مدفوعة');
  await owner.keyboard.press('Escape');
  await expect(rows()).toContainText('مجموع صف واحد');
  await owner.keyboard.press('Escape');
  await expect(rows()).toHaveCount(0);
});

test('(3) the report as an Excel file', async () => {
  await owner.getByRole('button', { name: 'تصدير', exact: true }).click();
  const dialog = owner.getByRole('dialog', { name: 'تصدير التقرير' });
  await expect(dialog).toContainText('الإيراد والتحصيل');
  await look(owner, 'a12-export');
  await dialog.getByRole('button', { name: 'جهّز الملف' }).click();
  await expect(dialog).toHaveCount(0);
  await owner.getByRole('link', { name: 'افتح ملفاتي' }).click();
  await expect(owner.getByTestId('report-file-ready')).toHaveCount(1, { timeout: 60_000 });
  await look(owner, 'a12-files');
  const [file] = await Promise.all([
    owner.waitForEvent('download'),
    owner.getByRole('button', { name: 'نزّل ملف الإيراد والتحصيل' }).click(),
  ]);
  expect(file.suggestedFilename()).toMatch(/^revenue-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const head: Buffer[] = [];
  for await (const chunk of await file.createReadStream()) head.push(chunk as Buffer);
  // A workbook is a zip.
  expect(Buffer.concat(head).subarray(0, 2).toString('latin1')).toBe('PK');
});

test('(4) reception logs a call, and the owner reads it', async () => {
  await reception.goto(`${urls().clinic}/reports/installments`);
  const calls = (page: Page) => page.getByTestId('calls');
  await reception.getByRole('button', { name: 'ما يستحق في المدة' }).click();
  await thisMonth(reception);
  await expect(calls(reception)).toContainText(patients[1] ?? '');
  await expect(reception.getByRole('button', { name: 'تصدير', exact: true })).toHaveCount(0);
  await look(reception, 'a12-calls-phone');
  await calls(reception)
    .getByRole('button', { name: /^سجّل اتصالًا/ })
    .click();
  const dialog = reception.getByRole('dialog', { name: 'تسجيل اتصال' });
  await dialog.getByRole('radio', { name: 'الرقم خاطئ' }).click();
  await look(reception, 'a12-call-phone');
  await dialog.getByRole('button', { name: 'حفظ' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(calls(reception)).toContainText('الرقم خاطئ');

  await owner.goto(`${urls().clinic}/reports/installments`);
  await owner.getByRole('button', { name: 'ما يستحق في المدة' }).click();
  await expect(calls(owner)).toContainText('الرقم خاطئ');
  await look(owner, 'a12-calls');
});
