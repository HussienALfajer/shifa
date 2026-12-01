// Slice A-04-08 part 1: «أوقات العمل», «أوقات عملي», «الإجازات والاستثناءات» and «إجازاتي» on
// clinic web against the built API and a real database (spec A-04 criteria 1–7, 21, 26, 27 as seen
// on screen; screen contract rows of `A04Hours` and `A04Exceptions`). The eighth seeded clinic's
// owner, in order: (1) sets a doctor's week from a template with a queue evening, sees the preview
// count once a booking exists and saves it to «مواعيد تحتاج نقلاً», then books into the new week
// through the API (the spec's first story); (2) the doctor, with own hours only, sets their own
// week, is refused with the other branch named (`shift_overlap`), and is refused a closure;
// (3) the owner adds a leave from the exceptions page with its preview. Every screen is axe clean
// in light and dark (`look()`); the hours page also at tablet and phone width.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type {
  AppointmentTypeList,
  Branch,
  BranchList,
  MemberAdded,
  PatientChart,
  SessionView,
  TotpEnrolStart,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلة-أوقات-العمل';
const random = createRandom(2026_12_11);
const person = (sex: 'male' | 'female') =>
  generatePersonName(random, { sex, adult: true, region: 'aleppo' });

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = { ...devices['Desktop Chrome'], locale: 'ar-SY', serviceWorkers: 'block' as const };
const SECOND = 'فرع الجميلية';
let owner: BrowserContext;
let page: Page;
let tenantId: string;
let home: Branch;
let second: Branch;
let doctor: MemberAdded;
let doctorName: string;
let doctorContext: BrowserContext;
let doctorPage: Page;

/** The next date after today (Damascus, a fixed UTC+3) falling on a JS weekday (1 Monday). */
function next(jsDay: number, weeksAhead = 1): string {
  const now = new Date(Date.now() + 3 * 3_600_000);
  const at = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  while (at.getUTCDay() !== jsDay) at.setUTCDate(at.getUTCDate() + 1);
  at.setUTCDate(at.getUTCDate() + 7 * (weeksAhead - 1));
  return at.toISOString().slice(0, 10);
}
/** `HH:mm` in Damascus on `date` as an instant. */
const instant = (date: string, time: string) =>
  new Date(`${date}T${time}:00.000+03:00`).toISOString();

async function enrol(target: Page) {
  const start = await expectCall<TotpEnrolStart>(target, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(target, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

test.beforeAll(async ({ browser }) => {
  owner = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  page = await owner.newPage();
  const clinic = seeded().clinics[7];
  if (!clinic) throw new Error('the eighth seeded clinic is missing');
  tenantId = clinic.tenantId;
  await page.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(page, clinic.owner.token, PASSWORD);
  await enrol(page);
  const branches = await expectCall<BranchList>(page, 200, 'GET', '/branches');
  const first = branches.active[0];
  if (!first) throw new Error('the clinic has no branch');
  home = first;
  second = await expectCall<Branch>(page, 201, 'POST', '/branches', { name: SECOND });
  const who = person('male');
  doctorName = `${who.given} ${who.family}`;
  doctor = await expectCall<MemberAdded>(page, 201, 'POST', '/team/members', {
    name: doctorName,
    phone: generatePhone(random, 'SY'),
    roles: [{ role: 'doctor', branchId: null }],
  });
  // The owner works in the first branch, as the switcher would put them.
  await expectCall(page, 200, 'POST', '/me/switch', { tenantId, branchId: home.id });
  // The doctor sets their password now: a member who has not yet is not bookable
  // (`doctor_not_member`). Journey (2) works in this context.
  doctorContext = await browser.newContext({ ...DESKTOP, viewport: { width: 1440, height: 1000 } });
  doctorPage = await doctorContext.newPage();
  await doctorPage.goto(`${urls().clinic}/sign-in`);
  const session: SessionView = await consumeSetupLink(
    doctorPage,
    new URL(doctor.link.url).hash.slice(1),
    PASSWORD,
  );
  if (session.mfaRequired && session.mfa !== 'verified') await enrol(doctorPage);
  await expectCall(doctorPage, 200, 'POST', '/me/switch', { tenantId, branchId: home.id });
});

test.afterAll(async () => {
  await doctorContext.close();
  await owner.close();
});

test('(1) the owner sets a doctor’s week, sees the bookings it affects, and books into it', async () => {
  await page.goto(`${urls().clinic}/settings/scheduling/hours`);
  await expect(page.getByRole('heading', { name: 'أوقات العمل', level: 1 })).toBeVisible();
  await expect(page.getByText('لم تُضبط').first()).toBeVisible();
  await expect(page.getByText(`لم تُضبط أوقات ${doctorName} في هذا الفرع`)).toBeVisible();
  await look(page, 'a04-hours-not-set');
  // A template, then a queue evening on Monday.
  await page.getByRole('button', { name: /صباحي/ }).click();
  await page.getByRole('button', { name: 'إضافة فترة يوم الاثنين' }).click();
  await expect(page.getByText('تعديلات لم تُحفظ')).toBeVisible();
  await look(page, 'a04-hours-edited');
  await page.getByRole('button', { name: 'حفظ الأسبوع' }).click();
  await expect(page.getByText(`حُفظ أسبوع ${doctorName}`)).toBeVisible();
  await expect(page.getByText('6 أيام · 28 ساعة', { exact: false }).first()).toBeVisible();
  await look(page, 'a04-hours-saved');

  // A booking on Monday morning, then Monday turned off: the preview counts it.
  const chart = await expectCall<PatientChart>(page, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    sex: 'female',
    age: { value: 41, unit: 'years' },
    givenName: person('female').given,
    fatherName: person('male').given,
    familyName: person('female').family,
    contactPhone: generatePhone(random, 'SY'),
  });
  const types = await expectCall<AppointmentTypeList>(
    page,
    201,
    'POST',
    '/scheduling/appointment-types/starter',
    { set: 'general' },
  );
  const type = types.items[0];
  if (!type) throw new Error('the starter set added no type');
  const monday = next(1);
  const book = (date: string, time: string) =>
    expectCall(page, 201, 'POST', '/appointments', {
      id: crypto.randomUUID(),
      patientId: chart.id,
      branchId: home.id,
      doctorId: doctor.member.id,
      typeId: type.id,
      start: instant(date, time),
      queue: null,
      roomId: null,
      note: null,
      source: 'phone',
      overbook: false,
    });
  await book(monday, '10:00');
  await page.reload();
  await page.getByRole('switch', { name: 'الاثنين' }).click();
  await page.getByRole('button', { name: 'حفظ الأسبوع' }).click();
  const ask = page.getByRole('alertdialog');
  await expect(ask.getByText('موعد محجوز يصير خارج الأوقات الجديدة')).toBeVisible();
  await look(page, 'a04-hours-affected');
  await ask.getByRole('button', { name: 'حفظ والنقل لاحقًا' }).click();
  await expect(page.getByText('موعد محجوز صار خارج الأوقات الجديدة')).toBeVisible();
  await expect(page.getByRole('button', { name: 'عرض الموعد' })).toBeVisible();
  // The new week takes bookings: Tuesday morning.
  await book(next(2), '09:30');

  // Tablet and phone: the doctor list becomes a select.
  for (const [width, label] of [
    [1024, 'tablet'],
    [390, 'phone'],
  ] as const) {
    await page.setViewportSize({ width, height: 1000 });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'أوقات العمل', level: 1 })).toBeVisible();
    await look(page, `a04-hours-${label}`);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
});

