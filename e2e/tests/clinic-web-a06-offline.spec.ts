// Slice A-06-13: offline cash at reception against the built API and a real database (spec A-06
// criteria 27, 28, 48 on screen; drawings `A06Rates` offline and «فاتورة جديدة», `A06Invoice`
// offline, `A06Pay` offline, `A06Sync` `results`). The seventeenth seeded clinic's owner builds
// the A-05 world (scripts/seed-a05.ts, its own seed), prices the visit type, enters today's rates
// and opens a drawer on a registered reception device; the receptionist opens a drawer on a second
// device. The network is cut with `context.setOffline`; prints are kept, not sent (`catchPrints`).
// (1) offline, «فاتورة جديدة» for a patient of today issues «فاتورة مؤقتة» with the type's
// service and takes the payment at the last synced rates, printed «دون اتصال»; an invoice issued
// online is paid on the device while the receptionist pays it online too. (2) once the internet is
// back «بعد المزامنة» lists the numbers made final with the server's reprint and «دُفعت مرتين»,
// whose «استرداد الزيادة» gives the credit back in cash.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { BillingSettings, Invoice, RatesNow, TotpEnrolStart } from '@shifa/contracts';
import { type A05World, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { catchPrints, printed } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلة-البيع-دون-اتصال';
const SYNC_MS = 20_000;

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
let ownerContext: BrowserContext | undefined;
let deskContext: BrowserContext | undefined;
let owner: Page;
let desk: Page;
let world: A05World;
let online: Invoice;

async function enrol(page: Page): Promise<void> {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

const command = () => ({ commandId: crypto.randomUUID(), deviceTime: new Date().toISOString() });

test.beforeAll(async ({ browser }) => {
  ownerContext = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  owner = await ownerContext.newPage();
  const clinic = seeded().clinics[16]?.owner;
  if (!clinic) throw new Error('the seventeenth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  await catchPrints(owner);
  await registerDevice(owner, 'استقبال الحسابات');
  world = await seedA05World(
    owner,
    async (member) => {
      const context = await browser.newContext(DESKTOP);
      const page = await context.newPage();
      await page.goto(`${urls().clinic}/sign-in`);
      await consumeSetupLink(page, new URL(member.link).hash.slice(1), PASSWORD);
      await context.close();
    },
    2026_12_24,
  );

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
    currency: 'SYP',
    price: '150000',
    appointmentTypeIds: [world.type.id],
  });
  await expectCall(owner, 201, 'POST', '/billing/sessions', {
    branchId: world.branchId,
    float: [{ currency: 'SYP', minor: '5000000' }],
  });

  // An invoice issued online for the second booking: both devices will take its payment.
  const second = world.bookings[1];
  if (!second) throw new Error('no second booking');
  const draft = await expectCall<Invoice>(owner, 201, 'POST', '/billing/invoices', {
    ...command(),
    patientId: second.patient.id,
    branchId: world.branchId,
    doctorMemberId: world.doctor.id,
    appointmentId: second.id,
  });
  online = await expectCall<Invoice>(owner, 200, 'POST', `/billing/invoices/${draft.id}/issue`, {
    ...command(),
    expectVersion: draft.version,
  });

  deskContext = await browser.newContext({ ...DESKTOP, viewport: { width: 1280, height: 900 } });
  desk = await deskContext.newPage();
  await desk.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(desk, new URL(world.receptionist.link).hash.slice(1), PASSWORD);
  await enrol(desk);
  await registerDevice(desk, 'استقبال-2');
  await expectCall(desk, 201, 'POST', '/billing/sessions', {
    branchId: world.branchId,
    float: [{ currency: 'SYP', minor: '1000000' }],
  });
});

test.afterAll(async () => {
  await deskContext?.close();
  await ownerContext?.close();
});

const home = () => owner.locator('[data-device-billing="true"]');
const payDialog = () => owner.getByTestId('pay-dialog');

/** Pays in pounds in the open dialog and returns the saved state's text. */
async function paySyp(amount: string): Promise<string> {
  await payDialog()
    .locator('[data-slot="tender"][data-currency="SYP"]:not([data-non-cash])')
    .getByRole('spinbutton')
    .fill(amount);
  await printed(owner, async () => {
    await payDialog().getByRole('button', { name: 'قبض وطباعة الإيصال' }).click();
  });
  const saved = owner.getByTestId('pay-saved');
  await expect(saved).toBeVisible();
  const text = (await saved.textContent()) ?? '';
  await saved.getByRole('button', { name: 'تم' }).click();
  return text;
}

const lastPrint = () => owner.evaluate(() => window.__shifaPrints?.at(-1) ?? '');

test('(1) offline, a new invoice and two payments at the last synced rates', async () => {
  const stored = owner.waitForResponse((r) => /\/api\/offline\/(snapshot|changes)/.test(r.url()));
  await owner.goto(`${urls().clinic}/billing`);
  await expect(owner.getByRole('heading', { name: 'الحسابات', level: 1 })).toBeVisible();
  expect((await stored).status()).toBe(200);

  await ownerContext?.setOffline(true);
  await owner.evaluate(() => {
    window.dispatchEvent(new Event('offline'));
  });
  await expect(home()).toBeVisible();
  await expect(home()).toContainText('دون اتصال · آخر مزامنة');
  await expect(home()).toContainText('يعمل البيع دون اتصال بآخر سعر وصل لهذا الجهاز:');
  await look(owner, 'a06-home-offline');

  // «فاتورة جديدة» for the first booking's patient, the visit's doctor and the type's service.
  const first = world.bookings[0];
  if (!first) throw new Error('no first booking');
  await home().getByRole('button', { name: 'فاتورة جديدة' }).click();
  const chooser = owner.getByTestId('new-invoice');
  await expect(chooser).toContainText('تُصدر الفاتورة على هذا الجهاز برقم مؤقت');
  await chooser.getByRole('combobox').fill(first.patient.displayName.split(' ')[0] ?? '');
  await owner.getByRole('option', { name: first.patient.displayName }).click();
  await chooser.getByRole('button', { name: 'فتح الفاتورة' }).click();
  const drawer = owner.getByTestId('invoice-drawer');
  await expect(drawer).toContainText('معاينة');
  await drawer.getByRole('button', { name: 'إصدار ودفع' }).click();
  await expect(payDialog()).toContainText('يُحفظ على هذا الجهاز:');
  await look(owner, 'a06-pay-offline');
  expect(await paySyp('1500')).toContain('إيصال مؤقت');
  // The device's receipt: its provisional number and the offline rates line.
  expect(await lastPrint()).toContain('إيصال مؤقت');
  expect(await lastPrint()).toContain('دون اتصال ·');
  await expect(drawer).toContainText('فاتورة مؤقتة');
  await drawer.getByRole('button', { name: 'إغلاق' }).first().click();

  // The receptionist pays the online invoice from their own device first.
  const now = await expectCall<RatesNow>(
    desk,
    200,
    'GET',
    `/billing/rates/now?branchId=${world.branchId}`,
  );
  await expectCall(desk, 201, 'POST', '/billing/payments', {
    ...command(),
    kind: 'payment',
    invoiceIds: [online.id],
    tenders: [{ currency: 'SYP', amount: online.totals.balance.minor }],
    changeCurrencies: ['SYP'],
    ratesSeen: now.rates.flatMap((t) => (t.current ? [t.current.id] : [])),
  });
  // This device still sees it unpaid and takes it again.
  const row = home().locator('tbody tr', { hasText: online.number ?? '' });
  await row.getByRole('button').click();
  await expect(payDialog()).toBeVisible();
  expect(await paySyp('1500')).toContain('إيصال مؤقت');
});

test('(2) after sync: the numbers made final, «دُفعت مرتين» and its refund', async () => {
  await ownerContext?.setOffline(false);
  await owner.evaluate(() => {
    window.dispatchEvent(new Event('online'));
  });
  await owner.goto(`${urls().clinic}/queue/offline`);
  const billing = owner.getByTestId('after-sync-billing');
  await expect(billing).toBeVisible({ timeout: SYNC_MS });
  await expect(billing).toContainText('أرقام صارت نهائية · 3');
  await expect(billing).toContainText('الفاتورة المؤقتة');
  await expect(billing).toContainText('دُفعت مرتين · 1');
  await look(owner, 'a06-after-sync-results');

  const receipt = billing.getByRole('listitem').filter({ hasText: 'الإيصال المؤقت' }).first();
  await printed(owner, async () => {
    await receipt.getByRole('button', { name: 'إعادة طباعة' }).click();
  });
  // The server's copy: its final number, no offline mark.
  expect(await lastPrint()).toMatch(/إيصال <bdi[^>]*>2026-\d{6}/);
  expect(await lastPrint()).not.toContain('إيصال مؤقت');

  const twice = billing.getByRole('listitem').filter({ hasText: 'دُفعت من جهازين' });
  await expect(twice).toContainText('صارت رصيدًا دائنًا للمريض');
  await twice.getByRole('button', { name: 'استرداد الزيادة' }).click();
  const refund = owner.getByTestId('refund-dialog');
  await expect(refund).toBeVisible();
  await expect(refund.getByRole('button', { name: 'استرداد' })).toBeEnabled();
  await printed(owner, async () => {
    await refund.getByRole('button', { name: 'استرداد' }).click();
  });
  await expect(owner.getByTestId('refund-saved')).toContainText('سُجّل الاسترداد');
});
