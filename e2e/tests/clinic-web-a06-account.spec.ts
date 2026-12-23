// Slice A-06-11b: the installment plan, the refund, the void and the chart's balance card on clinic
// web against the built API and a real database (spec A-06 as seen on screen; screen contract rows
// «التقسيط والاسترداد والإلغاء» and «حساب المريض»). The fifteenth seeded clinic's owner, on a
// registered reception device with an open drawer and today's rates, in order: (1) issues a
// 400 USD invoice, sets a four-part plan and takes its down payment, and the chart's balance card
// shows the 300 USD still owed with the plan's next installment; (2) refunds a paid invoice in
// cash, lines filled from the server's preview; (3) voids a paid invoice, refunding first from the
// void dialog, and the new draft opens. Every dialog is axe clean in light and dark (`look()`).
import { devices, expect, type Page, test } from '@playwright/test';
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

const PASSWORD = 'جملة-سرية-لرحلة-الحساب';
// A seed no other journey or seed script uses: equal seeds give equal phones (409 on consume).
const random = createRandom(2026_12_22);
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

test.beforeAll(async ({ browser }) => {
  const owner = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  page = await owner.newPage();
  // A real print blocks headless Chromium: the receipt prints into the tab instead.
  await catchPrints(page);
  const clinic = seeded().clinics[14];
  if (!clinic) throw new Error('the fifteenth seeded clinic is missing');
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
  const doctor = person('female');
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

  await registerDevice(page, 'استقبال الحسابات');
  const settings = await expectCall<BillingSettings>(page, 200, 'GET', '/billing/settings');
  await expectCall(page, 200, 'PUT', '/billing/settings', {
    expectVersion: settings.version,
    cashUnits: [
      { currency: 'SYP', unit: '10' },
      { currency: 'TRY', unit: '1' },
      { currency: 'USD', unit: '1' },
    ],
  });
  await expectCall(page, 201, 'POST', '/billing/rates', {
    currency: 'SYP',
    scope: 'clinic',
    receive: '145.25',
    give: '144.50',
  });
  await expectCall(page, 201, 'POST', '/billing/sessions', {
    branchId: home.id,
    float: [
      { currency: 'SYP', minor: '5000000' },
      { currency: 'USD', minor: '50000' },
    ],
  });
  await expectCall(page, 201, 'POST', '/billing/services', {
    name: 'معاينة',
    currency: 'SYP',
    price: '150000',
  });
  await expectCall(page, 201, 'POST', '/billing/services', {
    name: 'زرعة سنية',
    currency: 'USD',
    price: '40000',
  });
  for (const sex of ['male', 'female', 'male'] as const) {
    const n = person(sex);
    charts.push(
      await expectCall<PatientChart>(page, 201, 'POST', '/patients', {
        id: crypto.randomUUID(),
        givenName: n.given,
        familyName: n.family,
        contactPhone: generatePhone(random, 'SY'),
        sex,
        age: { value: 41, unit: 'years' },
      }),
    );
  }
});

const drawer = () => page.getByTestId('invoice-drawer');
const pay = () => page.getByTestId('pay-dialog');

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

/** A 1,500 SYP visit, issued and paid in full in pounds. */
async function paidVisit(chart: PatientChart) {
  await openFromChart(chart, ['معاينة']);
  await drawer().getByRole('button', { name: 'إصدار ودفع' }).click();
  await pay()
    .locator('[data-slot="tender"][data-currency="SYP"]:not([data-non-cash])')
    .getByRole('spinbutton')
    .first()
    .fill('1500');
  await printed(page, () =>
    pay().getByRole('button', { name: 'قبض وطباعة الإيصال', exact: true }).click(),
  );
  await page.getByTestId('pay-saved').getByRole('button', { name: 'تم' }).click();
  await expect(drawer()).toContainText('مدفوعة');
}

async function more(name: string) {
  await drawer().getByRole('button', { name: 'المزيد' }).click();
  await page.getByRole('menuitem', { name }).click();
}

