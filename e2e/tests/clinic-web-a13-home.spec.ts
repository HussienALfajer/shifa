// Slice A-13-03: the home page on clinic web against the built API and a real database (spec A-13 criteria
// 1 to 9, 17 to 24, 28). The thirty-ninth seeded clinic has two branches. (1) the owner in «كل الفروع»: the
// day, each branch's line, and an appointment to move that opens its list in its branch, switched to on
// the way; (2) «الدور اليوم» asks for the branch first; (3) the amount is asked for only at «إظهار»;
// (4) reception's home without a connection says its device's day, and comes back by itself; (5) the
// two lists of what waits, and «حول التطبيق» from «حسابي». In order. Every screen looked at is axe
// clean in light and dark, at the drawing's widths.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { AppointmentCard, Branch, TotpEnrolStart } from '@shifa/contracts';
import { damascusDate } from '../scripts/seed-a04.ts';
import { type A05World, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice, sessionOf } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الرئيسية';
const SECOND = 'فرع اعزاز';

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1366, height: 768 },
};
const contexts: BrowserContext[] = [];
let owner: Page;
let desk: Page;
let world: A05World;
let main = '';

async function enrol(page: Page): Promise<void> {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

async function lookAtAll(page: Page, name: string) {
  for (const [size, width, height] of [
    ['phone', 390, 844],
    ['tablet', 768, 1024],
    ['desktop', 1366, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await look(page, `a13-${name}-${size}`);
  }
}

const base = () => urls().clinic;
const home = (page: Page) => page.getByTestId('home');
const section = (page: Page, name: string) => home(page).getByRole('region', { name });
const toAll = async (page: Page) => {
  await page.goto(`${base()}/`);
  await page.getByTestId('clinic-switcher').click();
  await page
    .getByRole('menu')
    .getByRole('menuitemradio', { name: 'كل الفروع', exact: true })
    .click();
  await expect(section(page, 'الفروع')).toBeVisible();
};

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    context.setDefaultTimeout(20_000);
    contexts.push(context);
    return context.newPage();
  };
  [owner, desk] = [await open(), await open()];
  const doctor = await open();
  const clinic = seeded().clinics[38]?.owner;
  if (!clinic) throw new Error('the thirty-ninth seeded clinic is missing');
  await owner.goto(`${base()}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(
    owner,
    async (added) => {
      await doctor.goto(`${base()}/sign-in`);
      await consumeSetupLink(doctor, new URL(added.link).hash.slice(1), PASSWORD);
    },
    2027_01_17,
  );
  const { active } = await expectCall<{ active: Branch[] }>(owner, 200, 'GET', '/branches');
  main = active.find((b) => b.id === world.branchId)?.name ?? '';
  await expectCall<Branch>(owner, 201, 'POST', '/branches', { name: SECOND });
  // Booked for tomorrow, then the doctor is away: it waits to be moved.
  await expectCall<AppointmentCard>(owner, 201, 'POST', '/appointments', {
    id: crypto.randomUUID(),
    patientId: world.charts[5]?.id,
    branchId: world.branchId,
    doctorId: world.doctor.id,
    typeId: world.type.id,
    start: null,
    queue: { date: damascusDate(1), shiftId: '00:00' },
    roomId: null,
    note: null,
    source: 'phone',
    overbook: false,
  });
  await expectCall(owner, 201, 'POST', '/scheduling/exceptions', {
    branchId: world.branchId,
    kind: 'leave',
    memberId: world.doctor.id,
    from: damascusDate(1),
    to: damascusDate(1),
    startTime: null,
    endTime: null,
    mode: null,
    stepMinutes: null,
    capacity: null,
    reasonKey: 'travel',
    reasonText: null,
  });
  await desk.goto(`${base()}/sign-in`);
  await consumeSetupLink(desk, new URL(world.receptionist.link).hash.slice(1), PASSWORD);
  await enrol(desk);
  await registerDevice(desk, 'استقبال-1');
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the owner of every branch: the day, the lines, and an item opened in its branch', async () => {
  await toAll(owner);
  const today = section(owner, 'اليوم');
  await expect(today.getByText('لم يحضروا بعد')).toBeVisible();
  await expect(section(owner, 'الفروع').getByRole('button')).toHaveCount(2);
  const item = section(owner, 'ينتظرك').getByRole('button', { name: /مواعيد تحتاج نقلاً/ });
  await expect(item).toContainText(`${main} · أقربها غدًا`);
  // A clinic this new still has steps to do.
  await expect(home(owner).getByRole('region', { name: 'تجهيز العيادة' })).toBeVisible();
  await lookAtAll(owner, 'home-all');
  await item.click();
  await expect(owner).toHaveURL(`${base()}/appointments/needs-moving`);
  await expect(owner.getByRole('heading', { name: 'مواعيد تحتاج نقلاً', level: 1 })).toBeVisible();
  await expect(owner.getByTestId('clinic-switcher')).toContainText(main);
  expect((await sessionOf(owner)).branchId).toBe(world.branchId);
});

test('(2) «الدور اليوم» in every branch asks which one', async () => {
  await toAll(owner);
  await home(owner).getByRole('button', { name: 'الدور اليوم' }).click();
  const question = owner.getByRole('dialog');
  await expect(question).toContainText('الدور اليوم في أي فرع؟');
  await lookAtAll(owner, 'home-ask');
  await question.getByRole('button', { name: new RegExp(SECOND) }).click();
  await expect(owner).toHaveURL(`${base()}/queue`);
  await expect(owner.getByTestId('clinic-switcher')).toContainText(SECOND);
});

test('(3) the amount of the day is asked for only at «إظهار»', async () => {
  const asked: string[] = [];
  owner.on('request', (request) => {
    if (request.url().includes('/api/reports/')) asked.push(new URL(request.url()).search);
  });
  await toAll(owner);
  const amount = home(owner).locator('[data-slot="hidden-figure"]');
  await expect(amount).toContainText('مخفي');
  expect(asked).toEqual([]);
  await amount.getByRole('button').click();
  await expect(amount.locator('[data-slot="hidden-figure-value"]')).toBeVisible();
  expect(asked).toEqual(['?period=today']);
  await look(owner, 'a13-home-amount');
  await amount.getByRole('button', { name: /^إخفاء/ }).click();
  await expect(amount).toContainText('مخفي');
});

test('(4) reception without a connection: the device’s day, and back by itself', async () => {
  const pulled = () =>
    desk.waitForResponse((r) => /\/api\/offline\/(snapshot|changes)/.test(r.url()));
  const stored = pulled();
  await desk.goto(`${base()}/queue`);
  await expect(desk.getByText(world.bookings[0]?.patient.displayName ?? '').first()).toBeVisible();
  expect((await stored).status()).toBe(200);
  await desk.getByRole('link', { name: 'الرئيسية' }).click();
  await expect(home(desk)).toContainText('حُدّثت');
  await lookAtAll(desk, 'home-desk');
  // Back at the board, which hears of the day after the home page did; then the line is cut.
  const again = pulled();
  await desk.getByRole('link', { name: 'الدور اليوم' }).first().click();
  expect((await again).status()).toBe(200);
  await expect(desk.getByText(world.bookings[0]?.patient.displayName ?? '').first()).toBeVisible();
  await desk.context().setOffline(true);
  await desk.evaluate(() => {
    window.dispatchEvent(new Event('offline'));
  });
  await desk.getByRole('link', { name: 'الرئيسية' }).click();
  await expect(home(desk)).toContainText('من هذا الجهاز، حتى');
  await expect(desk.getByText('الدور يعمل من هذا الجهاز')).toBeVisible();
  const coming = section(desk, 'اليوم').locator('[data-slot="figure-tile"]').nth(2);
  await expect(coming).toContainText(`لم يحضروا بعد${String(world.bookings.length)}`);
  await expect(section(desk, 'ينتظرك')).toContainText('يحتاج هذا القسم إلى الإنترنت');
  await lookAtAll(desk, 'home-offline');
  // An arrival written meanwhile is sent from the home page itself, and its figures then know it.
  const [first] = world.bookings;
  await desk.getByRole('link', { name: 'الدور اليوم' }).first().click();
  await desk.getByRole('button', { name: `حضر: ${first?.patient.displayName ?? ''}` }).click();
  await expect(desk.getByText('(مؤقت)').first()).toBeVisible();
  await desk.getByRole('link', { name: 'الرئيسية' }).click();
  await expect(section(desk, 'اليوم').locator('[data-slot="figure-tile"]').first()).toContainText(
    'في الانتظار1',
  );
  const sent = desk.waitForResponse((r) => r.url().endsWith('/api/offline/commands'));
  await desk.context().setOffline(false);
  await desk.evaluate(() => {
    window.dispatchEvent(new Event('online'));
  });
  expect((await sent).status()).toBe(200);
  await expect(home(desk)).toContainText('حُدّثت');
  await expect(section(desk, 'اليوم').locator('[data-slot="figure-tile"]').first()).toContainText(
    'في الانتظار1',
  );
  await expect(
    section(desk, 'ينتظرك').getByRole('link', { name: /مواعيد تحتاج نقلاً/ }),
  ).toBeVisible();
});

test('(5) the two lists of what waits, and «حول التطبيق» from «حسابي»', async () => {
  await owner.goto(`${base()}/billing/sessions?view=waiting`);
  await expect(owner.getByText('لا صندوق بانتظار الموافقة.')).toBeVisible();
  await look(owner, 'a13-drawers-waiting');
  await owner.getByRole('radio', { name: 'حسب اليوم' }).click();
  await expect(owner).toHaveURL(`${base()}/billing/sessions`);
  await owner.goto(`${base()}/reports/statements?view=waiting`);
  await expect(owner.getByText('لا كشف بانتظار الموافقة.')).toBeVisible();
  await look(owner, 'a13-statements-waiting');
  await owner.goto(`${base()}/account`);
  await owner.getByRole('link', { name: /حول التطبيق/ }).click();
  await expect(owner.getByRole('heading', { name: 'حول التطبيق' })).toBeVisible();
  await owner.getByRole('link', { name: 'رجوع إلى «حسابي»' }).click();
  await expect(owner).toHaveURL(`${base()}/account`);
});
