// Slice A-06-12: «صندوقي», the blind close and «الصناديق» on clinic web against the built API and a
// real database (spec A-06 criteria 22–26, 31, 46, 47; screen contract rows «صندوقي», «الصناديق»
// and the prints). The sixteenth seeded clinic: its owner sets rates, a lira-priced service and an
// expense category, and invites a doctor and a receptionist; the receptionist works on a
// registered reception device. In order: (1) the receptionist opens «صندوقي» with a 500-lira float;
// (2) sells a 500-lira visit from a chart and the receipt prints at once; (3) records a 20-lira
// expense, and the drawer stays blind (counts of sales, never their amounts); (4) closes blind,
// 10 lira short of the expected 980, above the threshold: it waits for accounts; (5) the owner
// approves it on «الصناديق» with a note, and it closes. Every screen is axe clean in light and
// dark (`look()`).
import { type Browser, devices, expect, type Page, test } from '@playwright/test';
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
import { catchPrints, expectPrints, paperShot } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلة-الصندوق';
// A seed no other journey or seed script uses: equal seeds give equal phones (409 on consume).
const random = createRandom(2026_12_23);
const person = (sex: 'male' | 'female') =>
  generatePersonName(random, { sex, adult: true, region: 'aleppo' });

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
let owner: Page;
let cashier: Page;
let home: Branch;
let doctorName: string;
let cashierName: string;
let chart: PatientChart;

