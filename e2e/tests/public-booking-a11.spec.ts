// Slice A-11a-05: booking from a phone to reception's desk, on the real backend with the stand-in of
// WhatsApp (spec A-11a criteria 16–29, 34, 37, 39, 40, 57, 59 as seen on screen). The thirty-fifth seeded
// clinic has a doctor who gives times and one who gives numbers. In order: (1) a stranger books a
// time in under two minutes at a person's pace, without the wait for WhatsApp, and another device
// reads none of it; (2) the same account takes a number for a child; (3) it moves its time and gives
// it up, and reception reads who did; (4) with approval on, a patient the clinic knows asks for a
// time: reception joins the chart like theirs, then accepts; (5) their move is declined with a
// reason, and the old time stays. Every screen looked at is axe clean.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type {
  AppointmentCard,
  MyAppointmentList,
  PatientChart,
  PublicPage,
  TotpEnrolStart,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { type A04Member, damascusDate } from '../scripts/seed-a04.ts';
import { type A05World, seedA05World } from '../scripts/seed-a05.ts';
import {
  addSlotDoctor,
  bare,
  linkPlatform,
  openOnline,
  publish,
  showDoctor,
} from '../scripts/seed-a11.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { PLATFORM, writes } from '../support/phone.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الحجز';
const ADDRESS = 'rihla-booking';
/** The owner's goal for a new patient, WhatsApp's own time left out. */
const BOOKED_WITHIN_MS = 120_000;
/** A person's pace: a letter, and what is read before each press. */
const LETTER_MS = 200;
const READ_MS = 1500;
/** Damascus, all year. */
const ZONE_MS = 3 * 3_600_000;

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1280, height: 900 },
};
const PHONE = { ...devices['Pixel 7'], locale: 'ar-SY', serviceWorkers: 'block' as const };

const random = createRandom(2027_04_04);
const patientOf = (sex: 'male' | 'female', adult = true) => ({
  ...generatePersonName(random, { sex, adult, region: 'aleppo' }),
  phone: generatePhone(random, 'SY'),
});
const STRANGER = patientOf('male');
const CHILD = patientOf('female', false);
const KNOWN = patientOf('female');

const contexts: BrowserContext[] = [];
let owner: Page;
let desk: Page;
let world: A05World;
let slots: A04Member;
let links: { slots: string; numbers: string };
let stranger: Page;
let known: Page;
let chart: PatientChart;

const at = (path: string) => {
  const site = new URL(urls().site);
  return `${site.protocol}//${ADDRESS}.${site.host}${path}`;
};
const press = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).click();
/** As it is dialled in the country. */
const local = (phone: string) => phone.replace('+963', '0');
const mine = (page: Page) =>
  expectCall<MyAppointmentList>(page, 200, 'GET', `/patient/appointments?address=${ADDRESS}`);

const cardOf = (id: string | undefined) =>
  expectCall<AppointmentCard>(desk, 200, 'GET', `/appointments/${id ?? ''}`);

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

async function lookAtDesk(name: string) {
  for (const [size, width, height] of [
    ['phone', 390, 844],
    ['tablet', 768, 1024],
    ['desktop', 1280, 900],
  ] as const) {
    await desk.setViewportSize({ width, height });
    await look(desk, `a11-${name}-${size}`);
  }
}

const types = (page: Page, label: string, words: string) =>
  page.getByLabel(label, { exact: true }).pressSequentially(words, { delay: LETTER_MS });

/** From the type to «لمن الموعد؟»: the first free time of the day the page opened at. */
async function pickTime(page: Page, slug: string) {
  await page.goto(at(`/${slug}`));
  await page.getByRole('link', { name: 'احجز موعدًا' }).first().click();
  await press(page, new RegExp(`^${world.type.name}`));
  await page
    .getByRole('button', { name: /^\d\d:\d\d$/ })
    .first()
    .click();
  await press(page, 'متابعة');
  await expect(page.getByText('لمن الموعد؟').first()).toBeVisible();
}

/** A move's new time, on the next day: late in the evening the same day has too few left. */
async function pickTomorrow(page: Page) {
  await page.getByRole('radio').nth(1).click();
  await page
    .getByRole('button', { name: /^\d\d:\d\d$/ })
    .nth(3)
    .click();
}

