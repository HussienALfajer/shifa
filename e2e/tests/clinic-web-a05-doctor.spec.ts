// Slice A-05-15: «دوري», «إعدادات الدور» and «الشاشات» on clinic web against the built API, a real
// database and Centrifugo (spec A-05 criteria 10, 19, 29, 43–45 as seen on screen). The tenth
// seeded clinic's owner builds the A-05 world (scripts/seed-a05.ts), and its doctor signs in on a
// phone. (1) the doctor's «التالي» from «دوري» reaches the owner's «الدور اليوم» within 2 s;
// (2) the owner saves a doctor's walk-in rule, said to apply from the next occurrence; (3) a TV
// page shows its pairing code, the owner adds the screen with that code, the TV leaves pairing;
// the owner revokes it and the TV returns to pairing saying so. The journeys share this file and
// run in order (the links are one-time). Every screen looked at is axe clean in light and dark.
import {
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';
import type { QueueCard, QueueToday, TotpEnrolStart } from '@shifa/contracts';
import { type A05World, command, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-دوري';
/** A press seen on the other browser: the realtime signal and the refetch (criterion 20). */
const LIVE_MS = 2_000;

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
const PHONE = { ...devices['Pixel 7'], locale: 'ar-SY', serviceWorkers: 'block' as const };
let ownerContext: BrowserContext | undefined;
let doctorContext: BrowserContext | undefined;
let tvContext: BrowserContext | undefined;
let owner: Page;
let doctor: Page;
let world: A05World;

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

test.beforeAll(async ({ browser }) => {
  ownerContext = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  owner = await ownerContext.newPage();
  const clinic = seeded().clinics[9]?.owner;
  if (!clinic) throw new Error('the tenth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  // OD-180 (A-05-13): the owner's reception writes come from a registered device.
  await registerDevice(owner, 'مكتب المالك');
  doctorContext = await browser.newContext(PHONE);
  doctor = await doctorContext.newPage();
  // The doctor's phone uses their one-time link as the world is built (the seed needs them active).
  world = await seedA05World(
    owner,
    async (member) => {
      await doctor.goto(`${urls().clinic}/sign-in`);
      await consumeSetupLink(doctor, new URL(member.link).hash.slice(1), PASSWORD);
    },
    2026_12_16,
  );
  await enrol(doctor);
});

test.afterAll(async () => {
  await tvContext?.close();
  await doctorContext?.close();
  await ownerContext?.close();
});

/** The doctor's card on the owner's board. */
const card = (page: Page): Locator =>
  page.getByRole('region', { name: `دور ${world.doctor.name}` });

async function held(): Promise<QueueCard> {
  const day = await expectCall<QueueToday>(
    owner,
    200,
    'GET',
    `/queue/today?branchId=${world.branchId}`,
  );
  const found = day.cards.find((c) => c.doctor.memberId === world.doctor.id);
  if (!found) throw new Error('no card for the doctor today');
  return found;
}

test('(1) «التالي» from «دوري» reaches «الدور اليوم» within 2 s', async () => {
  for (const booking of world.bookings.slice(0, 2)) {
    await expectCall(owner, 200, 'POST', `/appointments/${booking.id}/arrive`, command());
  }
  const first = (await held()).waiting[0];
  const ticket = first?.ticketNumber ?? null;
  if (!first || ticket === null) throw new Error('nobody waiting');
  const number = String(ticket);

  await owner.goto(`${urls().clinic}/queue`);
  await expect(card(owner)).toBeVisible();
  await doctor.goto(`${urls().clinic}/queue/mine`);
  await expect(doctor.getByRole('heading', { name: 'دوري', level: 1 })).toBeVisible();
  await expect(doctor.getByTestId('my-queue-next')).toContainText(first.patient.displayName);
  await look(doctor, 'a05-my-queue');

  await doctor.getByRole('button', { name: `التالي: ${number}` }).click();
  // The Toast itself: for a moment its screen-reader copy, outside this region, holds the same words.
  const toasts = doctor.getByRole('region', { name: 'الإشعارات', exact: true });
  await expect(toasts.getByText(new RegExp(`^نُودي الرقم ${number}`))).toBeVisible();
  await expect(doctor.getByTestId('my-queue-now')).toContainText(first.patient.displayName);
  await expect(card(owner).getByRole('button', { name: `إعادة نداء ${number}` })).toBeVisible({
    timeout: LIVE_MS,
  });
  await look(doctor, 'a05-my-queue-called');
});

test('(2) the owner saves a walk-in rule, applied from the next occurrence', async () => {
  await owner.goto(`${urls().clinic}/settings/queue`);
  await expect(owner.getByRole('heading', { name: 'إعدادات الدور', level: 1 })).toBeVisible();
  const row = owner.getByTestId('queue-setting-row').filter({ hasText: world.doctor.name });
  await expect(row.getByTestId('queue-order-example')).toBeVisible();
  await look(owner, 'a05-queue-settings');
  await row.getByRole('radio', { name: 'حسب الوصول' }).click();
  await row.getByRole('button', { name: 'حفظ' }).click();
  await expect(owner.getByTestId('queue-settings-saved')).toContainText('يسري من دوره التالي');
});

test('(3) a TV pairs with its code, then is revoked and returns to pairing', async ({
  browser,
}) => {
  tvContext = await browser.newContext({
    ...DESKTOP,
    viewport: { width: 1280, height: 720 },
  });
  const tv = await tvContext.newPage();
  await tv.goto(`${urls().clinic}/tv`);
  const digits = tv.locator('[data-slot="pairing-digits"]');
  await expect(digits).toBeVisible();
  const code = ((await digits.textContent()) ?? '').replace(/\D/g, '');
  expect(code).toHaveLength(6);

  await owner.goto(`${urls().clinic}/settings/screens`);
  await expect(owner.getByRole('heading', { name: 'الشاشات', level: 1 })).toBeVisible();
  await owner.getByRole('button', { name: 'إضافة شاشة' }).first().click();
  const dialog = owner.getByRole('dialog');
  await dialog.getByLabel('اسم الشاشة').fill('شاشة الصالة');
  await look(owner, 'a05-screens-add');
  await dialog.getByRole('button', { name: 'التالي: الرمز' }).click();
  await dialog.locator('input[autocomplete="one-time-code"]').fill(code);
  await dialog.getByRole('button', { name: 'ربط الشاشة' }).click();
  await expect(dialog.getByText('رُبطت «شاشة الصالة»')).toBeVisible();
  await dialog.getByRole('button', { name: 'تم' }).click();

  // The TV polls its code every 3 s, then reads its numbers.
  await expect(tv.locator('[data-slot="tv-screen"]')).toBeVisible({ timeout: 15_000 });
  const screen = owner.getByTestId('screen-card').filter({ hasText: 'شاشة الصالة' });
  await expect(screen).toBeVisible();
  await look(owner, 'a05-screens-list');

  await screen.getByRole('button', { name: 'إجراءات شاشة الصالة' }).click();
  await owner.getByRole('menuitem', { name: 'إلغاء الربط' }).click();
  await owner.getByRole('alertdialog').getByRole('button', { name: 'إلغاء الربط' }).click();
  await expect(owner.getByTestId('screens-revoked')).toContainText('شاشة الصالة');
  await expect(tv.getByText('أُلغي ربط هذه الشاشة')).toBeVisible({ timeout: 20_000 });
});
