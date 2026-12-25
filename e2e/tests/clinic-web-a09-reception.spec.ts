// Slice A-09-06: reception's messages against the built API, a real database and the stand-ins of the
// WhatsApp gateway (spec A-09 criteria 7–9, 12, 15–18, 21, 28, 36–37, 41–43, 47, 53–54 as seen on
// screen). In order, on one clinic: (1) reception's screens with nothing waiting; (2) a patient turns
// the messages on, is reminded and answers «تأكيد», which the appointment shows by itself; (3) the
// same patient answers «إلغاء», the bell tells reception, who accepts; (4) a delay is told: nobody
// booked today ever wrote, so each becomes a message to send
// by hand, or a call where no time is left; (5) opening WhatsApp marks
// nothing done, the row asks after a reload too, «تم» waits for the network, and neither the phone
// nor the text is in any address of ours; (6) WhatsApp warns the number, reception reads that it
// stopped, the owner resumes a day later; (7) the pages of a phone's proof and of follow-ups.
// The reminder's day and the warning's 24 hours are moved, not waited for (support/clock.ts).
import {
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';
import type { AppointmentCard, PatientChart, TotpEnrolStart } from '@shifa/contracts';
import { createRandom, generatePersonName } from '@shifa/testing';
import { damascusDate } from '../scripts/seed-a04.ts';
import { type A05World, seedA05World } from '../scripts/seed-a05.ts';
import { atNoon, isExpectedIn, pauseIsOver, reminderFallsDue } from '../support/clock.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { clinicOf, isWarned, messagesTo, scans, writes } from '../support/phone.ts';
import { REMINDED_PATIENT_PHONE, seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرسائل-الاستقبال';
/** The number in the clinic's hands: synthetic. */
const CLINIC_NUMBER = '+963930008518';
/** The engine looks every five seconds, and leaves up to a minute between two messages. */
const SENT_MS = 90_000;

test.describe.configure({ mode: 'serial' });
test.setTimeout(300_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1280, height: 900 },
};
const contexts: BrowserContext[] = [];
/** Every address the reception's page asked for, without WhatsApp's own. */
const asked: string[] = [];
let owner: Page;
let desk: Page;
let world: A05World;
let patient: PatientChart;
let booking: AppointmentCard;

const clinic = () => {
  const found = seeded().clinics[33];
  if (!found) throw new Error('the clinic of reception’s messages is missing');
  return found;
};
const line = () => clinicOf(clinic().tenantId);
const pressOn = (root: Page | Locator, name: string | RegExp) =>
  root.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name }).click();
const rows = () => desk.locator('[data-slot="message-task-row"]');
const drawer = () => desk.getByRole('dialog').first();

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

async function lookAtAll(page: Page, name: string) {
  for (const [size, width, height] of [
    ['phone', 390, 844],
    ['tablet', 768, 1024],
    ['desktop', 1280, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await look(page, `a09-${name}-${size}`);
  }
}

const statusOf = async () =>
  (await expectCall<AppointmentCard>(owner, 200, 'GET', `/appointments/${booking.id}`)).status;

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    // WhatsApp itself is never reached.
    await context.route('https://wa.me/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>WhatsApp</title>' }),
    );
    return context.newPage();
  };
  [owner, desk] = [await open(), await open()];
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic().owner.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(
    owner,
    async (member) => {
      const page = await open();
      await page.goto(`${urls().clinic}/sign-in`);
      await consumeSetupLink(page, new URL(member.link).hash.slice(1), PASSWORD);
      await page.close();
    },
    2027_02_03,
  );
  await desk.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(desk, new URL(world.receptionist.link).hash.slice(1), PASSWORD);
  await enrol(desk);
  await registerDevice(desk, 'استقبال-1');
  desk.on('request', (request) => {
    if (!request.url().startsWith('https://wa.me/')) asked.push(decodeURIComponent(request.url()));
  });

  const who = generatePersonName(createRandom(2027_02_04), {
    sex: 'female',
    adult: true,
    region: 'aleppo',
  });
  patient = await expectCall<PatientChart>(owner, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    givenName: who.given,
    fatherName: who.father,
    familyName: who.family,
    contactPhone: REMINDED_PATIENT_PHONE,
    sex: 'female',
    age: { value: 41, unit: 'years' },
    acknowledgedCandidateIds: [],
  });
  booking = await expectCall<AppointmentCard>(owner, 201, 'POST', '/appointments', {
    id: crypto.randomUUID(),
    patientId: patient.id,
    branchId: world.branchId,
    doctorId: world.doctor.id,
    typeId: world.type.id,
    start: null,
    queue: { date: damascusDate(3), shiftId: '00:00' },
    roomId: null,
    note: null,
    source: 'phone',
    overbook: false,
  });
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the number is linked; reception has nothing to send', async () => {
  await owner.goto(`${urls().clinic}/settings/whatsapp`);
  await pressOn(owner, 'ابدأ الربط');
  await owner.getByRole('checkbox', { name: 'قرأت هذا وأتحمّل مسؤولية الرقم' }).check();
  await pressOn(owner, 'أوافق، أظهر الرمز');
  await expect(owner.getByText('ننتظر المسح')).toBeVisible();
  await scans(line(), CLINIC_NUMBER);
  await expect(owner.getByRole('heading', { name: 'رُبط الرقم' })).toBeVisible({ timeout: 20_000 });

  await desk.goto(urls().clinic);
  await desk
    .getByRole('link', { name: /^الرسائل/ })
    .first()
    .click();
  await expect(desk.getByText('لا رسائل بانتظارك')).toBeVisible();
  await lookAtAll(desk, 'tasks-empty');
  // The chart of who never wrote offers the code to scan.
  await desk.goto(`${urls().clinic}/patients/${patient.id}`);
  const card = desk.getByTestId('messages-card');
  await expect(card).toContainText('لم يراسل العيادة');
  await lookAtAll(desk, 'chart-never');
  await pressOn(card, 'أظهر الرمز للمريض');
  await expect(desk.getByRole('dialog')).toContainText('اشتراك');
  await desk.keyboard.press('Escape');
});