async function details(page: Page, who: typeof STRANGER, sex: 'ذكر' | 'أنثى', age: string) {
  await types(page, 'الاسم الأول', who.given);
  await types(page, 'اسم الأب', who.father);
  await types(page, 'الكنية', who.family);
  await page.getByRole('radio', { name: sex }).click();
  await types(page, 'العمر بالسنوات', age);
}

/** The phone, the consent, the code in WhatsApp's hands; answers how long WhatsApp took. */
async function provePhone(page: Page, phone: string): Promise<number> {
  await types(page, 'رقم الهاتف الذي عليه واتساب', local(phone));
  await page.getByRole('checkbox', { name: 'أوافق على سياسة الخصوصية' }).click();
  await press(page, 'متابعة');
  const send = page.getByRole('link', { name: 'أرسل الرمز بواتساب' });
  await expect(send).toBeVisible();
  const asked = Date.now();
  const words = new URL((await send.getAttribute('href')) ?? '').searchParams.get('text') ?? '';
  await writes(PLATFORM, phone, words);
  await expect(page.getByText('راجع ثم أكّد').first()).toBeVisible({ timeout: 20_000 });
  return Date.now() - asked;
}

test.beforeAll(async ({ browser }) => {
  const open = async (as: typeof DESKTOP | typeof PHONE = DESKTOP) => {
    const context = await browser.newContext(as);
    contexts.push(context);
    context.setDefaultTimeout(30_000);
    // WhatsApp itself is never reached.
    await context.route('https://wa.me/**', (route) => route.abort());
    return context.newPage();
  };
  owner = await open();
  desk = await open();
  stranger = await open(PHONE);
  known = await open(PHONE);
  const [numbersDoctor, slotsDoctor, admin] = [await open(), await open(), await open()];
  const clinic = seeded().clinics[34]?.owner;
  if (!clinic) throw new Error('the clinic of booking is missing');
  const activate = async (page: Page, link: string) => {
    await page.goto(`${urls().clinic}/sign-in`);
    const session = await consumeSetupLink(page, new URL(link).hash.slice(1), PASSWORD);
    if (session.mfaRequired && session.mfa !== 'verified') await enrol(page);
  };
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, (member) => activate(numbersDoctor, member.link), 2027_04_03);
  slots = await addSlotDoctor(owner, world.branchId);
  await activate(slotsDoctor, slots.link);
  await activate(desk, world.receptionist.link);
  await registerDevice(desk, 'استقبال-1');

  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().bookingAdmin.token, PASSWORD);
  await enrol(admin);
  await linkPlatform(admin);
  await showDoctor(numbersDoctor, admin, world.doctor);
  await showDoctor(slotsDoctor, admin, slots);
  await publish(owner, ADDRESS);
  await openOnline(owner, world.branchId, world.doctor.id, world.type.id, false);
  await openOnline(owner, world.branchId, slots.id, world.type.id, false);
  const page = await expectCall<PublicPage>(owner, 200, 'GET', '/public-page');
  const slugOf = (id: string) =>
    page.doctors.find((doctor) => doctor.memberId === id)?.slug ?? 'missing';
  links = { slots: slugOf(slots.id), numbers: slugOf(world.doctor.id) };

  chart = await expectCall<PatientChart>(owner, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    givenName: KNOWN.given,
    fatherName: KNOWN.father,
    familyName: KNOWN.family,
    contactPhone: KNOWN.phone,
    sex: 'female',
    age: { value: 37, unit: 'years' },
    acknowledgedCandidateIds: [],
  });
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) a stranger books a time within two minutes, and no other device reads it', async ({
  browser,
}) => {
  const page = stranger;
  let presses = 0;
  const thinks = async () => {
    presses += 1;
    await page.waitForTimeout(READ_MS);
  };
  const started = Date.now();
  await page.goto(at(`/${links.slots}`));
  await thinks();
  await page.getByRole('link', { name: 'احجز موعدًا' }).first().click();
  await thinks();
  await press(page, new RegExp(`^${world.type.name}`));
  await thinks();
  await page
    .getByRole('button', { name: /^\d\d:\d\d$/ })
    .first()
    .click();
  await press(page, 'متابعة');
  await thinks();
  await press(page, 'لي');
  await details(page, STRANGER, 'ذكر', '42');
  await thinks();
  await press(page, 'متابعة');
  const whatsapp = await provePhone(page, STRANGER.phone);
  await thinks();
  const read = Date.now();
  await look(page, 'a11-book-review');
  const looked = Date.now() - read;
  await press(page, 'أكّد الحجز');
  await expect(page.getByText('تم الحجز').first()).toBeVisible();
  const took = Date.now() - started - whatsapp - looked;
  process.stdout.write(
    `booked in ${(took / 1000).toFixed(1)} s (${String(presses)} pauses of ${String(READ_MS)} ms, ${String(LETTER_MS)} ms a letter)\n`,
  );
  expect(took).toBeLessThanOrEqual(BOOKED_WITHIN_MS);
  await look(page, 'a11-book-done');

  // Nothing of the person is in the address or kept in the browser's own store.
  expect(decodeURIComponent(page.url())).not.toContain(STRANGER.family);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  const { upcoming } = await mine(page);
  expect(upcoming).toHaveLength(1);

  const other = await browser.newContext(PHONE);
  contexts.push(other);
  const elsewhere = await other.newPage();
  await elsewhere.goto(at(`/my#${upcoming[0]?.id ?? ''}`));
  await expect(elsewhere.getByText('أثبت رقم هاتفك').first()).toBeVisible();
  await expect(elsewhere.getByText(STRANGER.family)).toHaveCount(0);
  await expectCall(elsewhere, 401, 'GET', '/patient/appointments');
});

