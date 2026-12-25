// Slice A-11a-03: a clinic's public page from the doctor's papers to a stranger's phone, on the real
// backend (spec A-11a criteria 1–12, 42, 44, 45, 55 as seen on screen). The thirtieth seeded clinic
// holds the A-05 world, whose doctor gives numbers all day; the tenth super admin decides. In
// order: (1) the doctor sends three papers and one comes back with a note; (2) sent again and
// approved, they agree to appear; (3) the owner writes the branch's address and phone, publishes,
// opens online booking and prints the poster; (4) a stranger reads the page and the doctor's page, with scripts
// off too, on a slow phone within 2.5 s; (5) the platform moves the address and the old one leads
// on; the owner stops the page. Every screen is axe clean in light and dark; the site has no dark
// theme (its pages are looked at at the drawings' widths).
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { TotpEnrolStart } from '@shifa/contracts';
import type { A04Member } from '../scripts/seed-a04.ts';
import { type A05World, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { drawPicture, writePdf } from '../support/papers.ts';
import { catchPrints, printed } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { enrolThroughScreens, setPasswordFromLink } from '../support/screens.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلة-الصفحة-العامة';
const CLINIC = 'عيادة رحلات الصفحة العامة';
const ADDRESS = 'rihla-page';
const MOVED = 'rihla-clinic';
const STREET = 'حلب، الشهباء، شارع النيل، بناء 12';
const NOTE = 'الختم غير مقروء. صوّر الورقة في ضوء النهار';
/** Criterion 12. */
const LARGEST_PAINT_MS = 2500;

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
let admin: Page;
let world: A05World;
/** As the doctor writes it on the papers: without the title. */
let name = '';

const at = (address: string, path = '/') => {
  const site = new URL(urls().site);
  return `${site.protocol}//${address}.${site.host}${path}`;
};

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

async function activate(page: Page, member: A04Member) {
  await page.goto(`${urls().clinic}/sign-in`);
  const session = await consumeSetupLink(page, new URL(member.link).hash.slice(1), PASSWORD);
  if (session.mfaRequired && session.mfa !== 'verified') await enrol(page);
}

async function lookAtAll(page: Page, what: string) {
  for (const [size, width, height] of [
    ['phone', 390, 844],
    ['desktop', 1280, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await look(page, `a11-${what}-${size}`);
  }
}

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    return context.newPage();
  };
  [owner, doctor, admin] = [await open(), await open(), await open()];
  const clinic = seeded().clinics[29]?.owner;
  if (!clinic) throw new Error('the thirtieth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  // OD-180 (A-05-13): the owner's reception writes come from a registered device.
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, (member) => activate(doctor, member), 2027_01_03);
  name = world.doctor.name.replace(/^د\.\s*/, '');
  await setPasswordFromLink(
    admin,
    `${urls().admin}/setup#${seeded().verifyAdmin.token}`,
    PASSWORD,
    'حفظ والمتابعة إلى التحقق',
  );
  await enrolThroughScreens(admin, 'متابعة إلى إدارة شفاء');
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

const head = () => doctor.getByTestId('verification-head');
const paper = (label: string) => doctor.locator(`input[type="file"][aria-label="${label}"]`);
const queue = async () => {
  await admin.goto(`${urls().admin}/verification`);
  await admin.getByRole('link', { name: `راجع ${name}` }).click();
  await expect(admin.getByRole('heading', { level: 1, name })).toBeVisible();
};

test('(1) the doctor sends the papers and one comes back', async () => {
  await doctor.goto(`${urls().clinic}/account/verification`);
  await expect(head()).toContainText('لم يُرسل');
  await lookAtAll(doctor, 'verify-start');
  await doctor.getByRole('button', { name: 'ابدأ التوثيق' }).click();
  await doctor.getByLabel('الاسم كما في الهوية').fill(name);
  await doctor.getByRole('combobox', { name: 'الاختصاص' }).click();
  await doctor.getByRole('option', { name: 'طب عام' }).click();
  await doctor.getByLabel('رقم الترخيص أو النقابة').fill('AL-20418');
  await paper('الهوية').setInputFiles(await drawPicture(doctor, 'identity.jpg', '#6d7f8a'));
  await expect(doctor.getByText(/^صورة ·/)).toBeVisible({ timeout: 30_000 });
  await paper('شهادة الطب').setInputFiles(writePdf('degree.pdf', 2));
  await expect(doctor.getByText(/PDF.* ·/)).toBeVisible({ timeout: 30_000 });
  await paper('ترخيص المزاولة').setInputFiles(await drawPicture(doctor, 'licence.jpg', '#4b4038'));
  await expect(doctor.getByText(/^صورة ·/)).toHaveCount(2, { timeout: 30_000 });
  await lookAtAll(doctor, 'verify-form');
  await doctor.getByRole('button', { name: 'أرسل للمراجعة' }).click();
  await expect(head()).toContainText('قيد المراجعة');
  await lookAtAll(doctor, 'verify-in-review');

  await admin.goto(`${urls().admin}/verification`);
  await expect(admin.getByRole('link', { name: `راجع ${name}` })).toBeVisible();
  await lookAtAll(admin, 'queue');
  await queue();
  const viewer = admin.getByTestId('paper-viewer');
  await admin.getByRole('button', { name: 'اعرض شهادة الطب' }).click();
  await expect(viewer.getByRole('img')).toBeVisible({ timeout: 30_000 });
  await expect(viewer).toContainText(/الصفحة .?1.? من .?2/);
  await lookAtAll(admin, 'review');
  // The paper being read is the one marked.
  await admin.getByRole('button', { name: 'اعرض ترخيص المزاولة' }).click();
  await admin.getByRole('button', { name: 'أعد ورقة' }).click();
  await expect(admin.getByRole('checkbox', { name: 'أعد ترخيص المزاولة' })).toBeChecked();
  await admin.getByRole('textbox', { name: 'ملاحظة عن ترخيص المزاولة يقرؤها الطبيب' }).fill(NOTE);
  await lookAtAll(admin, 'review-return');
  await admin.getByRole('button', { name: 'أعدها إلى الطبيب' }).click();
  await expect(admin.getByText('أُعيدت الأوراق إلى الطبيب.')).toBeVisible();
});

test('(2) sent again, approved, and the doctor agrees to appear', async () => {
  await doctor.reload();
  await expect(head()).toContainText('يحتاج تصحيحًا');
  await expect(doctor.getByText(`كتب فريق شفاء: «${NOTE}».`)).toBeVisible();
  await lookAtAll(doctor, 'verify-returned');
  await paper('ترخيص المزاولة').setInputFiles(await drawPicture(doctor, 'again.jpg', '#e8e4d8'));
  await expect(doctor.getByText(/^صورة ·/)).toBeVisible({ timeout: 30_000 });
  await doctor.getByRole('button', { name: 'أرسل الورقة' }).click();
  await expect(head()).toContainText('قيد المراجعة');

  await queue();
  await admin.getByRole('button', { name: 'وافق', exact: true }).click();
  const question = admin.getByRole('dialog', { name: `توثيق ${name}` });
  await lookAtAll(admin, 'approve');
  await question.getByRole('button', { name: 'وثّق الحساب' }).click();
  await expect(admin.getByText('وُثّق الحساب.')).toBeVisible();

  await doctor.reload();
  await expect(head()).toContainText('موثّق');
  await lookAtAll(doctor, 'verify-verified');
  await doctor.goto(`${urls().clinic}/account/public-profile`);
  await doctor
    .getByLabel('نبذة يقرؤها المريض')
    .fill('أعالج السكري والضغط، وأستقبل الكبار والمسنين.');
  await doctor.getByRole('button', { name: 'احفظ', exact: true }).click();
  // No clinic shows the doctor yet, so it does not say that patients will read it in a minute.
  await expect(doctor.getByText('حُفظ', { exact: true })).toBeVisible();
  const where = doctor.getByTestId('profile-where');
  await where.getByRole('switch', { name: `أظهرني للمرضى في ${CLINIC}` }).click();
  await expect(where.getByRole('switch')).toBeChecked();
  await expect(where).toContainText('لم ينشرها مالك العيادة بعد');
  await lookAtAll(doctor, 'profile');
});

test('(3) the owner completes the branch, publishes and prints the poster', async () => {
  await owner.goto(`${urls().clinic}/settings/public-page`);
  await expect(owner.getByText('أكمل ما ينقص أولًا.')).toBeVisible();
  await lookAtAll(owner, 'page-before');
  await owner.getByRole('link', { name: 'افتح الفرع' }).first().click();
  await owner.getByRole('textbox', { name: 'العنوان', exact: true }).fill(STREET);
  await owner.getByLabel('علامة قريبة (اختياري)').fill('قرب صيدلية النيل');
  // The synthetic marker after the operator's prefix, as @shifa/testing writes phones.
  await owner.getByLabel('هاتف يراه المرضى').fill('0930 012 345');
  await owner.getByRole('button', { name: 'احفظ', exact: true }).click();
  await expect(owner.getByText('حُفظ عنوان الفرع.')).toBeVisible();
  await lookAtAll(owner, 'place');

  await owner.goto(`${urls().clinic}/settings/public-page`);
  await owner.getByLabel('الاسم بالإنكليزية').fill(ADDRESS);
  await expect(owner.getByText('هذا الاسم متاح.')).toBeVisible();
  await lookAtAll(owner, 'page-ready');
  await owner.getByRole('button', { name: 'انشر الصفحة' }).click();
  await owner.getByRole('dialog').getByRole('button', { name: 'انشر', exact: true }).click();
  await expect(owner.getByText('نُشرت الصفحة.')).toBeVisible();
  await expect(owner.getByTestId('page-doctor')).toContainText(name);
  await lookAtAll(owner, 'page-published');

  await owner.goto(`${urls().clinic}/settings/online-booking`);
  const rule = owner.getByTestId('online-rule');
  await rule.getByRole('switch', { name: 'الحجز متوقف' }).click();
  await rule.getByRole('checkbox', { name: /مراجعة/ }).check();
  await rule.getByRole('button', { name: 'احفظ', exact: true }).click();
  await expect(owner.getByText('حُفظت القواعد.')).toBeVisible();
  await lookAtAll(owner, 'online');

  await owner.goto(`${urls().clinic}/settings/poster`);
  await expect(owner.getByRole('button', { name: 'اطبع' })).toBeEnabled();
  await catchPrints(owner);
  await lookAtAll(owner, 'poster');
  await printed(owner, () => owner.getByRole('button', { name: 'اطبع' }).click());
  const sheet = await owner.evaluate(() => window.__shifaPrints?.at(-1) ?? '');
  expect(sheet).toContain(CLINIC);
  expect(sheet).toContain(new URL(at(ADDRESS)).host);
});

test('(4) a stranger reads the page, scripts or none, on a slow phone', async ({ browser }) => {
  const phone = { ...devices['Pixel 7'], locale: 'ar-SY', serviceWorkers: 'block' as const };
  const plain = await browser.newContext({ ...phone, javaScriptEnabled: false });
  contexts.push(plain);
  const still = await plain.newPage();
  await still.goto(at(ADDRESS));
  await expect(still.getByRole('heading', { level: 1, name: `د. ${name}` })).toBeVisible();
  await expect(still.getByText('أعالج السكري والضغط، وأستقبل الكبار والمسنين.')).toBeVisible();
  await expect(still.getByText(STREET)).toBeVisible();
  await expect(still.getByText('الدور اليوم')).toBeVisible();
  // Since A-11a-05 it leads to the booking; the phone stays beside it.
  await expect(still.getByRole('link', { name: 'خذ رقمًا' }).first()).toHaveAttribute(
    'href',
    /\/book\?/,
  );
  await expect(still.locator('a[href="tel:+963930012345"]').first()).toBeVisible();

  const context = await browser.newContext({ ...phone });
  contexts.push(context);
  const visitor = await context.newPage();
  // DevTools' «Fast 3G» with a four times slower processor; the cache is empty.
  const devtools = await context.newCDPSession(visitor);
  await devtools.send('Network.enable');
  await devtools.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 562.5,
    downloadThroughput: (1.44 * 1024 * 1024) / 8,
    uploadThroughput: (675 * 1024) / 8,
  });
  await devtools.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await visitor.goto(at(ADDRESS), { waitUntil: 'networkidle' });
  const paint = await visitor.evaluate(
    () =>
      new Promise<number>((resolve) => {
        new PerformanceObserver((list) => {
          resolve(list.getEntries().at(-1)?.startTime ?? Number.POSITIVE_INFINITY);
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      }),
  );
  process.stdout.write(`largest paint on throttled 3G: ${paint.toFixed(0)} ms\n`);
  expect(paint).toBeLessThanOrEqual(LARGEST_PAINT_MS);
  await devtools.detach();

  for (const [size, width, height] of [
    ['phone', 390, 844],
    ['desktop', 1280, 900],
  ] as const) {
    await visitor.setViewportSize({ width, height });
    await look(visitor, `a11-site-${size}`);
    await visitor.goto(at(ADDRESS, '/privacy'));
    await look(visitor, `a11-site-privacy-${size}`);
    await visitor.goto(at(ADDRESS));
  }
  const unknown = await visitor.goto(at('no-such-clinic'));
  expect(unknown?.status()).toBe(404);
  await look(visitor, 'a11-site-unknown');
  // One visit counted, without a trace of who it was.
  await owner.goto(`${urls().clinic}/settings/public-page`);
  const visits = owner.locator('dl > div', { hasText: 'زاروا الصفحة' }).locator('dd');
  await expect(visits).toHaveText(/^[1-9]\d*$/);
});

test('(5) the address moves, the old one leads on, and the owner stops the page', async () => {
  const tenant = seeded().clinics[29]?.tenantId ?? '';
  await admin.goto(`${urls().admin}/clinics/${tenant}`);
  await admin.getByRole('button', { name: 'غيّر العنوان' }).click();
  await admin.getByLabel('الاسم الجديد بالإنكليزية').fill(MOVED);
  await admin.getByLabel('السبب', { exact: true }).fill('طلب المالك اسمًا أوضح');
  await admin.getByRole('button', { name: 'متابعة' }).click();
  const question = admin.getByRole('dialog', { name: 'تغيير عنوان الصفحة' });
  await lookAtAll(admin, 'address');
  await question.getByRole('button', { name: 'غيّر العنوان' }).click();
  await expect(admin.getByText('تغيّر العنوان.')).toBeVisible();

  const visitor = await contexts.at(-1)?.newPage();
  if (!visitor) throw new Error('no visitor');
  await visitor.goto(at(ADDRESS));
  expect(new URL(visitor.url()).host).toBe(new URL(at(MOVED)).host);
  await expect(visitor.getByRole('heading', { level: 1 })).toContainText(name);

  await owner.reload();
  await expect(owner.getByText('غيّرت المنصة عنوان صفحتك.')).toBeVisible();
  await owner.getByRole('button', { name: 'أوقف الصفحة' }).click();
  await owner.getByRole('dialog').getByRole('button', { name: 'أوقف الصفحة' }).click();
  await expect(owner.getByText('الصفحة متوقفة الآن.')).toBeVisible();
  // Copies on the way live up to a minute (criterion 42).
  await expect(async () => {
    await visitor.goto(at(MOVED));
    await expect(visitor.getByText('0930 012 345').first()).toBeVisible({ timeout: 1000 });
    await expect(visitor.getByText(name)).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 75_000, intervals: [2000] });
  await look(visitor, 'a11-site-stopped');
});
