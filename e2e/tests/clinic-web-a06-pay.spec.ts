// Slice A-06-11a: the invoice drawer and the payment dialog on clinic web against the built API and
// a real database (spec A-06 criteria 11–18, 39–42 as seen on screen; screen contract rows
// «الفاتورة» and «الدفع»). The fourteenth seeded clinic's owner, on a registered reception device
// with an open drawer, today's rates (145.25 / 144.50 pounds and 41.80 lira per dollar) and two
// priced services, in order: (1) opens an invoice from a chart, chooses the doctor, adds a pound
// service and a dollar-priced one (2,226.25 SYP), issues and pays 10 USD and 800 SYP, and is told
// to hand back 30 SYP (the spec's worked example); (2) a part payment leaves a balance and
// «دفع الباقي»; (3) a deposit on a draft locks its currency; (4) a rate entered while the dialog
// is open reaches it through the rates signal before the payment is sent. The queue card's button waits for OD-219. Every
// drawer and dialog is axe clean in light and dark (`look()`).
import { devices, expect, type Locator, type Page, test } from '@playwright/test';
import type {
  BillingSettings,
  Branch,
  BranchList,
  MemberAdded,
  PatientChart,
  SessionView,
  TotpEnrolStart,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { catchPrints, printed } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلة-الدفع';
// A seed no other journey or seed script uses: equal seeds give equal phones (409 on consume).
const random = createRandom(2026_12_21);
const person = (sex: 'male' | 'female') =>
  generatePersonName(random, { sex, adult: true, region: 'aleppo' });

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
let page: Page;
let home: Branch;
let doctorName: string;
const charts: PatientChart[] = [];

async function enrol(target: Page) {
  const start = await expectCall<TotpEnrolStart>(target, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(target, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

const rate = (receive: string, give: string) =>
  expectCall(page, 201, 'POST', '/billing/rates', {
    currency: 'SYP',
    scope: 'clinic',
    receive,
    give,
  });

test.beforeAll(async ({ browser }) => {
  const owner = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  page = await owner.newPage();
  // A real print blocks headless Chromium: the receipt prints into the tab instead.
  await catchPrints(page);
  const clinic = seeded().clinics[13];
  if (!clinic) throw new Error('the fourteenth seeded clinic is missing');
  await page.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(page, clinic.owner.token, PASSWORD);
  await enrol(page);
  const branches = await expectCall<BranchList>(page, 200, 'GET', '/branches');
  const first = branches.active[0];
  if (!first) throw new Error('the clinic has no branch');
  home = first;
  await expectCall(page, 200, 'POST', '/me/switch', {
    tenantId: clinic.tenantId,
    branchId: home.id,
  });

  // The doctor accepts the invitation in a context of their own, so the chart lists them.
  const doctor = person('male');
  doctorName = `${doctor.given} ${doctor.family}`;
  const added = await expectCall<MemberAdded>(page, 201, 'POST', '/team/members', {
    name: doctorName,
    phone: generatePhone(random, 'SY'),
    roles: [{ role: 'doctor', branchId: null }],
  });
  const doctorContext = await browser.newContext(DESKTOP);
  const doctorPage = await doctorContext.newPage();
  await doctorPage.goto(`${urls().clinic}/sign-in`);
  const session: SessionView = await consumeSetupLink(
    doctorPage,
    new URL(added.link.url).hash.slice(1),
    PASSWORD,
  );
  if (session.mfaRequired && session.mfa !== 'verified') await enrol(doctorPage);
  await doctorContext.close();

  // Reception takes money from a registered device with its own drawer open (OD-180).
  await registerDevice(page, 'استقبال الدفع');
  const settings = await expectCall<BillingSettings>(page, 200, 'GET', '/billing/settings');
  await expectCall(page, 200, 'PUT', '/billing/settings', {
    expectVersion: settings.version,
    cashUnits: [
      { currency: 'SYP', unit: '10' },
      { currency: 'TRY', unit: '1' },
      { currency: 'USD', unit: '1' },
    ],
  });
  await rate('145.25', '144.50');
  await expectCall(page, 201, 'POST', '/billing/rates', {
    currency: 'TRY',
    scope: 'clinic',
    receive: '41.80',
    give: '41.80',
  });
  await expectCall(page, 201, 'POST', '/billing/sessions', {
    branchId: home.id,
    float: [{ currency: 'SYP', minor: '5000000' }],
  });
  await expectCall(page, 201, 'POST', '/billing/services', {
    name: 'معاينة',
    currency: 'SYP',
    price: '150000',
  });
  await expectCall(page, 201, 'POST', '/billing/services', {
    name: 'تصوير شعاعي',
    currency: 'USD',
    price: '500',
  });
  for (const sex of ['female', 'male', 'female'] as const) {
    const n = person(sex);
    charts.push(
      await expectCall<PatientChart>(page, 201, 'POST', '/patients', {
        id: crypto.randomUUID(),
        givenName: n.given,
        familyName: n.family,
        contactPhone: generatePhone(random, 'SY'),
        sex,
        age: { value: 34, unit: 'years' },
      }),
    );
  }
});

const drawer = () => page.getByTestId('invoice-drawer');
const dialog = () => page.getByTestId('pay-dialog');
const tender = (currency: string): Locator =>
  dialog().locator(`[data-slot="tender"][data-currency="${currency}"]:not([data-non-cash])`);

/** The chart's «فاتورة», the doctor, then the services by name. */
async function openFromChart(chart: PatientChart, services: readonly string[]) {
  await page.goto(`${urls().clinic}/patients/${chart.id}`);
  await page.getByRole('button', { name: 'فاتورة', exact: true }).click();
  await drawer().getByRole('combobox', { name: 'الطبيب' }).click();
  await page.getByRole('option', { name: doctorName }).click();
  await drawer().getByRole('button', { name: 'فتح الفاتورة' }).click();
  await expect(drawer()).toContainText('فاتورة جديدة');
  for (const name of services) {
    await drawer().getByRole('combobox', { name: 'أضف خدمة' }).click();
    await page.getByRole('option', { name: new RegExp(name) }).click();
    await expect(drawer().getByRole('listitem').filter({ hasText: name })).toBeVisible();
  }
}

test('(1) a mixed payment with change in pounds: the spec’s worked example', async () => {
  const chart = charts[0];
  if (!chart) throw new Error('no chart');
  await openFromChart(chart, ['معاينة', 'تصوير شعاعي']);
  await expect(drawer()).toContainText('2,226.25');
  await expect(drawer()).toContainText('145.25');
  await look(page, 'a06-invoice-draft');
  await drawer().getByRole('button', { name: 'إصدار ودفع' }).click();
  await expect(dialog()).toBeVisible();
  await expect(tender('USD')).toContainText('نقبض 145.25 ل.س لكل دولار');
  await tender('USD').getByRole('spinbutton').first().fill('10');
  await tender('SYP').getByRole('spinbutton').first().fill('800');
  await expect(dialog().locator('[data-slot="pay-change"]')).toContainText('30.00 ل.س');
  await look(page, 'a06-pay-change');
  await printed(page, () =>
    dialog().getByRole('button', { name: 'قبض وطباعة الإيصال', exact: true }).click(),
  );
  const saved = page.getByTestId('pay-saved');
  await expect(saved).toContainText('تم القبض');
  await expect(saved.locator('[data-slot="pay-saved-change"]')).toContainText('30.00 ل.س');
  await look(page, 'a06-pay-saved');
  await saved.getByRole('button', { name: 'تم' }).click();
  await expect(drawer()).toContainText('مدفوعة');
});

test('(2) a part payment leaves a balance and «دفع الباقي»', async () => {
  const chart = charts[1];
  if (!chart) throw new Error('no chart');
  await openFromChart(chart, ['معاينة']);
  await drawer().getByRole('button', { name: 'إصدار ودفع' }).click();
  await tender('SYP').getByRole('spinbutton').first().fill('1000');
  await expect(dialog().locator('[data-slot="pay-remainder"]')).toContainText('500.00 ل.س');
  await printed(page, () =>
    dialog().getByRole('button', { name: 'قبض وطباعة الإيصال', exact: true }).click(),
  );
  await page.getByTestId('pay-saved').getByRole('button', { name: 'تم' }).click();
  await expect(drawer().getByRole('button', { name: 'دفع الباقي' })).toBeVisible();
  await expect(drawer()).toContainText('500.00 ل.س');
  await look(page, 'a06-invoice-partly-paid');
});

test('(3) a deposit on a draft locks its currency', async () => {
  const chart = charts[2];
  if (!chart) throw new Error('no chart');
  await openFromChart(chart, ['معاينة']);
  await drawer().getByRole('button', { name: 'المزيد' }).click();
  await page.getByRole('menuitem', { name: 'عربون على المسودة' }).click();
  // The title is the dialog's heading, outside the body: its explanation says it is a deposit.
  await expect(dialog()).toContainText('يُقبض العربون');
  await tender('SYP').getByRole('spinbutton').first().fill('500');
  await printed(page, () =>
    dialog().getByRole('button', { name: 'قبض وطباعة الإيصال', exact: true }).click(),
  );
  await expect(page.getByTestId('pay-saved')).toContainText('تم قبض العربون');
  await page.getByTestId('pay-saved').getByRole('button', { name: 'تم' }).click();
  await expect(drawer()).toContainText('العملة مقفلة: على المسودة عربون.');
  await expect(
    drawer().locator('[data-slot="invoice-payment"][data-kind="deposit"]'),
  ).toBeVisible();
});

test('(4) a rate entered while the dialog is open reaches it before the payment', async () => {
  await page.goto(`${urls().clinic}/billing`);
  // The part-paid invoice of (2): its row opens the drawer with the dialog over it.
  await page.getByRole('button', { name: 'دفع', exact: true }).first().click();
  await expect(dialog()).toBeVisible();
  await tender('SYP').getByRole('spinbutton').first().fill('500');
  await rate('146.00', '145.00');
  // The rates signal refetches them: the dialog works with the new rate, so the server agrees with
  // what it sends. Missing the signal is the 409 `rates_changed` question (page test, gap 19).
  await expect(tender('USD')).toContainText('نقبض 146.00 ل.س لكل دولار');
  await look(page, 'a06-pay-new-rate');
  await printed(page, () =>
    dialog().getByRole('button', { name: 'قبض وطباعة الإيصال', exact: true }).click(),
  );
  await expect(page.getByTestId('pay-saved')).toContainText('تم القبض');
});