test('(2) opt-in, the reminder, «تأكيد»', async () => {
  await writes(line(), REMINDED_PATIENT_PHONE, 'اشتراك');
  const card = desk.getByTestId('messages-card');
  await expect(async () => {
    await desk.reload();
    await expect(card).toContainText('واتساب: مفعّل', { timeout: 3000 });
  }).toPass({ timeout: 30_000 });
  const before = await messagesTo(line(), REMINDED_PATIENT_PHONE);
  await atNoon(world.branchId, async () => {
    await reminderFallsDue(booking.id);
    await expect
      .poll(() => messagesTo(line(), REMINDED_PATIENT_PHONE), { timeout: SENT_MS })
      .toBeGreaterThan(before);
  });
  await desk.reload();
  await expect(card).toContainText('تذكير بموعد');
  await pressOn(card, /^عرض النص: تذكير بموعد/);
  await expect(card.locator('[data-slot="message-bubble"]')).toContainText(world.doctor.name);
  await lookAtAll(desk, 'chart-reminded');

  await writes(line(), REMINDED_PATIENT_PHONE, 'تأكيد');
  await expect.poll(statusOf, { timeout: 20_000 }).toBe('confirmed');
  // It went by itself: nobody is asked for anything.
  await desk.goto(`${urls().clinic}/queue`);
  await expect(desk.getByRole('heading', { name: 'الدور اليوم', level: 1 })).toBeVisible();
  await expect(desk.getByTestId('replies-card')).toHaveCount(0);
});

test('(3) «إلغاء» reaches the bell, and reception accepts it', async () => {
  await writes(line(), REMINDED_PATIENT_PHONE, 'إلغاء');
  const bell = desk.locator('[data-slot="notice-bell"]').getByRole('button').first();
  const notices = desk.getByTestId('notices');
  // Heard live: the page stays open and nobody reads it again.
  await expect(bell).toHaveAccessibleName(/1/, { timeout: 20_000 });
  await bell.click();
  await expect(notices).toContainText(`طلب إلغاء موعد: ${patient.displayName}`);
  await lookAtAll(desk, 'bell');
  await notices
    .getByRole('link', { name: /افتح الموعد/ })
    .first()
    .click();
  const box = desk.getByTestId('reply-box');
  await expect(box).toBeVisible();
  expect(await statusOf()).toBe('confirmed');
  await lookAtAll(desk, 'reply-cancel');
  await pressOn(box, 'اقبل الطلب وألغِ الموعد');
  await expect(drawer()).toContainText('أُلغي الموعد.');
  expect(await statusOf()).toBe('cancelled');
  await lookAtAll(desk, 'reply-accepted');
});

