// Slice A-04-07 parts 2 and 3: booking on clinic web against the built API and a real database
// (spec A-04 criteria 8–14, 19, 26, 31–33 as seen on screen). The seventh seeded clinic's owner
// builds the A-04 world (scripts/seed-a04.ts), then, from a chart's «المواعيد» card: (1) books the
// earliest free time; (2) the owner and the branch's receptionist race for one time: one books, the
// other is told «هذا الوقت حُجز للتو» and the time is struck through; (3) books the queue doctor's
// next number; (4) overbooks a taken time within the doctor's cap after the question; (5) the
// calendar's list and day, then the seeded leave's bookings in «مواعيد تحتاج نقلاً», one moved to
// the nearest time (part 4); (6) a doctor's own calendar on a phone «مواعيدي». The calendar
// journeys share this file: the seventh clinic's world is built once (its links are one-time).
// Every screen looked at is axe clean in light and dark (`look()`).
import {
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';
import type { TotpEnrolStart } from '@shifa/contracts';
import { type A04World, seedA04World } from '../scripts/seed-a04.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, signInInPage } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-المواعيد';
const MONTHS = /كانون|شباط|آذار|نيسان|أيار|حزيران|تموز|آب|أيلول|تشرين/;

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
let ownerContext: BrowserContext | undefined;
let deskContext: BrowserContext | undefined;
let owner: Page;
let desk: Page;
let world: A04World;

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

test.beforeAll(async ({ browser }) => {
  ownerContext = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  owner = await ownerContext.newPage();
  const clinic = seeded().clinics[6]?.owner;
  if (!clinic) throw new Error('the seventh seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  world = await seedA04World(owner, async (member) => {
    // Each doctor sets a password from their link in a context of their own (keeps the owner's).
    const context = await browser.newContext(DESKTOP);
    const page = await context.newPage();
    await page.goto(`${urls().clinic}/sign-in`);
    await consumeSetupLink(page, new URL(member.link).hash.slice(1), PASSWORD);
    await context.close();
  });
  deskContext = await browser.newContext({ ...DESKTOP, viewport: { width: 1280, height: 900 } });
  desk = await deskContext.newPage();
  await desk.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(desk, new URL(world.receptionist.link).hash.slice(1), PASSWORD);
  await enrol(desk);
});

test.afterAll(async () => {
  await deskContext?.close();
  await ownerContext?.close();
});

/** Opens «موعد جديد» from the chart's card; the Drawer. */
async function openBooking(page: Page, chartIndex: number): Promise<Locator> {
  const chart = world.charts[chartIndex];
  if (!chart) throw new Error('no chart');
  await page.goto(`${urls().clinic}/patients/${chart.id}?tab=appointments`);
  const card = page.locator('[aria-labelledby="appointments-card"]');
  await expect(card.getByRole('heading', { name: 'المواعيد' })).toBeVisible();
  await card.getByRole('button', { name: 'موعد جديد' }).click();
  const drawer = page.getByTestId('book-form');
  await expect(drawer.getByRole('heading', { name: 'موعد جديد' })).toBeVisible();
  return drawer;
}

async function chooseDoctor(page: Page, drawer: Locator, name: string) {
  await drawer.getByLabel('الطبيب').click();
  await page.getByRole('option', { name }).click();
}

async function earliest(drawer: Locator) {
  const button = drawer.getByRole('button', { name: /^أقرب وقت متاح:/ });
  // After the doctor's hours today the day is empty («لا وقت متاحًا»): go to its next free date.
  const next = drawer.getByRole('button', { name: MONTHS });
  await expect(button.or(next).first()).toBeVisible();
  if (!(await button.isVisible())) await next.first().click();
  await button.click();
  await expect(drawer.getByRole('radio', { checked: true }).first()).toBeVisible();
}

test('(1) books the earliest free time from the chart', async () => {
  const drawer = await openBooking(owner, 0);
  await look(owner, 'a04-chart-card');
  await chooseDoctor(owner, drawer, world.slotDoctor.name);
  await earliest(drawer);
  await look(owner, 'a04-book-slot');
  await drawer.getByRole('button', { name: 'حفظ الموعد' }).click();
  await expect(drawer.getByText('حُجز الموعد')).toBeVisible();
  await look(owner, 'a04-book-saved');
  await drawer.getByRole('button', { name: 'تم' }).click();
});