test('(2) the same account takes a number for a child', async () => {
  const page = stranger;
  await page.goto(at(`/${links.numbers}`));
  await page.getByRole('link', { name: 'خذ رقمًا' }).first().click();
  await press(page, new RegExp(`^${world.type.name}`));
  await expect(page.getByText('دورك').first()).toBeVisible();
  await press(page, 'متابعة');
  await press(page, /فرد آخر من العائلة/);
  await details(page, { ...CHILD, father: STRANGER.given, family: STRANGER.family }, 'أنثى', '6');
  await page.getByRole('combobox', { name: /صلة القرابة/ }).click();
  await page.getByRole('option', { name: 'ابن أو ابنة' }).click();
  await look(page, 'a11-book-child');
  await press(page, 'متابعة');
  await expect(page.getByText('راجع ثم أكّد').first()).toBeVisible();
  await press(page, 'أكّد الحجز');
  await expect(page.getByText(/^دورك .?\d+/).first()).toBeVisible();
  await look(page, 'a11-book-number-done');
  await page.goto(at('/my'));
  await expect(page.getByText(CHILD.given).first()).toBeVisible();
  await look(page, 'a11-my-list');
});

test('(3) the time moves, then is given up, and reception reads who did', async () => {
  const page = stranger;
  const time = (await mine(page)).upcoming.find((a) => a.queue === null);
  if (!time) throw new Error('the booked time is not listed');
  await page.goto(at(`/my#${time.id}`));
  await page.getByRole('link', { name: 'انقل الموعد' }).click();
  await pickTomorrow(page);
  await look(page, 'a11-my-move');
  await press(page, /^انقله إلى/);
  await expect(page.getByText('نُقل موعدك.').first()).toBeVisible();
  const moved = (await mine(page)).upcoming.find((a) => a.queue === null);
  expect(moved?.startsAt).not.toBe(time.startsAt);

  const online = await cardOf(moved?.id);
  await desk.goto(`${urls().clinic}/patients/${online.patient.id}?tab=appointments`);
  const upcoming = desk.locator('[aria-labelledby="appointments-card"]');
  await upcoming.getByRole('listitem').getByRole('link').first().click();
  await expect(desk.getByText(/^حجز المريض لنفسه/).first()).toBeVisible();
  await expect(desk.getByText(/المريض · ويب/).first()).toBeVisible();
  await lookAtDesk('desk-detail');

  await page.goto(at(`/my#${moved?.id ?? ''}`));
  await press(page, 'ألغِ الموعد');
  await page.getByRole('dialog').getByRole('button', { name: 'ألغِ الموعد' }).click();
  await expect(page.getByText('أُلغي الموعد.').first()).toBeVisible();
  expect((await cardOf(moved?.id)).status).toBe('cancelled');
});