test('(2) a doctor sets their own week, is refused with the other branch named, and no closure', async () => {
  // The doctor's evening in the other branch, set by the owner.
  await expectCall(page, 200, 'PUT', `/scheduling/schedules/${doctor.member.id}`, {
    branchId: second.id,
    stepMinutes: 15,
    overbookLimit: 2,
    effectiveUntil: null,
    shifts: [{ weekday: 5, start: '17:00', end: '20:00', mode: 'slot', capacity: null }],
    expectedUpdatedAt: null,
  });
  const doc = doctorPage;
  {
    await doc.goto(`${urls().clinic}/settings/scheduling/hours`);
    await expect(doc).toHaveURL(`${urls().clinic}/account/hours`);
    await expect(doc.getByRole('heading', { name: 'أوقات عملي', level: 1 })).toBeVisible();
    await expect(doc.getByText(SECOND).first()).toBeVisible();
    await look(doc, 'a04-hours-own');
    await doc.getByRole('button', { name: 'إضافة فترة يوم الخميس' }).click();
    await doc.getByRole('button', { name: 'حفظ الأسبوع' }).click();
    await expect(doc.getByText('لم يُحفظ الأسبوع: فترة الخميس تتداخل مع فرع آخر')).toBeVisible();
    // The Callout names the other branch, and so does the shift's own line.
    await expect(doc.locator('[data-notice="overlap"]')).toContainText(SECOND);
    await expect(
      doc.getByTestId('shift').getByRole('alert').filter({ hasText: SECOND }),
    ).toBeVisible();
    await look(doc, 'a04-hours-branch-overlap');

    await doc.goto(`${urls().clinic}/account/leave`);
    await expect(doc.getByRole('heading', { name: 'إجازاتي', level: 1 })).toBeVisible();
    await expect(doc.getByRole('button', { name: 'إغلاق الفرع' })).toHaveCount(0);
    await look(doc, 'a04-leave-own');
    await expectCall(doc, 403, 'POST', '/scheduling/exceptions', {
      branchId: home.id,
      kind: 'closure',
      memberId: null,
      from: next(3),
      to: next(3),
      startTime: null,
      endTime: null,
      mode: null,
      stepMinutes: null,
      capacity: null,
      reasonKey: 'holiday',
      reasonText: null,
    });
  }
});

test('(3) the owner adds a leave with its impact, and removes it', async () => {
  await page.goto(`${urls().clinic}/settings/scheduling/exceptions`);
  await expect(
    page.getByRole('heading', { name: 'الإجازات والاستثناءات', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('لا إجازات ولا استثناءات قادمة')).toBeVisible();
  await look(page, 'a04-exceptions-none');
  await page.getByRole('button', { name: 'إجازة', exact: true }).click();
  const form = page.getByTestId('exception-form');
  await expect(form.getByText('الأثر على المواعيد').first()).toBeVisible();
  await look(page, 'a04-exceptions-add-leave');
  await form.getByRole('button', { name: 'حفظ الإجازة' }).click();
  await expect(page.getByText(/أُضيفت إجازة/)).toBeVisible();
  await look(page, 'a04-exceptions-list');
  await page
    .getByRole('button', { name: /^حذف إجازة/ })
    .first()
    .click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'حذف', exact: true }).click();
  await expect(page.getByText(/حُذفت إجازة/)).toBeVisible();
  await page.getByRole('button', { name: 'إغلاق الفرع' }).click();
  await expect(form.getByText('عطل رسمية قادمة')).toBeVisible();
  await look(page, 'a04-exceptions-add-closure');
});