test('(1) a plan with its down payment, then the balance on the chart', async () => {
  const chart = charts[0];
  if (!chart) throw new Error('no chart');
  await openFromChart(chart, ['زرعة سنية']);
  await drawer().getByRole('button', { name: 'إصدار دون دفع' }).click();
  // Issued: its footer offers «دفع» (a draft's «المزيد» has no plan).
  await expect(drawer().getByRole('button', { name: 'دفع', exact: true })).toBeVisible();
  await expect(drawer()).toContainText('400.00');
  await more('خطة تقسيط');
  const plan = page.getByTestId('plan-dialog');
  await expect(plan.locator('[data-slot="plan-row"]')).toHaveCount(4);
  await expect(plan.locator('[data-slot="plan-check"]')).toHaveAttribute('data-state', 'ok');
  await look(page, 'a06-plan-new');
  await page.getByRole('button', { name: 'حفظ وقبض الدفعة الأولى' }).click();
  await expect(pay()).toBeVisible();
  await pay()
    .locator('[data-slot="tender"][data-currency="USD"]:not([data-non-cash])')
    .getByRole('spinbutton')
    .first()
    .fill('100');
  await printed(page, () =>
    pay().getByRole('button', { name: 'قبض وطباعة الإيصال', exact: true }).click(),
  );
  await page.getByTestId('pay-saved').getByRole('button', { name: 'تم' }).click();
  await more('خطة تقسيط');
  await expect(plan.locator('[data-slot="plan-view-row"]')).toHaveCount(4);
  await expect(plan).toContainText('مقبوضة');
  await look(page, 'a06-plan-view');

  await page.goto(`${urls().clinic}/patients/${chart.id}?tab=billing`);
  const balance = page.getByTestId('balance-card');
  await expect(balance).toContainText('300.00');
  await expect(balance).toContainText('القسط القادم');
  await expect(page.getByTestId('movements-card').locator('tbody tr')).not.toHaveCount(0);
  await look(page, 'a06-balance-owes');
});

test('(2) a cash refund of a paid invoice', async () => {
  const chart = charts[1];
  if (!chart) throw new Error('no chart');
  await paidVisit(chart);
  await more('استرداد');
  const refund = page.getByTestId('refund-dialog');
  await expect(refund.locator('[data-slot="refund-line"][data-currency="SYP"]')).toBeVisible();
  await look(page, 'a06-refund-full');
  await refund.getByRole('button', { name: 'استرداد', exact: true }).click();
  const saved = page.getByTestId('refund-saved');
  await expect(saved).toContainText('سُجّل الاسترداد');
  await look(page, 'a06-refund-saved');
  await saved.getByRole('button', { name: 'تم' }).click();
  await expect(drawer()).not.toContainText('مدفوعة');
});

test('(3) a paid invoice is refunded, then voided', async () => {
  const chart = charts[2];
  if (!chart) throw new Error('no chart');
  await paidVisit(chart);
  await more('إلغاء الفاتورة');
  const voiding = page.getByTestId('void-dialog');
  await expect(voiding).toContainText('على الفاتورة دفعات');
  await look(page, 'a06-void-paid');
  await voiding.getByRole('button', { name: 'استرداد ثم الإلغاء' }).click();
  await page
    .getByTestId('refund-dialog')
    .getByRole('button', { name: 'استرداد', exact: true })
    .click();
  await expect(voiding.getByRole('button', { name: 'إلغاء الفاتورة' })).toBeEnabled();
  await look(page, 'a06-void-unpaid');
  await voiding.getByRole('button', { name: 'إلغاء الفاتورة' }).click();
  // «فتح فاتورة جديدة بنفس البنود» is on for whoever charges: the new draft opens (improvement 12).
  await expect(drawer()).toContainText('فاتورة جديدة');
  await look(page, 'a06-void-replacement');
  await page.goto(`${urls().clinic}/patients/${chart.id}?tab=billing`);
  await expect(
    page.getByTestId('movements-card').getByRole('row').filter({ hasText: 'إلغاء' }),
  ).toBeVisible();
  await look(page, 'a06-balance-after-void');
});