test('(4) a known patient asks; reception joins the chart like theirs and accepts', async () => {
  await openOnline(owner, world.branchId, slots.id, world.type.id, true);
  const page = known;
  await pickTime(page, links.slots);
  await press(page, 'لي');
  await details(page, KNOWN, 'أنثى', '37');
  await press(page, 'متابعة');
  await provePhone(page, KNOWN.phone);
  await expect(page.getByText('توافق العيادة على هذا الموعد أولًا.').first()).toBeVisible();
  await press(page, 'أرسل الطلب');
  await expect(page.getByText('وصل طلبك إلى العيادة').first()).toBeVisible();
  // Never that a chart exists or is like theirs.
  await expect(page.getByText(/ملف/)).toHaveCount(0);
  await look(page, 'a11-book-pending');

  // The calendar's day wears both marks before anyone answers.
  const asked = (await mine(page)).upcoming[0];
  await desk.goto(`${urls().clinic}/appointments`);
  if (
    damascusDate() !==
    new Date(Date.parse(asked?.startsAt ?? '') + ZONE_MS).toISOString().slice(0, 10)
  )
    await press(desk, 'اليوم التالي');
  await expect(desk.getByText('ملف مشابه').first()).toBeVisible();
  await lookAtDesk('calendar');

  await desk.goto(`${urls().clinic}/appointments/requests`);
  const row = desk.getByTestId('online-request');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('ملف مشابه');
  await expect(row).toContainText(bare(slots.name));
  await lookAtDesk('requests');
  await row.getByRole('button', { name: /^قارن الملفين/ }).click();
  const question = desk.getByRole('dialog', { name: 'هل هما الشخص نفسه؟' });
  await expect(question).toContainText(String(chart.fileNumber));
  await lookAtDesk('compare');
  await question.getByRole('button', { name: `ضُمّ إلى ملف ${String(chart.fileNumber)}` }).click();
  await expect(
    desk.getByText(`ضُمّ الموعد إلى ملف ${String(chart.fileNumber)}.`).first(),
  ).toBeVisible();
  await row.getByRole('button', { name: /^اقبل/ }).click();
  await expect(desk.getByText('لا طلبات تنتظر').first()).toBeVisible();
  await lookAtDesk('requests-accepted');

  const booked = (await mine(page)).upcoming[0];
  expect(booked?.state).toBe('confirmed');
  expect((await cardOf(booked?.id)).patient.id).toBe(chart.id);
  await page.reload();
  await expect(page.getByText('مؤكد').first()).toBeVisible();
  await desk.goto(`${urls().clinic}/patients/${chart.id}`);
  await expect(desk.getByText('الحجز عبر الإنترنت').first()).toBeVisible();
  await lookAtDesk('chart');
});

test('(5) their move is declined with a reason, and the old time stays', async () => {
  const page = known;
  const before = (await mine(page)).upcoming[0];
  await page.getByRole('link', { name: 'انقل الموعد' }).click();
  await pickTomorrow(page);
  await press(page, /^اطلب النقل/);
  await expect(page.getByText('طلب النقل ينتظر موافقة العيادة.').first()).toBeVisible();

  await desk.goto(`${urls().clinic}/appointments/requests`);
  const row = desk.getByTestId('online-request');
  await expect(row).toContainText('نقل موعد');
  await row.getByRole('button', { name: /^ارفض/ }).click();
  const question = desk.getByRole('dialog', { name: 'رفض الطلب' });
  await question.getByRole('radio', { name: 'اكتمل عدد المرضى في هذا اليوم' }).click();
  await lookAtDesk('decline');
  await question.getByRole('button', { name: 'ارفض الطلب' }).click();
  await expect(desk.getByText('بقي موعده القديم كما كان.').first()).toBeVisible();

  await page.reload();
  await expect(page.getByText('لم تقبل العيادة النقل.').first()).toBeVisible();
  await expect(page.getByText('موعدك الحالي باقٍ كما هو.').first()).toBeVisible();
  await look(page, 'a11-my-move-declined');
  const after = (await mine(page)).upcoming[0];
  expect(after?.id).toBe(before?.id);
  expect(after?.startsAt).toBe(before?.startsAt);
});
