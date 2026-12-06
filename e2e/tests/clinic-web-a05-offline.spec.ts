// Slice A-05-13: offline reception against the built API, a real database and Centrifugo (spec A-05
// criteria 21–27, 41; the S1 scenarios on the real module). The eleventh seeded clinic's owner builds
// the A-05 world (scripts/seed-a05.ts, on its own seed) and, with the branch's receptionist, keeps
// the board on two reception devices (two browsers, each a registered device). The network is cut
// with `context.setOffline`. (1) an arrival and a walk-in with a chart registered offline, then
// sync: both on the server, the banner «متصل». (2) two devices offline mint the same «م6»: the
// server numbers them in upload order without a gap or a duplicate, and the remap is stored on
// the device that made it. (3) a degraded link: the upload's answer is cut after the server
// applied it; the retry sends the same ids and is answered `replayed`, applied once. (4) the
// session expires during the outage: the changes stay on the device and are sent once after
// sign-in. (5) tenant scoping: each device holds only its own clinic × branch × member store.
// (6) «تسجيل هذا الجهاز» (OD-181, no drawing: its screenshots go to the owner): another member's
// device refused and asked again, a label taken, and a first run.
// Not here (proven by the API's S1 suite, apps/api/test/offline/offline-scenarios.test.ts, and by
// offline-shell.spec.ts): two hours on a fake clock, a command synced after midnight, and the
// browser restarted offline (the service worker is blocked in this journey).
import {
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';
import type { QueueCard, QueueToday, TotpEnrolStart } from '@shifa/contracts';
import { type A05World, newPerson, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import {
  consumeSetupLink,
  expectCall,
  expireSession,
  registerDevice,
  sessionOf,
} from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { passChallenge, signInThroughScreen } from '../support/screens.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-دون-اتصال';
const SYNC_MS = 20_000;

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
let ownerContext: BrowserContext | undefined;
let deskContext: BrowserContext | undefined;
let owner: Page;
let desk: Page;
let world: A05World;
let deskKey = '';

async function enrol(page: Page): Promise<string> {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
  return start.manualKey;
}

test.beforeAll(async ({ browser }) => {
  ownerContext = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  owner = await ownerContext.newPage();
  const clinic = seeded().clinics[10]?.owner;
  if (!clinic) throw new Error('the eleventh seeded clinic is missing');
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
    2026_12_13,
  );
  deskContext = await browser.newContext({ ...DESKTOP, viewport: { width: 1280, height: 900 } });
  desk = await deskContext.newPage();
  await desk.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(desk, new URL(world.receptionist.link).hash.slice(1), PASSWORD);
  deskKey = await enrol(desk);
  await registerDevice(desk, 'استقبال-1');
});

test.afterAll(async () => {
  await deskContext?.close();
  await ownerContext?.close();
});

const card = (page: Page): Locator =>
  page.getByRole('region', { name: `دور ${world.doctor.name}` });
const banner = (page: Page) => page.getByTestId('offline-banner');

/** The doctor's card as the server holds it now. */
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

/** The board open, with today kept on the device (its snapshot, or the changes since, answered). */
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

interface DeviceStore {
  names: string[];
  outbox: number;
  results: {
    commandId: string;
    result: { outcome: string; remaps: { ticketNumber?: { from: number; to: number } } };
  }[];
}

/** What the device keeps in IndexedDB, read in the page (no patient data is read here). */
function deviceStore(page: Page): Promise<DeviceStore> {
  return page.evaluate(async () => {
    const names = (await indexedDB.databases())
      .map((d) => d.name ?? '')
      .filter((n) => n.startsWith('shifa-offline:'));
    let outbox = 0;
    const results: DeviceStore['results'] = [];
    for (const name of names) {
      await new Promise<void>((resolve, reject) => {
        const open = indexedDB.open(name);
        open.onerror = () => {
          reject(new Error('store'));
        };
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['outbox', 'results'], 'readonly');
          const count = tx.objectStore('outbox').count();
          const all = tx.objectStore('results').getAll();
          tx.oncomplete = () => {
            outbox += count.result;
            results.push(...(all.result as DeviceStore['results']));
            db.close();
            resolve();
          };
        };
      });
    }
    return { names, outbox, results };
  });
}

/** A walk-in saved on the device for a chart of today (found by its first name). */
async function walkInOffline(page: Page, name: string): Promise<string> {
  await page.getByRole('button', { name: 'مراجع بدون موعد', exact: true }).click();
  const drawer = page.getByTestId('queue-walk-in');
  await expect(drawer.getByTestId('walk-in-offline')).toBeVisible();
  await drawer.getByLabel('ابحث عن المريض').fill(name);
  await drawer.getByRole('button', { name: 'اختيار' }).first().click();
  await drawer.getByRole('button', { name: 'حفظ على الجهاز' }).click();
  const saved = drawer.getByTestId('walk-in-saved-offline');
  await expect(saved).toBeVisible();
  const number = (await saved.locator('b').textContent()) ?? '';
  await drawer.getByRole('button', { name: 'تم' }).click();
  return number;
}