test('(2) two members race for one time: the second is told and the time is struck', async () => {
  const mine = await openBooking(owner, 1);
  const theirs = await openBooking(desk, 2);
  await chooseDoctor(owner, mine, world.slotDoctor.name);
  await chooseDoctor(desk, theirs, world.slotDoctor.name);
  await earliest(mine);
  await earliest(theirs);
  await mine.getByRole('button', { name: 'حفظ الموعد' }).click();
  await expect(mine.getByText('حُجز الموعد')).toBeVisible();
  await theirs.getByRole('button', { name: 'حفظ الموعد' }).click();
  await expect(theirs.getByText('هذا الوقت حُجز للتو')).toBeVisible();
  const times = theirs.getByRole('radiogroup', { name: 'الأوقات المتاحة' });
  await expect(times.getByRole('radio', { checked: true })).toHaveCount(0);
  await look(desk, 'a04-book-slot-taken');
});

test('(3) books the queue doctor’s next number', async () => {
  const drawer = await openBooking(owner, 3);
  await chooseDoctor(owner, drawer, world.queueDoctor.name);
  const shift = drawer.getByRole('radio', { name: /17:00/ });
  // Late in the evening today's shift has ended: the next date with a shift is offered instead.
  const next = drawer.getByRole('button', { name: MONTHS });
  await expect(shift.or(next).first()).toBeVisible();
  if (!(await shift.isVisible())) await next.first().click();
  await shift.click();
  await expect(drawer.getByText('الرقم التالي')).toBeVisible();
  await look(owner, 'a04-book-queue');
  await drawer.getByRole('button', { name: 'حفظ الموعد' }).click();
  await expect(drawer.getByText(/حُجز الرقم \d+/)).toBeVisible();
  await drawer.getByRole('button', { name: 'تم' }).click();
});

test('(4) overbooks a taken time within the cap after the question', async () => {
  const drawer = await openBooking(owner, 4);
  await chooseDoctor(owner, drawer, world.slotDoctor.name);
  await earliest(drawer);
  await drawer.getByRole('switch', { name: /حجز إضافي/ }).click();
  const taken = drawer.getByRole('radio', { name: /محجوز/ }).first();
  await taken.click();
  await expect(drawer.getByText(/محجوز$/).first()).toBeVisible();
  await drawer.getByRole('button', { name: 'حفظ حجز إضافي' }).click();
  const ask = owner.getByRole('alertdialog');
  await expect(ask.getByText(/حجز إضافي في \d\d:\d\d؟/)).toBeVisible();
  await look(owner, 'a04-book-overbook-ask');
  await ask.getByRole('button', { name: 'احجز إضافيًا' }).click();
  await expect(drawer.getByText('حُجز الموعد')).toBeVisible();
});

test('(5) a leave sends its bookings to «مواعيد تحتاج نقلاً»; the owner moves one to the nearest time', async () => {
  await owner.goto(`${urls().clinic}/appointments`);
  await expect(owner.getByRole('heading', { name: 'المواعيد', level: 1 })).toBeVisible();
  await look(owner, 'a04-calendar-list');
  await owner.getByRole('radio', { name: 'يوم' }).click();
  await expect(owner.locator('main section[aria-label^="مواعيد"]')).toBeVisible();
  await look(owner, 'a04-calendar-day');
  await owner
    .getByRole('link', { name: /تحتاج نقلاً/ })
    .first()
    .click();
  await expect(owner.getByRole('heading', { name: 'مواعيد تحتاج نقلاً', level: 1 })).toBeVisible();
  await expect(owner.getByText(/إجازة الطبيب · أُضيف/).first()).toBeVisible();
  await look(owner, 'a04-needs-moving');
  await owner
    .getByRole('button', { name: /^نقل إلى / })
    .first()
    .click();
  const ask = owner.getByRole('alertdialog');
  await ask.getByRole('button', { name: 'نقل' }).click();
  await expect(owner.getByText(/نُقل موعد .* إلى /)).toBeVisible();
  await expect(owner.getByRole('button', { name: 'إبلاغ عبر واتساب' })).toBeVisible();
});

test('(6) a doctor sees only their own calendar on a phone', async ({ browser }) => {
  const context = await browser.newContext({
    ...devices['Pixel 7'],
    locale: 'ar-SY',
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  await page.goto(`${urls().clinic}/sign-in`);
  await signInInPage(page, world.slotDoctor.phone, PASSWORD);
  await page.goto(`${urls().clinic}/appointments`);
  await expect(page.getByRole('heading', { name: 'مواعيدي', level: 1 })).toBeVisible();
  await expect(page.getByText('كل أطباء الفرع')).toHaveCount(0);
  const grid = page.locator('main section[aria-label^="مواعيد"]');
  await expect(grid).toBeVisible();
  await expect(grid.getByRole('group', { name: world.queueDoctor.name })).toHaveCount(0);
  await look(page, 'a04-calendar-doctor-phone');
  await context.close();
});
