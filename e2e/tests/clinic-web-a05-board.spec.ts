// Slice A-05-11: «الدور اليوم» on clinic web against the built API, a real database and Centrifugo
// (spec A-05 criteria 1–12, 31–37 as seen on screen). The ninth seeded clinic's owner builds the
// A-05 world (scripts/seed-a05.ts: a queue doctor working the whole day, today's first four
// numbers), and the branch's receptionist watches the same board in a second browser. (1) arrival
// to done: «حضر» with the ticket, «التالي» with its toast, «إنهاء الحالي»; each press reaches the
// other browser within 2 s. (2) a walk-in and an emergency: the patient goes first with the
// reason. (3) two presses of «التالي» at once: one calls, the other is told. A-05-14 adds (4) a
// walk-in with a new chart from «مراجع بدون موعد», (5) arrival from A-04's list with the ticket
// and the history in the detail, (6) «لم يحضر» asked once and undone. The journeys share
// this file and run in order (the links are one-time). Every screen looked at is axe clean in light
// and dark (`look()`).
import {
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';
import type { QueueCard, QueueToday, TotpEnrolStart } from '@shifa/contracts';
import { type A05World, bookToday, command, newPerson, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الدور';
/** A press seen on the other browser: the realtime signal and the refetch (criterion 33). */
const LIVE_MS = 2_000;

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
let ownerContext: BrowserContext | undefined;
let deskContext: BrowserContext | undefined;
let owner: Page;
let desk: Page;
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
  const clinic = seeded().clinics[8]?.owner;
  if (!clinic) throw new Error('the ninth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, async (member) => {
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
  await registerDevice(desk, 'استقبال-1');
});

test.afterAll(async () => {
  await deskContext?.close();
  await ownerContext?.close();
});

/** The doctor's card on a page. */
const card = (page: Page): Locator =>
  page.getByRole('region', { name: `دور ${world.doctor.name}` });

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

async function openBoard(page: Page) {
  await page.goto(`${urls().clinic}/queue`);
  await expect(page.getByRole('heading', { name: 'الدور اليوم', level: 1 })).toBeVisible();
  await expect(card(page)).toBeVisible();
}

test('(1) arrival to done; each press reaches the second browser within 2 s', async () => {
  await openBoard(owner);
  await openBoard(desk);
  await look(owner, 'a05-board-day');
  const first = (await held()).notArrived[0];
  if (!first) throw new Error('nobody booked');
  const name = first.patient.displayName;

  await card(owner)
    .getByRole('button', { name: `حضر: ${name}` })
    .click();
  const ticket = owner.getByRole('dialog');
  await expect(ticket.getByText(`حضر ${name} · الرقم ${String(first.ticketNumber)}`)).toBeVisible();
  await expect(card(desk).getByRole('button', { name: `حضر: ${name}` })).toHaveCount(0, {
    timeout: LIVE_MS,
  });
  // Gone from «لم يحضروا بعد» because it now waits there, not because the card failed.
  await expect(
    card(desk).getByRole('button', { name: `التالي: ${String(first.ticketNumber)}` }),
  ).toBeVisible();
  await look(owner, 'a05-board-ticket');
  await ticket.getByRole('button', { name: 'دون طباعة' }).click();

  await card(owner)
    .getByRole('button', { name: `التالي: ${String(first.ticketNumber)}` })
    .click();
  // The Toast itself: for a moment its screen-reader copy, outside this region, holds the same words.
  const toasts = owner.getByRole('region', { name: 'الإشعارات', exact: true });
  await expect(toasts.getByText(/^نُودي الرقم \d+ إلى /)).toBeVisible();
  await expect(owner.getByTestId('queue-summary')).toContainText('في الغرف 1');
  await expect(card(desk).getByRole('button', { name: /^إعادة نداء \d+$/ })).toBeVisible({
    timeout: LIVE_MS,
  });
  await look(owner, 'a05-board-called');

  await card(owner).getByRole('button', { name: 'إنهاء الحالي' }).click();
  await expect(owner.getByText(`انتهت زيارة الرقم ${String(first.ticketNumber)}`)).toBeVisible();
  await expect(card(desk).getByRole('button', { name: /^إعادة نداء \d+$/ })).toHaveCount(0, {
    timeout: LIVE_MS,
  });
});

test('(2) a walk-in, then an emergency goes first with its reason', async () => {
  for (const booking of world.bookings.slice(1)) {
    await expectCall(owner, 200, 'POST', `/appointments/${booking.id}/arrive`, command());
  }
  const walkInChart = world.charts[4];
  if (!walkInChart) throw new Error('no chart');
  await expectCall(owner, 201, 'POST', '/queue/walk-ins', {
    ...command(),
    branchId: world.branchId,
    doctorMemberId: world.doctor.id,
    typeId: world.type.id,
    patientId: walkInChart.id,
  });
  const now = await held();
  const last = now.waiting.at(-1);
  const head = now.waiting[0];
  if (!last || !head || last.ticketNumber === null) throw new Error('nobody waiting');
  // A precondition, not criterion 33's proof (a press reaching the other browser: (1) and the
  // emergency below). Its failures (at 2 s, then at 10 s) were the server's read, not the relay:
  // `GET /queue/today` read the entries, the walk-in committed, then it read the card's version,
  // so the board held the walk-in's version without the walk-in and ignored its signal. The read
  // is now one snapshot (`TenantDb.read`).
  await expect(card(owner).getByText(last.patient.displayName)).toBeVisible({ timeout: 10_000 });
  await look(owner, 'a05-board-waiting');

  await card(owner)
    .getByRole('button', { name: `إجراءات ${last.patient.displayName}` })
    .click();
  await owner.getByRole('menuitem', { name: 'طارئ: إلى أول الدور' }).click();
  const ask = owner.getByRole('dialog');
  await ask.getByRole('radio', { name: 'نزيف' }).check();
  await look(owner, 'a05-board-emergency');
  await ask.getByRole('button', { name: 'إلى أول الدور' }).click();
  await expect(
    card(owner).getByRole('button', { name: `التالي: ${String(last.ticketNumber)}` }),
  ).toBeVisible();
  await expect(
    card(desk).getByRole('button', { name: `التالي: ${String(last.ticketNumber)}` }),
  ).toBeVisible({ timeout: LIVE_MS });
});

test('(3) two presses of «التالي» at once: one calls, the other is told', async () => {
  const next = (page: Page) => card(page).getByRole('button', { name: /^التالي: \d+$/ });
  await expect(next(owner)).toBeVisible();
  await expect(next(desk)).toBeVisible();
  const number = /\d+/.exec((await next(owner).textContent()) ?? '')?.[0] ?? '';
  expect(number).not.toBe('');
  // Both presses are held at the browser until both were sent, so they meet at the server (else
  // the second click can come after the first call's signal and rightly call the next number).
  const { promise: bothSent, resolve: release } = Promise.withResolvers<undefined>();
  let sent = 0;
  for (const page of [owner, desk]) {
    await page.route('**/api/queue/*/next', async (route) => {
      sent += 1;
      if (sent === 2) release(undefined);
      await bothSent;
      await route.continue();
    });
  }
  await Promise.all([next(owner).click(), next(desk).click()]);
  await bothSent;
  // This number only: journey (1)'s call Toast may still be on screen (8 s).
  const called = new RegExp(`^نُودي الرقم ${number} إلى `);
  const told = new RegExp(`نُودي الرقم ${number} من جهاز آخر|تغيّر الدور قبل لحظة`);
  // A page counts once: the toast's title is also read out by its live region.
  const seen = async (page: Page) => {
    const hasCall = (await page.getByText(called).count()) > 0;
    const hasTold = (await page.getByText(told).count()) > 0;
    return hasCall === hasTold ? 'unclear' : hasCall ? 'called' : 'told';
  };
  await expect
    .poll(async () => [await seen(owner), await seen(desk)].sort().join(', '))
    .toBe('called, told');
  const loser = (await desk.getByText(told).count()) > 0 ? desk : owner;
  await look(loser, 'a05-board-raced');
});

// A-05-14 (`A05WalkIn`, `A05Arrival`): the walk-in drawer, and arrival in A-04's list and detail.

test('(4) a walk-in with a new chart from the drawer, on the card for the other browser', async () => {
  await openBoard(owner);
  await openBoard(desk);
  await owner.getByRole('button', { name: 'مراجع بدون موعد', exact: true }).click();
  const drawer = owner.getByTestId('queue-walk-in');
  await expect(drawer.getByText('اختر المريض أولًا')).toBeVisible();
  await expect(drawer.getByRole('radio', { name: new RegExp(world.doctor.name) })).toBeChecked();
  await drawer.getByRole('button', { name: 'تسجيل سريع' }).click();
  const who = newPerson();
  await drawer.getByLabel('الاسم الأول').fill(who.given);
  await drawer.getByLabel('الكنية').fill(who.family);
  await drawer.getByLabel('هاتف التواصل').fill(who.phone);
  await drawer.getByLabel('العمر بالسنوات').fill('38');
  await drawer.getByRole('radio', { name: 'ذكر' }).check();
  await look(owner, 'a05-walk-in-quick');
  await drawer.getByRole('button', { name: 'إضافة دون طباعة' }).click();
  await expect(drawer.getByText('رقم الدور')).toBeVisible();
  await expect(drawer.getByText(new RegExp(`^أُضيف ${who.given} .*إلى دور`))).toBeVisible();
  await look(owner, 'a05-walk-in-saved');
  await drawer.getByRole('button', { name: 'تم' }).click();
  await expect(drawer).toHaveCount(0);
  await expect(card(desk).getByText(new RegExp(who.given)).first()).toBeVisible({
    timeout: LIVE_MS,
  });
});

/** «المواعيد» as a list, today. */
async function openList(page: Page) {
  await page.goto(`${urls().clinic}/appointments`);
  await expect(page.getByRole('heading', { name: 'المواعيد', level: 1 })).toBeVisible();
}

const rowOf = (page: Page, id: string) => page.locator(`[data-slot="record-row"][data-id="${id}"]`);

test('(5) arrival from the list with the ticket, and the history in the detail', async () => {
  const booked = await bookToday(owner, world);
  const name = booked.patient.displayName;
  await openList(owner);
  const row = rowOf(owner, booked.id);
  // The row draws its cells for the table and for the narrow layout: the one shown counts.
  await expect(row.getByText('لم يحضر بعد').filter({ visible: true }).first()).toBeVisible();
  await look(owner, 'a05-arrival-list');
  await row.getByRole('button', { name: 'حضر', exact: true }).click();
  const ticket = owner.getByRole('dialog');
  await expect(ticket.getByText(new RegExp(`^حضر ${name} · الرقم \\d+$`))).toBeVisible();
  await ticket.getByRole('button', { name: 'دون طباعة' }).click();
  await expect(
    row
      .getByText(/^في الانتظار · \d+$/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await row.getByRole('button', { name: `تفاصيل موعد ${name}` }).click();
  const detail = owner.getByTestId('appointment-detail');
  await expect(
    detail
      .getByText(/^في الانتظار · الرقم \d+$/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await expect(
    detail
      .getByText(/^حضر · .+ · الرقم \d+$/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await expect(detail.getByRole('button', { name: 'إعادة طباعة التذكرة' })).toBeVisible();
  await look(owner, 'a05-arrival-detail');
});

test('(6) «لم يحضر» asked once in the detail, then undone with «حضر الآن»', async () => {
  const booked = await bookToday(owner, world);
  const name = booked.patient.displayName;
  await openList(owner);
  await rowOf(owner, booked.id)
    .getByRole('button', { name: `تفاصيل موعد ${name}` })
    .click();
  const detail = owner.getByTestId('appointment-detail');
  await detail.getByRole('button', { name: 'لم يحضر', exact: true }).click();
  await expect(detail.getByText(`تسجيل ${name} «لم يحضر»؟`).first()).toBeVisible();
  await look(owner, 'a05-arrival-no-show-ask');
  await detail.getByRole('button', { name: 'تأكيد: لم يحضر' }).click();
  await expect(
    detail.getByText('لم يحضر مرة واحدة').filter({ visible: true }).first(),
  ).toBeVisible();
  await detail.getByRole('button', { name: 'حضر الآن (تراجع عن «لم يحضر»)' }).click();
  await expect(
    owner.getByRole('dialog').getByText(new RegExp(`^حضر ${name} · الرقم`)),
  ).toBeVisible();
});