test('(1) an arrival and a walk-in with a new chart offline, then sync', async () => {
  await openBoard(desk);
  const first = (await held()).notArrived[0];
  if (!first) throw new Error('nobody booked');
  const name = first.patient.displayName;
  await cut(deskContext, desk);

  await card(desk)
    .getByRole('button', { name: `حضر: ${name}` })
    .click();
  await expect(desk.getByText(`حضر ${name} · الرقم`)).toBeVisible();
  await expect(card(desk)).toContainText('بانتظار المزامنة');
  await expect(banner(desk)).toContainText('تغيير واحد بانتظار المزامنة');

  await desk.getByRole('button', { name: 'مراجع بدون موعد', exact: true }).click();
  const drawer = desk.getByTestId('queue-walk-in');
  await expect(drawer.getByTestId('walk-in-offline')).toBeVisible();
  await drawer.getByRole('button', { name: 'تسجيل سريع' }).click();
  const who = newPerson();
  await drawer.getByLabel('الاسم الأول').fill(who.given);
  await drawer.getByLabel('الكنية').fill(who.family);
  await drawer.getByLabel('هاتف التواصل').fill(who.phone);
  await drawer.getByLabel('العمر بالسنوات').fill('41');
  await drawer.getByRole('radio', { name: 'ذكر' }).click();
  await drawer.getByRole('button', { name: 'حفظ على الجهاز' }).click();
  const saved = drawer.getByTestId('walk-in-saved-offline');
  await expect(saved).toContainText('م5');
  await expect(saved).toContainText('م-0001');
  await expect(saved).toContainText('رقم مؤقت');
  await look(desk, 'a05-walk-in-saved-offline');
  await drawer.getByRole('button', { name: 'تم' }).click();
  await expect(card(desk)).toContainText('م5');
  await look(desk, 'a05-board-offline');

  await restore(deskContext, desk);
  await expect(banner(desk)).toHaveAttribute('data-state', 'synced', { timeout: SYNC_MS });
  await expect(banner(desk)).toContainText('متصل');
  await look(desk, 'a05-board-synced');
  const now = await held();
  expect(now.waiting.map((e) => e.appointmentId)).toContain(first.appointmentId);
  const walkIn = now.waiting.find((e) => e.source === 'walk_in');
  expect(walkIn?.patient.displayName).toContain(who.given);
  expect(walkIn?.ticketNumber).toBe(5);
  expect((await deviceStore(desk)).outbox).toBe(0);
});

test('(2) two devices offline mint the same number: no gap, no duplicate, the remap kept', async () => {
  await openBoard(owner);
  await openBoard(desk);
  await cut(ownerContext, owner);
  await cut(deskContext, desk);
  // The device holds today's patients only: two of today's charts walk in again.
  const [a, b] = [world.charts[2], world.charts[3]];
  if (!a || !b) throw new Error('charts');
  const onDesk = await walkInOffline(desk, a.displayName);
  const onOwner = await walkInOffline(owner, b.displayName);
  expect(onDesk).toBe('م6');
  expect(onOwner).toBe('م6');

  await restore(deskContext, desk);
  await expect(banner(desk)).toHaveAttribute('data-state', 'synced', { timeout: SYNC_MS });
  await restore(ownerContext, owner);
  await expect(banner(owner)).toHaveAttribute('data-state', 'synced', { timeout: SYNC_MS });

  const numbers = (await held()).waiting
    .filter((e) => e.source === 'walk_in')
    .map((e) => e.ticketNumber)
    .sort((x, y) => (x ?? 0) - (y ?? 0));
  expect(numbers).toEqual([5, 6, 7]);
  const remapped = (await deviceStore(owner)).results.find(
    (r) => r.result.remaps.ticketNumber !== undefined,
  );
  expect(remapped?.result.remaps.ticketNumber).toEqual({ from: 6, to: 7 });
});

