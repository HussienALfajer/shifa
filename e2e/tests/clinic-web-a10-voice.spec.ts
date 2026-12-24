// Slice A-10-04: the waiting-room screen speaks, against the built API, a real database and
// Centrifugo (spec A-10 criteria 13, 17, 21–23, 31–33, 40, 41 as seen on screen). A super admin
// publishes a pack of tones; the twenty-seventh seeded clinic's owner switches the voice on. What
// the browser plays is counted at its own `AudioBufferSourceNode.start` (nobody hears in CI). (1) a
// paired TV has no sound until it is pressed once, the board says so; pressed, «التالي» is played
// and the board says «سُمع»; the sound is tested from the board. (2) muted for a while: the number
// shows, nothing is played, no alert; the sound comes back at once. (3) the TV is gone: nobody
// confirms the call, and the board says so with what to do. (4) without internet the reception's
// second window speaks the call made on this device, once, and the server learns of it later. The
// journeys share this file and run in order (the links are one-time).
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
import { publishTones, speakInBranch } from '../scripts/seed-voice.ts';
import { look, lookAtScreen } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-النداء';
/** A call is confirmed within 15 seconds, or it was not heard (criterion 22). */
const CONFIRM_MS = 25_000;
const SYNC_MS = 20_000;

test.describe.configure({ mode: 'serial' });
test.setTimeout(150_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
const contexts: BrowserContext[] = [];
let ownerContext: BrowserContext;
let owner: Page;
let tv: Page;
let world: A05World;

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

/** Counts the sounds the pages of `context` start. */
const countSounds = (context: BrowserContext) =>
  context.addInitScript(() => {
    const heard = window as unknown as { played: number; starts: number[] };
    heard.played = 0;
    heard.starts = [];
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called on its own node below
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...args) {
      heard.played += 1;
      heard.starts.push(Date.now());
      start.apply(this, args);
    };
  });
/**
 * A headless browser lets every page sound, whatever its autoplay policy says. This gives the pages
 * of `context` what a TV's browser has: no sound until somebody presses the page.
 */
const waitForPress = (context: BrowserContext) =>
  context.addInitScript(() => {
    let pressed = false;
    addEventListener('pointerdown', () => (pressed = true), { capture: true });
    globalThis.AudioContext = class extends AudioContext {
      override get state() {
        return pressed ? super.state : 'suspended';
      }
      override async resume() {
        if (!pressed) return new Promise<void>(() => undefined);
        // Already running underneath: say so, as a resume does.
        this.dispatchEvent(new Event('statechange'));
        return super.resume();
      }
    };
  });
/** Milliseconds from the press at `callsAt` to the first sound after it. */
const soundAfter = (page: Page, callsAt: number) =>
  page.evaluate(
    (from) =>
      ((window as unknown as { starts: number[] }).starts.find((at) => at >= from) ?? Infinity) -
      from,
    callsAt,
  );
const played = (page: Page) =>
  page.evaluate(() => (window as unknown as { played: number }).played);

/** The version of the voice pack the browser holds whole. */
const soundsKept = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string | null>((resolve) => {
        const open = indexedDB.open('shifa-voice');
        open.onsuccess = () => {
          const db = open.result;
          const kept = db.transaction('packs').objectStore('packs').get('current');
          kept.onsuccess = () => {
            const pack = kept.result as { list: { packVersion: string } } | undefined;
            db.close();
            resolve(pack?.list.packVersion ?? null);
          };
        };
      }),
  );

test.beforeAll(async ({ browser }) => {
  // The pack's check and its marks take longer than a hook has by default.
  test.setTimeout(180_000);
  const open = async (viewport: { width: number; height: number }) => {
    const context = await browser.newContext({ ...DESKTOP, viewport });
    contexts.push(context);
    return context;
  };
  const admin = await (await open({ width: 1280, height: 900 })).newPage();
  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().voiceAdmin.token, PASSWORD);
  await enrol(admin);
  await publishTones(admin, '2026.1');

  ownerContext = await open({ width: 1440, height: 1000 });
  await countSounds(ownerContext);
  await waitForPress(ownerContext);
  owner = await ownerContext.newPage();
  const clinic = seeded().clinics[26]?.owner;
  if (!clinic) throw new Error('the twenty-seventh seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'استقبال-1');
  world = await seedA05World(
    owner,
    async (member) => {
      const page = await (await open({ width: 1280, height: 900 })).newPage();
      await page.goto(`${urls().clinic}/sign-in`);
      await consumeSetupLink(page, new URL(member.link).hash.slice(1), PASSWORD);
    },
    2026_12_41,
  );
  await speakInBranch(owner, world);
  for (const booking of world.bookings) {
    await expectCall(owner, 200, 'POST', `/appointments/${booking.id}/arrive`, command());
  }
  const tvContext = await open({ width: 1920, height: 1080 });
  await countSounds(tvContext);
  await waitForPress(tvContext);
  tv = await tvContext.newPage();
});