test('(4) a delay is told: who never wrote is sent to by hand', async () => {
  // The nearest is too near for a message; the others have an hour and more.
  for (const [i, minutes] of [12, 60, 75, 90].entries()) {
    await isExpectedIn(world.bookings[i]?.id ?? '', minutes);
  }
  await desk.goto(`${urls().clinic}/queue`);
  const card = desk.getByRole('region', { name: `دور ${world.doctor.name}` });
  await pressOn(card, `إجراءات دور ${world.doctor.name}`);
  await desk.getByRole('menuitem', { name: 'تأخير الطبيب' }).click();
  const dialog = desk.getByRole('dialog');
  await expect(dialog.getByTestId('delay-audience')).toContainText('من يُبلَّغ: 4');
  await lookAtAll(desk, 'delay-audience');
  await pressOn(dialog, 'سجّل وأبلغ 4');
  await expect(dialog).toContainText('سُجّل التأخير');
  await lookAtAll(desk, 'delay-result');
  await pressOn(dialog, 'افتح القائمة');
  await expect(rows()).toHaveCount(4);
  await expect(rows().first()).toContainText('اتصال فقط');
  await expect(rows().nth(1)).toContainText('لم يراسل العيادة');
  await lookAtAll(desk, 'tasks');
});

test('(5) opening WhatsApp marks nothing done; «تم» waits for the network', async () => {
  // The nearest is to be called; the next is written to.
  const first = rows().nth(1);
  const [popup] = await Promise.all([desk.waitForEvent('popup'), pressOn(first, /^افتح واتساب/)]);
  expect(popup.url().startsWith('https://wa.me/963'), 'WhatsApp opens on the phone').toBe(true);
  await popup.close();
  await expect(first).toContainText('هل أُرسلت؟');
  await expect(rows()).toHaveCount(4);
  await desk.reload();
  await expect(first).toContainText('هل أُرسلت؟');
  await lookAtAll(desk, 'tasks-asking');

  const context = desk.context();
  await context.setOffline(true);
  await expect(first.getByRole('button', { name: /^نعم، تم/ })).toBeDisabled();
  await lookAtAll(desk, 'tasks-offline');
  await context.setOffline(false);
  await expect(first.getByRole('button', { name: /^نعم، تم/ })).toBeEnabled({ timeout: 20_000 });
  await pressOn(first, /^نعم، تم/);
  await expect(rows()).toHaveCount(3);
  await expect(desk.getByTestId('tasks-dealt')).toBeVisible();
  await lookAtAll(desk, 'tasks-done');

  await pressOn(desk, 'أرسلها بالتتالي');
  await expect(desk.getByRole('dialog').locator('[data-slot="message-bubble"]')).toBeVisible();
  await lookAtAll(desk, 'tasks-run');
  await desk.keyboard.press('Escape');

  const phones = world.charts.map((c) => c.contactPhone.slice(1));
  const leaked = asked.some((url) => phones.some((p) => url.includes(p)) || url.includes('يتأخر'));
  expect(leaked, 'no phone and no text in an address of ours').toBe(false);
});

test('(6) WhatsApp warns the number: it stops, and the owner resumes', async () => {
  await isWarned(line());
  // Only owners are signalled of the number itself; the list says it the next time it is read.
  await desk.reload();
  await expect(desk.getByText('واتساب العيادة متوقف.').first()).toBeVisible();
  await lookAtAll(desk, 'tasks-stopped');
  await owner.goto(`${urls().clinic}/settings/whatsapp`);
  await expect(owner.getByTestId('whatsapp-state')).toHaveAttribute('data-state', 'paused');
  await pauseIsOver(clinic().tenantId);
  await owner.reload();
  await pressOn(owner, 'استأنف الإرسال');
  const ask = owner.getByRole('dialog');
  for (const box of await ask.getByRole('checkbox').all()) await box.check();
  await pressOn(ask, 'استأنف الإرسال');
  await expect(owner.getByText('عاد الإرسال.')).toBeVisible();
  await desk.reload();
  await expect(rows().first()).toBeVisible();
  await expect(desk.getByText('واتساب العيادة متوقف.')).toHaveCount(0);
});

test('(7) proving a phone at the desk, and the follow-ups', async () => {
  await desk.goto(`${urls().clinic}/patients/verify-phone`);
  await expect(desk.getByRole('heading', { name: 'توثيق رقم المريض' })).toBeVisible();
  await lookAtAll(desk, 'verify-phone');
  // No one's code: the server says so, and the page keeps it out of the address.
  await desk.getByRole('textbox').first().fill('ZZZZZZ');
  await pressOn(desk, 'تحقق');
  await expect(desk.getByText('لا رمز بهذه الأحرف. تأكد منها مع المريض.')).toBeVisible();
  expect(desk.url().includes('ZZZZZZ'), 'the code is not in the address').toBe(false);
  await lookAtAll(desk, 'verify-phone-wrong');

  await desk.goto(`${urls().clinic}/messages`);
  await desk.getByRole('link', { name: /متابعات/ }).click();
  await expect(desk).toHaveURL(/follow-ups/);
  await lookAtAll(desk, 'follow-ups');
});