test('(3) a response cut mid-upload: the retry sends the same ids and applies once', async () => {
  await openBoard(desk);
  const next = (await held()).notArrived[0];
  if (!next) throw new Error('nobody booked');
  await cut(deskContext, desk);
  await card(desk)
    .getByRole('button', { name: `حضر: ${next.patient.displayName}` })
    .click();
  await expect(banner(desk)).toContainText('تغيير واحد بانتظار المزامنة');

  const sent: string[] = [];
  let cutOnce = true;
  await desk.route('**/api/offline/commands', async (route) => {
    sent.push(route.request().postData() ?? '');
    if (cutOnce) {
      cutOnce = false;
      // The server applies the upload; its answer never reaches the device.
      await route.fetch();
      await route.abort('connectionreset');
      return;
    }
    await route.continue();
  });
  await restore(deskContext, desk);
  await expect(banner(desk)).toHaveAttribute('data-state', 'synced', { timeout: SYNC_MS });
  await desk.unroute('**/api/offline/commands');

  expect(sent).toHaveLength(2);
  const ids = sent.map(
    (body) => (JSON.parse(body) as { commands: { commandId: string }[] }).commands[0]?.commandId,
  );
  expect(ids[1]).toBe(ids[0]);
  const store = await deviceStore(desk);
  expect(store.results.find((r) => r.commandId === ids[0])?.result.outcome).toBe('replayed');
  const now = await held();
  expect(now.waiting.filter((e) => e.appointmentId === next.appointmentId)).toHaveLength(1);
});

test('(4) the session expires during the outage: kept, then sent once after sign-in', async () => {
  await openBoard(desk);
  const next = (await held()).notArrived[0];
  if (!next) throw new Error('nobody booked');
  const { sessionId } = await sessionOf(desk);
  await cut(deskContext, desk);
  await card(desk)
    .getByRole('button', { name: `حضر: ${next.patient.displayName}` })
    .click();
  await expect(banner(desk)).toContainText('تغيير واحد بانتظار المزامنة');
  await expireSession(sessionId);

  await restore(deskContext, desk);
  await expect(desk).toHaveURL(/\/sign-in/, { timeout: SYNC_MS });
  expect((await deviceStore(desk)).outbox).toBe(1);

  await signInThroughScreen(desk, urls().clinic, world.receptionist.phone, PASSWORD);
  await passChallenge(desk, deskKey);
  await expect(desk).not.toHaveURL(/\/(sign-in|mfa)/);
  await desk.goto(`${urls().clinic}/queue`);
  await expect(card(desk)).toBeVisible();
  await expect(banner(desk)).toHaveAttribute('data-state', 'synced', { timeout: SYNC_MS });
  expect((await deviceStore(desk)).outbox).toBe(0);
  const now = await held();
  expect(now.waiting.filter((e) => e.appointmentId === next.appointmentId)).toHaveLength(1);
});

test('(5) each device holds only its own clinic, branch and member', async () => {
  await openBoard(desk);
  const mine = await sessionOf(desk);
  const names = (await deviceStore(desk)).names;
  expect(names).toEqual([`shifa-offline:${mine.tenantId ?? ''}:${world.branchId}:${mine.userId}`]);
  const ownerId = (await sessionOf(owner)).userId;
  const owners = (await deviceStore(owner)).names;
  expect(owners.length).toBeGreaterThan(0);
  expect(owners.every((n) => n.endsWith(`:${ownerId}`))).toBe(true);
});

test('(6) «تسجيل هذا الجهاز»: first run, a label taken, another member’s device', async () => {
  const mine = await sessionOf(desk);
  const key = `shifa:device:${mine.tenantId ?? ''}:${mine.userId}`;
  const ownerId = (await sessionOf(owner)).userId;
  const ownersDevice = await owner.evaluate(
    (k) => localStorage.getItem(k),
    `shifa:device:${mine.tenantId ?? ''}:${ownerId}`,
  );
  // Another member's device kept on this browser: refused, dropped, asked again.
  await desk.evaluate(
    ([k, v]) => {
      localStorage.setItem(k, v);
    },
    [key, ownersDevice ?? ''] as const,
  );
  await desk.goto(`${urls().clinic}/queue`);
  const dialog = desk.getByRole('dialog', { name: 'تسجيل هذا الجهاز' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('سُجّل هذا الجهاز لعضو آخر');
  await look(desk, 'a05-device-mismatch');

  // A label another device of the clinic holds.
  await dialog.getByLabel('اسم الجهاز').fill('مكتب المالك');
  await dialog.getByRole('button', { name: 'تسجيل الجهاز' }).click();
  await expect(dialog).toContainText('يحمل جهاز آخر في العيادة هذا الاسم');
  await look(desk, 'a05-device-label-taken');

  // First run: nothing kept; registered under a new label and kept.
  await desk.evaluate((k) => {
    localStorage.removeItem(k);
  }, key);
  await desk.goto(`${urls().clinic}/queue`);
  await expect(dialog).toBeVisible();
  await look(desk, 'a05-device-first');
  await dialog.getByLabel('اسم الجهاز').fill('استقبال-2');
  await dialog.getByRole('button', { name: 'تسجيل الجهاز' }).click();
  await expect(dialog).toHaveCount(0);
  const kept = await desk.evaluate((k) => localStorage.getItem(k), key);
  expect(JSON.parse(kept ?? '{}')).toMatchObject({ label: 'استقبال-2' });
});