test.afterAll(async () => {
  for (const context of contexts.splice(0)) await context.close();
});

const card = (page: Page): Locator =>
  page.getByRole('region', { name: `دور ${world.doctor.name}` });
const strip = () => owner.getByTestId('queue-screens');
const cell = (name: string) => strip().getByRole('listitem', { name });
const alertBar = () => owner.getByTestId('queue-unheard');

async function held(): Promise<QueueCard> {
  const path = `/queue/today?branchId=${world.branchId}`;
  const day = await expectCall<QueueToday>(owner, 200, 'GET', path);
  const found = day.cards.find((c) => c.doctor.memberId === world.doctor.id);
  if (!found) throw new Error('no card for the doctor today');
  return found;
}

async function openBoard() {
  await owner.goto(`${urls().clinic}/queue`);
  await expect(card(owner)).toBeVisible();
}

/** Presses «التالي» and answers the number it called. */
let pressedAt = 0;
async function callNext(): Promise<string> {
  const next = card(owner).getByRole('button', { name: /^التالي: \d+$/ });
  const number = /\d+/.exec((await next.textContent()) ?? '')?.[0] ?? '';
  expect(number).not.toBe('');
  pressedAt = Date.now();
  await next.click();
  // Called less than a minute after the last one: asked once.
  const sure = owner.getByRole('alertdialog').getByRole('button').first();
  // The unheard call's notice has the same button as the card.
  const recall = card(owner)
    .getByRole('button', { name: `إعادة نداء ${number}` })
    .first();
  await expect(recall.or(sure).first()).toBeVisible();
  if (await sure.isVisible()) {
    pressedAt = Date.now();
    await sure.click();
  }
  await expect(recall).toBeVisible();
  return number;
}

test('(1) no sound until the TV is pressed once; then a call is played and heard', async () => {
  await tv.goto(`${urls().clinic}/tv`);
  const digits = tv.locator('[data-slot="pairing-digits"]');
  await expect(digits).toBeVisible();
  const code = ((await digits.textContent()) ?? '').replace(/\D/g, '');
  await owner.goto(`${urls().clinic}/settings/screens/add`);
  const dialog = owner.getByRole('dialog');
  await dialog.getByLabel('اسم الشاشة').fill('شاشة الصالة');
  await dialog.getByRole('button', { name: 'التالي: الرمز' }).click();
  await dialog.locator('input[autocomplete="one-time-code"]').fill(code);
  await dialog.getByRole('button', { name: 'ربط الشاشة' }).click();
  await expect(dialog.getByText('رُبطت «شاشة الصالة»')).toBeVisible();
  await expect(tv.locator('[data-slot="tv-screen"]')).toBeVisible({ timeout: 15_000 });

  await expect(tv.locator('[data-slot="tv-tap"]')).toBeVisible();
  await lookAtScreen(tv, 'a10-tv-tap');
  await openBoard();
  await expect(cell('شاشة الصالة')).toContainText('اضغط على الشاشة', { timeout: 15_000 });
  await tv.locator('[data-slot="tv-tap"]').click();
  await expect(tv.locator('[data-slot="tv-tap"]')).toHaveCount(0);
  await expect(cell('شاشة الصالة')).toContainText('الصوت يعمل', { timeout: 60_000 });
  // The press is answered by a test of the sound («اختبار»), which is no call.
  await expect.poll(() => played(tv)).toBeGreaterThan(0);
  await expect(tv.locator('[data-slot="call-flash"]')).toHaveCount(0);

  const before = await played(tv);
  const number = await callNext();
  await expect(tv.locator('[data-slot="call-flash"]')).toContainText(number);
  await lookAtScreen(tv, 'a10-tv-call');
  // The chime, «الرقم», the number and the room: more than one sound.
  await expect.poll(() => played(tv)).toBeGreaterThan(before + 2);
  // Within 2 s of the press on a local network (criterion 13).
  expect(await soundAfter(tv, pressedAt)).toBeLessThan(2000);
  await expect(cell('شاشة الصالة')).toContainText(`آخر نداء ${number}، سُمع`, {
    timeout: CONFIRM_MS,
  });
  await expect(alertBar()).toHaveCount(0);
  await look(owner, 'a10-board-heard');

  const heard = await played(tv);
  await cell('شاشة الصالة').getByRole('button', { name: 'اختبار الصوت على شاشة الصالة' }).click();
  await expect(cell('شاشة الصالة')).toContainText('تختبر الآن');
  await expect.poll(() => played(tv)).toBeGreaterThan(heard);

  await owner.goto(`${urls().clinic}/settings/screens`);
  const screen = owner.getByTestId('screen-card');
  await expect(screen).toContainText('كاملة');
  await expect(screen).toContainText('سُمع');
  await look(owner, 'a10-screens');
});

