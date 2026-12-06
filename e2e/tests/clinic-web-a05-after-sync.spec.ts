// Slice A-05-16: printing offline and «بعد المزامنة» against the built API, a real database and
// Centrifugo (spec A-05 criteria 15, 22–25, 40–42; drawing `A05Sync`). The twelfth seeded clinic's
// owner builds the A-05 world (scripts/seed-a05.ts, its own seed) and, with the branch's
// receptionist, keeps the board on two reception devices. The network is cut with
// `context.setOffline`; `window.print` is counted, not opened. (1) a walk-in saved offline with
// «حفظ وطباعة» prints its ticket «مؤقت»; the other device mints the same number; after sync the
// remap is listed («مؤقت 6 ← 7») and reprinted from the server with the new number. (2) the A4
// day list prints from the device with «طُبعت دون اتصال». (3) an arrival made offline on an
// appointment cancelled online is a conflict offering «مراجع بدون موعد», which opens the drawer
// with that chart. (4) sign-out with a change unsent asks; «الخروج وحذفها» deletes the store.
import {
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';
import type { AppointmentCard, QueueCard, QueueToday, TotpEnrolStart } from '@shifa/contracts';
import { type A05World, bookToday, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-بعد-المزامنة';
const SYNC_MS = 20_000;

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
let ownerContext: BrowserContext | undefined;
let deskContext: BrowserContext | undefined;
let owner: Page;
let desk: Page;
let world: A05World;

async function enrol(page: Page): Promise<void> {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

/** `window.print` counted on every page of the context (the print dialog never opens). */
async function countPrints(context: BrowserContext) {
  await context.addInitScript(() => {
    const w = window as unknown as { printed: number; print: () => void };
    w.printed = 0;
    w.print = () => {
      w.printed += 1;
    };
  });
}

const prints = (page: Page) =>
  page.evaluate(() => (window as unknown as { printed: number }).printed);

test.beforeAll(async ({ browser }) => {
  ownerContext = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  await countPrints(ownerContext);
  owner = await ownerContext.newPage();
  const clinic = seeded().clinics[11]?.owner;
  if (!clinic) throw new Error('the twelfth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(
    owner,
    async (member) => {
      const context = await browser.newContext(DESKTOP);
      const page = await context.newPage();
      await page.goto(`${urls().clinic}/sign-in`);
      await consumeSetupLink(page, new URL(member.link).hash.slice(1), PASSWORD);
      await context.close();
    },
    2026_12_16,
  );
  deskContext = await browser.newContext({ ...DESKTOP, viewport: { width: 1280, height: 900 } });
  await countPrints(deskContext);
  desk = await deskContext.newPage();
  await desk.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(desk, new URL(world.receptionist.link).hash.slice(1), PASSWORD);
  await enrol(desk);
  await registerDevice(desk, 'استقبال-1');
});

test.afterAll(async () => {
  await deskContext?.close();
  await ownerContext?.close();
});

const card = (page: Page): Locator =>
  page.getByRole('region', { name: `دور ${world.doctor.name}` });
const banner = (page: Page) => page.getByTestId('offline-banner');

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

async function openBoard(page: Page) {
  const stored = page.waitForResponse((r) => /\/api\/offline\/(snapshot|changes)/.test(r.url()));
  await page.goto(`${urls().clinic}/queue`);
  await expect(page.getByRole('heading', { name: 'الدور اليوم', level: 1 })).toBeVisible();
  await expect(card(page)).toBeVisible();
  expect((await stored).status()).toBe(200);
}

async function cut(context: BrowserContext | undefined, page: Page) {
  await context?.setOffline(true);
  await page.evaluate(() => {
    window.dispatchEvent(new Event('offline'));
  });
  await expect(banner(page)).toHaveAttribute('data-state', 'offline');
}

async function restore(context: BrowserContext | undefined, page: Page) {
  await context?.setOffline(false);
  await page.evaluate(() => {
    window.dispatchEvent(new Event('online'));
  });
}

/** A walk-in saved on the device for a chart of today; printed with «حفظ وطباعة» when asked. */
async function walkInOffline(page: Page, name: string, print: boolean): Promise<string> {
  await page.getByRole('button', { name: 'مراجع بدون موعد', exact: true }).click();
  const drawer = page.getByTestId('queue-walk-in');
  await expect(drawer.getByTestId('walk-in-offline')).toBeVisible();
  await drawer.getByLabel('ابحث عن المريض').fill(name);
  await drawer.getByRole('button', { name: 'اختيار' }).first().click();
  await drawer.getByRole('button', { name: print ? 'حفظ وطباعة' : 'حفظ على الجهاز' }).click();
  const saved = drawer.getByTestId('walk-in-saved-offline');
  await expect(saved).toBeVisible();
  const number = (await saved.locator('b').textContent()) ?? '';
  await drawer.getByRole('button', { name: 'تم' }).click();
  return number;
}

/** The names of the device's offline stores (no patient data is read). */
const storeNames = (page: Page) =>
  page.evaluate(async () =>
    (await indexedDB.databases())
      .map((d) => d.name ?? '')
      .filter((n) => n.startsWith('shifa-offline:')),
  );

test('(1) a walk-in printed «مؤقت» offline; after sync the remap is listed and reprinted', async () => {
  await openBoard(owner);
  await openBoard(desk);
  await cut(ownerContext, owner);
  await cut(deskContext, desk);
  const [a, b] = [world.charts[2], world.charts[3]];
  if (!a || !b) throw new Error('charts');
  expect(await walkInOffline(desk, a.displayName, false)).toBe('م5');
  const before = await prints(owner);
  expect(await walkInOffline(owner, b.displayName, true)).toBe('م5');
  expect(await prints(owner)).toBe(before + 1);
  await look(owner, 'a05-ticket-provisional');

  await restore(deskContext, desk);
  await expect(banner(desk)).toHaveAttribute('data-state', 'synced', { timeout: SYNC_MS });
  await restore(ownerContext, owner);
  await expect(banner(owner)).toHaveAttribute('data-state', 'synced', { timeout: SYNC_MS });

  await owner.goto(`${urls().clinic}/queue/offline`);
  const after = owner.getByTestId('after-sync');
  await expect(after).toContainText('أرقام تغيّرت · 1');
  await expect(after).toContainText('مؤقت 5 ← 6');
  await look(owner, 'a05-after-sync-results');
  const printed = await prints(owner);
  await after.getByRole('button', { name: 'إعادة طباعة', exact: true }).click();
  await expect(owner.getByTestId('queue-print-tickets')).toContainText('6');
  expect(await prints(owner)).toBe(printed + 1);
  await after.getByRole('button', { name: 'تمّت مراجعة الكل' }).click();
  await expect(after).toContainText('لا شيء للمراجعة');
  await look(owner, 'a05-after-sync-clean');
});

test('(2) the A4 day list prints from the device', async () => {
  await openBoard(desk);
  await cut(deskContext, desk);
  const before = await prints(desk);
  await banner(desk).getByRole('button', { name: 'طباعة قائمة اليوم' }).click();
  const sheet = desk.getByTestId('queue-print-day');
  await expect(sheet).toContainText(world.doctor.name);
  await expect(sheet.getByTestId('print-offline-line').first()).toContainText('طُبعت دون اتصال');
  expect(await prints(desk)).toBe(before + 1);
  await restore(deskContext, desk);
  await expect(banner(desk)).not.toHaveAttribute('data-state', 'offline', { timeout: SYNC_MS });
});

test('(3) an arrival on an appointment cancelled online is a conflict with «مراجع بدون موعد»', async () => {
  const booked = await bookToday(owner, world);
  await openBoard(desk);
  await expect(card(desk)).toContainText(booked.patient.displayName);
  await cut(deskContext, desk);
  await card(desk)
    .getByRole('button', { name: `حضر: ${booked.patient.displayName}` })
    .click();
  await expect(banner(desk)).toContainText('تغيير واحد بانتظار المزامنة');
  await expectCall<AppointmentCard>(owner, 200, 'POST', `/appointments/${booked.id}/cancel`, {
    reason: 'clinic',
    expectedUpdatedAt: booked.updatedAt,
  });

  await restore(deskContext, desk);
  await expect(banner(desk)).not.toHaveAttribute('data-state', 'offline', { timeout: SYNC_MS });
  await desk.goto(`${urls().clinic}/queue/offline`);
  const after = desk.getByTestId('after-sync');
  await expect(after).toContainText('تعارضات · 1');
  await expect(after).toContainText('أُلغي الموعد قبل الحضور');
  await after.getByRole('button', { name: 'مراجع بدون موعد' }).click();
  const drawer = desk.getByTestId('queue-walk-in');
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText(booked.patient.displayName);
  const now = await held();
  expect(now.waiting.some((e) => e.appointmentId === booked.id)).toBe(false);
});

test('(4) sign-out with a change unsent asks; «الخروج وحذفها» deletes the store', async () => {
  await openBoard(desk);
  const next = (await held()).notArrived[0];
  if (!next) throw new Error('nobody booked');
  // The server takes nothing: the change stays on the device while online.
  await desk.route('**/api/offline/commands', (route) =>
    route.fulfill({ status: 503, json: { error: { code: 'unavailable', message: 'Error' } } }),
  );
  await cut(deskContext, desk);
  await card(desk)
    .getByRole('button', { name: `حضر: ${next.patient.displayName}` })
    .click();
  await restore(deskContext, desk);
  expect(await storeNames(desk)).toHaveLength(1);

  await desk.getByRole('navigation').getByRole('button', { name: 'خروج', exact: true }).click();
  const asked = desk.getByRole('alertdialog');
  await expect(asked).toContainText('تغيير واحد لم تُرسل بعد');
  await look(desk, 'a05-sign-out-pending');
  await asked.getByRole('button', { name: 'البقاء' }).click();
  await expect(asked).toHaveCount(0);
  await expect(desk).toHaveURL(/\/queue/);

  await desk.getByRole('navigation').getByRole('button', { name: 'خروج', exact: true }).click();
  await desk.getByRole('alertdialog').getByRole('button', { name: 'الخروج وحذفها' }).click();
  await expect(desk).toHaveURL(/\/sign-in/, { timeout: SYNC_MS });
  expect(await storeNames(desk)).toEqual([]);
  await desk.unroute('**/api/offline/commands');
});