async function enrol(target: Page) {
  const start = await expectCall<TotpEnrolStart>(target, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(target, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

/** A member invited by the owner signs in on a page of their own. */
async function invite(
  browser: Browser,
  name: string,
  role: 'doctor' | 'receptionist',
): Promise<Page> {
  const added = await expectCall<MemberAdded>(owner, 201, 'POST', '/team/members', {
    name,
    phone: generatePhone(random, 'SY'),
    roles: [{ role, branchId: null }],
  });
  const context = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  await page.goto(`${urls().clinic}/sign-in`);
  const session: SessionView = await consumeSetupLink(
    page,
    new URL(added.link.url).hash.slice(1),
    PASSWORD,
  );
  if (session.mfaRequired && session.mfa !== 'verified') await enrol(page);
  return page;
}

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  owner = await context.newPage();
  const clinic = seeded().clinics[15];
  if (!clinic) throw new Error('the sixteenth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.owner.token, PASSWORD);
  await enrol(owner);
  const branches = await expectCall<BranchList>(owner, 200, 'GET', '/branches');
  const first = branches.active[0];
  if (!first) throw new Error('the clinic has no branch');
  home = first;
  await expectCall(owner, 200, 'POST', '/me/switch', {
    tenantId: clinic.tenantId,
    branchId: home.id,
  });

  const settings = await expectCall<BillingSettings>(owner, 200, 'GET', '/billing/settings');
  await expectCall(owner, 200, 'PUT', '/billing/settings', {
    expectVersion: settings.version,
    cashUnits: [
      { currency: 'SYP', unit: '10' },
      { currency: 'TRY', unit: '1' },
      { currency: 'USD', unit: '1' },
    ],
    expenseCategories: [{ label: 'قرطاسية', archived: false }],
  });
  for (const [currency, receive, give] of [
    ['SYP', '145.25', '144.50'],
    ['TRY', '41.80', '41.80'],
  ] as const) {
    await expectCall(owner, 201, 'POST', '/billing/rates', {
      currency,
      scope: 'clinic',
      receive,
      give,
    });
  }
  await expectCall(owner, 201, 'POST', '/billing/services', {
    name: 'معاينة',
    currency: 'TRY',
    price: '50000',
  });
  const n = person('female');
  chart = await expectCall<PatientChart>(owner, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    givenName: n.given,
    familyName: n.family,
    contactPhone: generatePhone(random, 'SY'),
    sex: 'female',
    age: { value: 41, unit: 'years' },
  });

  const doctor = person('male');
  doctorName = `${doctor.given} ${doctor.family}`;
  await (await invite(browser, doctorName, 'doctor')).context().close();
  const reception = person('female');
  cashierName = `${reception.given} ${reception.family}`;
  cashier = await invite(browser, cashierName, 'receptionist');
  const own = await expectCall<SessionView>(cashier, 200, 'GET', '/auth/session');
  if (own.branchId !== home.id) {
    await expectCall(cashier, 200, 'POST', '/me/switch', {
      tenantId: clinic.tenantId,
      branchId: home.id,
    });
  }
  // The reception device is the receptionist's own session's (OD-180).
  await registerDevice(cashier, 'استقبال الصندوق');
});

const dialog = (page: Page) => page.getByRole('dialog');
const card = (page: Page, currency: string) =>
  page.locator('[data-slot="drawer-card"]').filter({ hasText: currency });

test('(1) the receptionist opens «صندوقي» with a float', async () => {
  await cashier.goto(`${urls().clinic}/billing/drawer`);
  await expect(cashier.getByRole('heading', { name: 'صندوقي', level: 1 })).toBeVisible();
  await expect(cashier.getByText(`${home.name} · لا صندوق مفتوح باسمك`)).toBeVisible();
  await expect(cashier.getByRole('heading', { name: 'لا صندوق مفتوح باسمك' })).toBeVisible();
  await look(cashier, 'a06-drawer-none');
  await cashier.getByRole('button', { name: 'فتح صندوقي' }).click();
  await dialog(cashier).getByLabel('ليرة تركية', { exact: true }).fill('500');
  await dialog(cashier).getByRole('button', { name: 'فتح الصندوق' }).click();
  await expect(card(cashier, 'ليرة تركية')).toContainText('لا مبيعات');
  await expect(card(cashier, 'ليرة تركية')).toContainText('500.00');
});

test('(2) a sale in lira prints its receipt at once', async () => {
  const drawer = cashier.getByTestId('invoice-drawer');
  await cashier.goto(`${urls().clinic}/patients/${chart.id}`);
  await cashier.getByRole('button', { name: 'فاتورة', exact: true }).click();
  await drawer.getByRole('combobox', { name: 'الطبيب' }).click();
  await cashier.getByRole('option', { name: doctorName }).click();
  await drawer.getByRole('button', { name: 'فتح الفاتورة' }).click();
  await drawer.getByRole('combobox', { name: 'أضف خدمة' }).click();
  await cashier.getByRole('option', { name: /معاينة/ }).click();
  await drawer.getByRole('button', { name: 'إصدار ودفع' }).click();
  const pay = cashier.getByTestId('pay-dialog');
  await pay
    .locator('[data-slot="tender"][data-currency="TRY"]:not([data-non-cash])')
    .getByRole('spinbutton')
    .first()
    .fill('500');
  await catchPrints(cashier);
  await pay.getByRole('button', { name: 'قبض وطباعة الإيصال', exact: true }).click();
  const saved = cashier.getByTestId('pay-saved');
  await expect(saved).toContainText('تم القبض');
  await expect(saved.getByRole('button', { name: 'طباعة نسخة' })).toBeVisible();
  // The print runs after the answer (its data, styles and fonts): wait for it, then check.
  await expectPrints(cashier, 1);
  await expect(saved.locator('[data-kind="print-failed"]')).toHaveCount(0);
  await paperShot(cashier, 'a06-print-receipt-80', 'receipt', 80);
  await saved.getByRole('button', { name: 'تم' }).click();
});

test('(3) an expense, and the drawer stays blind', async () => {
  await cashier.goto(`${urls().clinic}/billing/drawer`);
  await cashier.getByRole('button', { name: 'مصروف', exact: true }).click();
  await dialog(cashier).getByRole('combobox', { name: 'العملة' }).click();
  await cashier.getByRole('option', { name: 'ليرة تركية' }).click();
  await dialog(cashier).getByLabel('المبلغ', { exact: true }).fill('20');
  await dialog(cashier).getByRole('combobox', { name: 'الفئة' }).click();
  await cashier.getByRole('option', { name: 'قرطاسية' }).click();
  await dialog(cashier).getByLabel('ملاحظة', { exact: true }).fill('ورق طابعة');
  await dialog(cashier).getByRole('button', { name: 'حفظ المصروف' }).click();
  await expect(card(cashier, 'ليرة تركية')).toContainText('1 مبيعات');
  await expect(card(cashier, 'ليرة تركية')).toContainText('20.00');
  await expect(cashier.locator('main')).not.toContainText('المتوقع');
  await look(cashier, 'a06-drawer-open');
});

test('(4) the blind close, short above the threshold, waits for accounts', async () => {
  await cashier.getByRole('button', { name: 'إغلاق الصندوق' }).click();
  const count = dialog(cashier);
  await count.getByLabel('ليرة سورية جديدة', { exact: true }).fill('0');
  await count.getByLabel('دولار أمريكي', { exact: true }).fill('0');
  await count.getByLabel('ليرة تركية', { exact: true }).fill('970');
  await look(cashier, 'a06-drawer-count');
  await count.getByRole('button', { name: 'حفظ العدّ' }).click();
  await expect(count).toContainText('ناقص 10.00 ل.ت');
  await expect(count).toContainText('فوق الحد');
  await look(cashier, 'a06-drawer-result');
  await count.getByRole('button', { name: 'تمّ' }).click();
  await expect(cashier.getByText('بانتظار الموافقة', { exact: true }).first()).toBeVisible();
});

test('(5) the owner approves the difference on «الصناديق»', async () => {
  await owner.goto(`${urls().clinic}/billing/sessions`);
  await expect(owner.getByRole('heading', { name: 'الصناديق', level: 1 })).toBeVisible();
  const day = owner.locator('[data-slot="day-card"]').filter({ hasText: 'ليرة تركية' });
  await expect(day).toContainText('ناقص 10.00 ل.ت');
  await expect(day).toContainText('فرق بانتظار الموافقة');
  const row = owner.locator('[data-slot="record-row"]').filter({ hasText: cashierName });
  await expect(row).toContainText('بانتظار الموافقة');
  await look(owner, 'a06-sessions-day');
  await row.getByRole('button', { name: 'مراجعة وموافقة' }).click();
  const approve = dialog(owner);
  await expect(approve).toContainText(`موافقة على إغلاق صندوق ${cashierName}`);
  await approve.getByLabel('ملاحظة الموافقة').fill('عُدّت الليرة مرتين');
  await look(owner, 'a06-sessions-approve');
  await approve.getByRole('button', { name: 'موافقة وإغلاق' }).click();
  await expect(owner.getByText(`وافقت على إغلاق صندوق ${cashierName}.`)).toBeVisible();
  await expect(row).toContainText('مغلق');
  await catchPrints(owner);
  await row.getByRole('button', { name: 'تقرير Z' }).click();
  await expectPrints(owner, 1);
  await expect(owner.locator('[data-kind="print-failed"]')).toHaveCount(0);
  await paperShot(owner, 'a06-print-z-80', 'receipt', 80);
});