test('(2) muted: the number shows without a sound or an alert, and the sound comes back', async () => {
  await openBoard();
  await strip().getByRole('button', { name: 'اكتم الصوت' }).click();
  const dialog = owner.getByRole('dialog');
  await look(owner, 'a10-board-mute');
  await dialog.getByRole('button', { name: 'اكتم الصوت' }).click();
  await expect(owner.getByTestId('queue-muted')).toContainText('النداء الصوتي مكتوم حتى');
  await expect(cell('شاشة الصالة')).toContainText('مكتومة', { timeout: 10_000 });

  const before = await played(tv);
  const number = await callNext();
  await expect(tv.locator('[data-slot="call-flash"]')).toContainText(number);
  await expect(cell('شاشة الصالة')).toContainText(`آخر نداء ${number}`);
  await look(owner, 'a10-board-muted');
  expect(await played(tv)).toBe(before);
  await expect(alertBar()).toHaveCount(0);

  await owner.getByTestId('queue-muted').getByRole('button', { name: 'أعد الصوت الآن' }).click();
  await expect(owner.getByTestId('queue-muted')).toHaveCount(0);
  await expect(cell('شاشة الصالة')).toContainText('الصوت يعمل', { timeout: 10_000 });
});

test('(3) the TV is gone: nobody confirms the call, and the board says so', async () => {
  await tv.close();
  await openBoard();
  const number = await callNext();
  await expect(alertBar()).toHaveCount(0);
  await expect(alertBar()).toContainText(`الرقم ${number} إلى العيادة 3: لم يؤكَّد سماع النداء`, {
    timeout: CONFIRM_MS,
  });
  await expect(card(owner).locator('[data-slot="call-confirm"]')).toBeVisible();
  await look(owner, 'a10-board-unheard');
});

test('(4) without internet the second window speaks, and the server learns of it', async () => {
  await openBoard();
  const popup = ownerContext.waitForEvent('page');
  await cell('نافذة الاستقبال').getByRole('button', { name: 'فتح النافذة' }).click();
  const window = await popup;
  await expect(window.locator('[data-slot="tv-screen"]')).toBeVisible();
  // The paired TV speaks for the branch, so the window only shows while there is internet; it holds
  // the sounds all the same.
  await expect(cell('نافذة الاستقبال')).toContainText('للعرض فقط', { timeout: 15_000 });
  await expect.poll(() => soundsKept(window), { timeout: 60_000 }).toBe('2026.1');
  // It asks for its one press now, not when the first call without internet is lost to it.
  await window.locator('[data-slot="tv-tap"]').click();
  await expect(window.locator('[data-slot="tv-tap"]')).toHaveCount(0);
  await expect.poll(() => played(window)).toBeGreaterThan(0);
  await window.waitForTimeout(6000);

  await ownerContext.setOffline(true);
  for (const page of [owner, window]) {
    await page.evaluate(() => {
      dispatchEvent(new Event('offline'));
    });
  }
  await expect(owner.getByTestId('offline-banner')).toHaveAttribute('data-state', 'offline');
  await expect(cell('نافذة الاستقبال')).toContainText('تعمل دون اتصال');

  const before = await played(window);
  const number = await callNext();
  await expect(window.locator('[data-slot="call-flash"]')).toContainText(number);
  await expect.poll(() => played(window)).toBeGreaterThan(before + 2);
  // Within 1 s on the same device (criterion 13).
  expect(await soundAfter(window, pressedAt)).toBeLessThan(1000);
  await look(owner, 'a10-board-offline');

  await window.waitForTimeout(6000);
  const spoken = await played(window);
  await ownerContext.setOffline(false);
  for (const page of [owner, window]) {
    await page.evaluate(() => {
      dispatchEvent(new Event('online'));
    });
  }
  await expect(owner.getByTestId('offline-banner')).toHaveAttribute('data-state', 'synced', {
    timeout: SYNC_MS,
  });
  await expect.poll(async () => (await held()).lastCall?.number).toBe(Number(number));
  await expect
    .poll(async () => (await held()).lastCall?.confirm?.state, { timeout: CONFIRM_MS })
    .toBe('heard');
  // The server's copy of the same call is not said a second time.
  expect(await played(window)).toBe(spoken);
});
