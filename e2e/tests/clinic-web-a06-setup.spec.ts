// Slice A-06-10: the rates and the owner's billing setup on clinic web against the built API and a
// real database (spec A-06 criteria 1–8, 29, 34, 53 as seen on screen; screen contract rows of
// `A06Rates`, `A06RateAdmin`, `A06Settings`, `A06PriceList`, `A06Commission`). The thirteenth
// seeded clinic's owner, in order: (1) enters today's pound rate, is asked about the old pound,
// confirms a large change with a reason, enters a split rate, and a receptionist on «الدور اليوم» sees the strip and
// the «سعر جديد» toast within 2 s; (2) turns a currency off in the second branch and changes a cash
// unit; (3) prices a service with a branch price and a type, and sees it on the type form;
// (4) sets a doctor's first commission rule with the worked example; (5) changes the base before
// the first posting, with a reason. Every page is axe clean in light and dark (`look()`).
import {
  type Browser,
  type BrowserContext,
  devices,
  expect,
  type Page,
  test,
} from '@playwright/test';
import type {
  AppointmentTypeList,
  Branch,
  BranchList,
  MemberAdded,
  SessionView,
  TotpEnrolStart,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلة-الحسابات';
// A seed no other journey or seed script uses: equal seeds give equal phones (409 on consume).
const random = createRandom(2026_12_20);
const person = (sex: 'male' | 'female') => {
  const n = generatePersonName(random, { sex, adult: true, region: 'aleppo' });
  return `${n.given} ${n.family}`;
};

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
const SECOND = 'فرع اعزاز';
let owner: BrowserContext;
let page: Page;
let tenantId: string;
let home: Branch;
let reception: BrowserContext;
let receptionPage: Page;
let doctorName: string;
let typeName: string;

async function enrol(target: Page) {
  const start = await expectCall<TotpEnrolStart>(target, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(target, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

/** A member added by the owner sets a password in a browser context of their own. */
async function memberContext(added: MemberAdded, browser: Browser) {
  const context = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  const target = await context.newPage();
  await target.goto(`${urls().clinic}/sign-in`);
  const session: SessionView = await consumeSetupLink(
    target,
    new URL(added.link.url).hash.slice(1),
    PASSWORD,
  );
  if (session.mfaRequired && session.mfa !== 'verified') await enrol(target);
  await expectCall(target, 200, 'POST', '/me/switch', { tenantId, branchId: home.id });
  return { context, target };
}

test.beforeAll(async ({ browser }) => {
  owner = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  page = await owner.newPage();
  const clinic = seeded().clinics[12];
  if (!clinic) throw new Error('the thirteenth seeded clinic is missing');
  tenantId = clinic.tenantId;
  await page.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(page, clinic.owner.token, PASSWORD);
  await enrol(page);
  const branches = await expectCall<BranchList>(page, 200, 'GET', '/branches');
  const first = branches.active[0];
  if (!first) throw new Error('the clinic has no branch');
  home = first;
  await expectCall<Branch>(page, 201, 'POST', '/branches', { name: SECOND });
  doctorName = person('male');
  const doctor = await expectCall<MemberAdded>(page, 201, 'POST', '/team/members', {
    name: doctorName,
    phone: generatePhone(random, 'SY'),
    roles: [{ role: 'doctor', branchId: null }],
  });
  const receptionist = await expectCall<MemberAdded>(page, 201, 'POST', '/team/members', {
    name: person('female'),
    phone: generatePhone(random, 'SY'),
    roles: [{ role: 'receptionist', branchId: home.id }],
  });
  const types = await expectCall<AppointmentTypeList>(
    page,
    201,
    'POST',
    '/scheduling/appointment-types/starter',
    { set: 'general' },
  );
  const type = types.items[0];
  if (!type) throw new Error('the starter set added no type');
  typeName = type.name;
  await expectCall(page, 200, 'POST', '/me/switch', { tenantId, branchId: home.id });
  ({ context: reception, target: receptionPage } = await memberContext(receptionist, browser));
  // Commission lists active doctors only: the doctor accepts the invitation, then leaves.
  await (await memberContext(doctor, browser)).context.close();
});

test.afterAll(async () => {
  await reception.close();
  await owner.close();
});

test('(1) a rate, the old pound, a large change; the board’s strip and toast within 2 s', async () => {
  await receptionPage.goto(`${urls().clinic}/queue`);
  await page.goto(`${urls().clinic}/billing/rates`);
  await expect(page.getByRole('heading', { name: 'أسعار الصرف', level: 1 })).toBeVisible();
  await look(page, 'a06-rates-first');
  const receive = page.getByLabel('نقبض', { exact: true });
  await receive.fill('146');
  await page.getByRole('button', { name: 'حفظ السعر' }).click();
  await expect(page.getByRole('cell', { name: /146\.00/ }).first()).toBeVisible();
  await expect(receptionPage.getByText('146.00').first()).toBeVisible({ timeout: 2_000 });
  await expect(receptionPage.getByText(/سعر جديد/).first()).toBeVisible({ timeout: 2_000 });

  await receive.fill('14600');
  await page.getByRole('button', { name: 'حفظ السعر' }).click();
  await expect(page.getByText('هل أدخلت السعر بالليرة القديمة؟', { exact: false })).toBeVisible();

  await receive.fill('175');
  await page.getByRole('button', { name: 'حفظ السعر' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  await look(page, 'a06-rates-large-change');
  await dialog.getByLabel('سبب التغيّر الكبير').fill('ارتفاع السوق صباحًا');
  await dialog.getByRole('button', { name: /^حفظ/ }).click();
  await expect(dialog).toBeHidden();
  await expect(receptionPage.getByText('175.00').first()).toBeVisible({ timeout: 2_000 });
  await look(receptionPage, 'a06-board-strip');

  // A split rate (A-06-10 review N7): «نعطي» below «نقبض», both on the new history row.
  await receive.fill('176');
  await page.getByRole('checkbox', { name: 'سعر بيع مختلف' }).click();
  await page.getByLabel('نعطي', { exact: true }).fill('175.50');
  await page.getByRole('button', { name: 'حفظ السعر' }).click();
  await expect(
    page.getByRole('row').filter({ hasText: '176.00' }).filter({ hasText: '175.50' }).first(),
  ).toBeVisible();
  await expect(receptionPage.getByText('176.00').first()).toBeVisible({ timeout: 2_000 });

  await page.goto(`${urls().clinic}/billing`);
  await expect(page.getByRole('heading', { name: 'الحسابات', level: 1 })).toBeVisible();
  await expect(page.getByText('176.00').first()).toBeVisible();
  await look(page, 'a06-billing-home');
});

test('(2) the owner turns a currency off in a branch and changes a cash unit', async () => {
  await page.goto(`${urls().clinic}/billing/settings`);
  await expect(page.getByRole('heading', { name: 'إعدادات الفوترة', level: 1 })).toBeVisible();
  await look(page, 'a06-settings');
  await page
    .getByRole('group', { name: SECOND })
    .getByRole('switch', { name: 'ليرة تركية' })
    .click();
  await page.getByLabel('وحدة الليرة السورية').fill('25');
  await expect(page.getByText('تغييرات غير محفوظة')).toBeVisible();
  await page.getByRole('button', { name: 'حفظ', exact: true }).click();
  await expect(page.getByText('حُفظت الإعدادات')).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('group', { name: SECOND }).getByRole('switch', { name: 'ليرة تركية' }),
  ).not.toBeChecked();
  await expect(page.getByLabel('وحدة الليرة السورية')).toHaveValue('25');
});

test('(3) a service with a branch price and a type, seen on the type form', async () => {
  await page.goto(`${urls().clinic}/billing/services`);
  await expect(page.getByRole('heading', { name: 'الأسعار والخدمات', level: 1 })).toBeVisible();
  await expect(page.getByText('لا خدمات بعد')).toBeVisible();
  await page.getByRole('button', { name: 'خدمة جديدة' }).click();
  const form = page.getByTestId('service-form');
  await form.getByLabel('اسم الخدمة').fill('كشف عام');
  await form.getByLabel('السعر', { exact: true }).fill('15000');
  await form.getByRole('checkbox', { name: `سعر خاص في ${SECOND}` }).click();
  await form.getByLabel(`السعر في ${SECOND}`).fill('12500');
  await form.getByLabel('أنواع المواعيد التي تبدأ بها').click();
  await page.getByRole('option', { name: typeName }).click();
  await page.keyboard.press('Escape');
  await look(page, 'a06-services-new');
  await form.getByRole('button', { name: 'إضافة' }).click();
  await expect(page.getByText('أُضيفت الخدمة')).toBeVisible();
  await expect(page.getByRole('row', { name: /كشف عام/ })).toContainText('15,000.00');
  await expect(page.getByRole('row', { name: /كشف عام/ })).toContainText(`${SECOND}: 12,500.00`);
  await look(page, 'a06-services');

  await page.goto(`${urls().clinic}/settings/scheduling/types`);
  await page.getByRole('button', { name: `تعديل «${typeName}»` }).click();
  const typeForm = page.getByTestId('type-form');
  await expect(typeForm.getByText('الخدمة التي يبدأ بها')).toBeVisible();
  await expect(typeForm.getByText('كشف عام')).toBeVisible();
});

test('(4) a doctor’s first commission rule with the worked example', async () => {
  await page.goto(`${urls().clinic}/billing/commission`);
  await expect(page.getByRole('heading', { name: 'عمولة الأطباء', level: 1 })).toBeVisible();
  await expect(page.getByText(`${doctorName} بلا قاعدة عمولة:`)).toBeVisible();
  const form = page.getByTestId('commission-form');
  await form.getByLabel('النسبة من المقبوض').fill('40');
  await expect(form.getByText('400.00 دولار')).toBeVisible();
  await form.getByRole('radio', { name: 'تُخصم كاملة' }).click();
  await expect(form.getByText('320.00 دولار', { exact: false })).toBeVisible();
  await look(page, 'a06-commission');
  await form.getByRole('button', { name: 'حفظ القاعدة' }).click();
  await expect(page.getByText('حُفظت القاعدة')).toBeVisible();
  await expect(page.getByRole('row', { name: new RegExp(doctorName) })).toContainText('40 بالمئة');
});

test('(5) the base changes before the first posting, with a reason', async () => {
  await page.goto(`${urls().clinic}/billing/settings`);
  await expect(page.getByText('تتغيّر حتى أول فاتورة', { exact: false })).toBeVisible();
  await page.getByLabel('العملة الأساسية', { exact: true }).click();
  await page.getByRole('option', { name: 'ليرة سورية' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('تغيير العملة الأساسية إلى الليرة السورية؟');
  await look(page, 'a06-base-change');
  await dialog.getByLabel('سبب التغيير').fill('الأسعار المحلية بالليرة');
  await dialog.getByRole('button', { name: 'تغيير إلى الليرة السورية' }).click();
  await expect(page.getByText('صارت العملة الأساسية الليرة السورية')).toBeVisible();
});
