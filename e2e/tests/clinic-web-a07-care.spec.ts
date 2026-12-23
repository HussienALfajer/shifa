// Slice A-07-12: vitals, diagnoses, services, the follow-up and «بانتظار التوقيع» on clinic web against
// the built API and a real database (spec A-07 criteria 8, 9, 11, 13, 17, 18, 21, 42 as seen on
// screen). The nineteenth seeded clinic holds the A-05 world and an assistant. (1) the assistant
// records vitals from the queue card before the doctor calls; (2) the doctor's visit shows them,
// takes a diagnosis, a service and a follow-up, and reception sees the service in «بانتظار الدفع
// اليوم»; (3) the doctor reviews and signs from «بانتظار التوقيع» and deletes the empty ones; the owner
// sees the counts; (4) the owner sets a range and the period of «بانتظار التوقيع» in «الإعدادات
// السريرية» (A-07-15), and the next reading takes it. In order (the links are one-time). Every screen looked at is axe clean in light
// and dark, at the drawings' three widths.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { TotpEnrolStart, Visit } from '@shifa/contracts';
import type { A04Member } from '../scripts/seed-a04.ts';
import { type A05World, addMember, command, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-العلامات';
const DIAGNOSIS = 'التهاب بلعوم حاد';

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1280, height: 900 },
};
const contexts: BrowserContext[] = [];
let owner: Page;
let doctor: Page;
let assistant: Page;
let world: A05World;
let visitId = '';

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

/** Their one-time link; the second factor when their role owes one. */
async function activate(page: Page, member: A04Member) {
  await page.goto(`${urls().clinic}/sign-in`);
  const session = await consumeSetupLink(page, new URL(member.link).hash.slice(1), PASSWORD);
  if (session.mfaRequired && session.mfa !== 'verified') await enrol(page);
}

async function lookAtAll(page: Page, name: string) {
  for (const [size, width, height] of [
    ['phone', 390, 844],
    ['tablet', 768, 1024],
    ['desktop', 1280, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await look(page, `a07-${name}-${size}`);
  }
}

const walkIn = (patient: number) =>
  expectCall<Visit>(doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: world.charts[patient]?.id,
    visitTypeId: world.type.id,
    branchId: world.branchId,
  });

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    return context.newPage();
  };
  [owner, doctor, assistant] = [await open(), await open(), await open()];
  const clinic = seeded().clinics[18]?.owner;
  if (!clinic) throw new Error('the nineteenth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  // OD-180 (A-05-13): the owner's reception writes come from a registered device.
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, (member) => activate(doctor, member), 2026_12_27);
  await activate(assistant, await addMember(owner, 'assistant', world.branchId));
  await expectCall(owner, 201, 'POST', '/billing/rates', {
    currency: 'SYP',
    scope: 'clinic',
    receive: '145.25',
    give: '144.50',
  });
  for (const [name, price] of [
    ['معاينة', '150000'],
    ['تخطيط قلب', '90000'],
  ] as const)
    await expectCall(owner, 201, 'POST', '/billing/services', { name, currency: 'SYP', price });
  for (const booking of world.bookings.slice(0, 2)) {
    await expectCall(owner, 200, 'POST', `/appointments/${booking.id}/arrive`, command());
  }
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the assistant records vitals from the queue card', async () => {
  const name = world.bookings[0]?.patient.displayName ?? '';
  await assistant.goto(`${urls().clinic}/queue`);
  // The board asks a desk for its device first (OD-180).
  await assistant.getByRole('dialog').getByRole('button', { name: 'تسجيل الجهاز' }).click();
  await expect(assistant.getByRole('dialog')).toHaveCount(0);
  await assistant.getByRole('button', { name: `العلامات الحيوية: ${name}` }).click();
  const dialog = assistant.getByRole('dialog');
  await expect(dialog).toContainText(name);
  await dialog.getByRole('textbox', { name: 'الانقباضي' }).fill('148');
  await dialog.getByRole('textbox', { name: 'الانبساطي' }).fill('85');
  await dialog.getByRole('textbox', { name: /^الوزن/ }).fill('70');
  await dialog.getByRole('textbox', { name: /^الطول/ }).fill('170');
  await dialog.getByRole('textbox', { name: /^الحرارة/ }).fill('379');
  await expect(dialog).toContainText('غير معقول');
  await expect(dialog).toContainText('24.2');
  await lookAtAll(assistant, 'vitals-implausible');
  await dialog.getByRole('textbox', { name: /^الحرارة/ }).fill('37.9');
  await lookAtAll(assistant, 'vitals');
  await dialog.getByRole('button', { name: 'احفظ' }).click();
  await expect(assistant.getByText('حُفظت العلامات الحيوية', { exact: true })).toBeVisible();
  await expect(assistant.getByText('قيست العلامات').first()).toBeVisible();
  await lookAtAll(assistant, 'queue-vitals');
});

test('(2) the doctor adds a diagnosis, a service and a follow-up; reception sees the service', async () => {
  await doctor.goto(`${urls().clinic}/queue/mine`);
  await doctor.getByRole('button', { name: /^التالي: \d+/ }).click();
  await doctor.getByTestId('my-queue-visit').click();
  await expect(doctor.getByTestId('visit')).toHaveAttribute('data-state', 'draft');
  visitId = new URL(doctor.url()).pathname.split('/').at(-1) ?? '';
  await expect(doctor.getByTestId('visit-vitals')).toContainText('148/85');

  // The diagnosis list is off until a clinical review: free text works meanwhile.
  await doctor.getByRole('button', { name: 'أضف تشخيصًا' }).click();
  const dialog = doctor.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await lookAtAll(doctor, 'diagnosis-hidden');
  await dialog.getByRole('combobox').fill(DIAGNOSIS);
  await dialog.getByRole('option', { name: new RegExp(DIAGNOSIS) }).click();
  await look(doctor, 'a07-diagnosis-chosen');
  await dialog.getByRole('button', { name: 'أضف إلى الزيارة' }).click();
  await expect(doctor.getByTestId('visit-diagnoses')).toContainText(DIAGNOSIS);
  await expect(dialog).toHaveCount(0);

  const services = doctor.getByTestId('visit-services');
  await services.getByRole('button', { name: 'أضف خدمة' }).click();
  await services.getByRole('combobox', { name: 'ابحث في قائمة الأسعار' }).click();
  await doctor.getByRole('option', { name: /^تخطيط قلب/ }).click();
  await expect(services.getByRole('listitem')).toContainText('تخطيط قلب');
  await expect(services).toContainText('900.00');

  await owner.goto(`${urls().clinic}/billing`);
  const due = owner.getByRole('region', { name: 'بانتظار الدفع اليوم' });
  await expect(due).toContainText(world.bookings[0]?.patient.displayName ?? '');
  await expect(due).toContainText('900');

  const follow = doctor.getByTestId('visit-follow-up');
  await expect(follow).toContainText('بالدور');
  await lookAtAll(doctor, 'visit-care');
  await follow.getByRole('button', { name: 'احجز المتابعة' }).click();
  const booking = doctor.getByRole('dialog');
  // The queue doctor's shift of that day: its next number.
  await booking.getByRole('radio', { name: /24:00/ }).click();
  await look(doctor, 'a07-follow-up-booking');
  await booking.getByRole('button', { name: 'حفظ الموعد' }).click();
  await expect(booking).toContainText('حُجز الرقم');
  await booking.getByRole('button', { name: 'تم', exact: true }).click();
  await expect(follow).toContainText('محجوز');
  await expect(follow.getByRole('button')).toHaveCount(0);
});

test('(3) the doctor works through «بانتظار التوقيع», the owner sees the counts', async () => {
  // Another written visit and an empty one, without appointments.
  const other = await walkIn(4);
  for (const id of [visitId, other.id])
    await expectCall(doctor, 200, 'PUT', `/clinical/visits/${id}/note`, {
      ...command(),
      sections: [{ linkId: 'chief_complaint', text: 'سعال منذ أسبوع.', baseVersion: 0 }],
    });
  await walkIn(5);
  await doctor.goto(`${urls().clinic}/queue/mine`);
  await expect(doctor.getByTestId('mine-tabs')).toBeVisible();
  await expect(doctor.getByRole('heading', { level: 1 })).toBeVisible();
  await look(doctor, 'a07-mine-tabs');
  await doctor.getByTestId('mine-tabs').getByRole('link', { name: 'بانتظار التوقيع' }).click();
  await expect(doctor.getByTestId('unsigned-empty')).toContainText('فارغة · 1');
  await lookAtAll(doctor, 'unsigned');

  const recent = doctor.getByTestId('unsigned-today');
  await expect(recent.getByRole('listitem')).toHaveCount(2);
  const name = world.bookings[0]?.patient.displayName ?? '';
  await doctor.getByRole('button', { name: `راجع ووقّع زيارة ${name}` }).click();
  const review = doctor.getByTestId('review');
  await expect(review).toContainText(DIAGNOSIS);
  await expect(review).toContainText('تخطيط قلب');
  await lookAtAll(doctor, 'review');
  await review.getByRole('button', { name: 'توقيع' }).click();
  await expect(doctor.getByText(`وُقّعت زيارة ${name}`, { exact: true })).toBeVisible();
  // The next one opens by itself; it is left for later.
  await expect(review).not.toContainText(DIAGNOSIS);
  await doctor.keyboard.press('Escape');
  await expect(review).toHaveCount(0);
  await expect(recent.getByRole('listitem')).toHaveCount(1);
  const signed = await expectCall<Visit>(doctor, 200, 'GET', `/clinical/visits/${visitId}`);
  expect(signed.state).toBe('signed');
  await doctor.getByRole('button', { name: 'احذف الفارغة' }).click();
  await expect(doctor.getByTestId('unsigned-empty')).toHaveCount(0);

  await owner.goto(`${urls().clinic}/settings`);
  await owner.getByRole('link', { name: 'الإعدادات السريرية' }).click();
  await owner.getByRole('link', { name: 'اعرض المسودات المنتظرة حسب الطبيب' }).click();
  await expect(owner.getByTestId('unsigned-by-doctor')).toContainText('لا زيارات متأخرة');
  await lookAtAll(owner, 'unsigned-owner');
});

test('(4) the owner sets a range and the unsigned period; the next reading takes them', async () => {
  await owner.goto(`${urls().clinic}/settings`);
  await owner.getByRole('link', { name: 'الإعدادات السريرية' }).click();
  await expect(owner).toHaveURL(`${urls().clinic}/settings/clinical`);
  const pulse = owner.getByTestId('range-pulse:adult');
  await expect(pulse).toContainText('افتراضي شفاء 2026.1');
  await expect(owner.getByTestId('range-pulse:child')).toContainText('ينتظر المراجعة');
  await lookAtAll(owner, 'setup');

  const [low, high] = [pulse.getByRole('textbox').first(), pulse.getByRole('textbox').last()];
  await low.fill('120');
  await expect(pulse).toContainText('الأدنى أكبر من الأعلى.');
  await lookAtAll(owner, 'setup-refused');
  await low.fill('55');
  await high.fill('90');
  await owner.getByRole('textbox', { name: 'المدة' }).fill('12');
  const bar = owner.getByTestId('save-bar');
  await expect(bar).toContainText('تغييران لم يُحفظا');
  await lookAtAll(owner, 'setup-changed');
  await bar.getByRole('button', { name: 'احفظ' }).click();
  await expect(owner.getByText('حُفظت الإعدادات السريرية', { exact: true })).toBeVisible();
  await expect(pulse).toContainText('قيمة العيادة');
  await expect(bar).toHaveCount(0);

  await owner.getByRole('button', { name: 'سجل التغييرات' }).click();
  const log = owner.getByTestId('settings-log');
  await expect(log).toContainText('من 24 ساعة إلى 12 ساعة');
  await expect(log.getByRole('listitem')).toHaveCount(2);
  await lookAtAll(owner, 'setup-log');

  // A pulse of 95 was usual by the platform's range; the clinic's marks it.
  const visit = await walkIn(5);
  await expectCall(doctor, 200, 'POST', '/clinical/vitals', {
    ...command(),
    patientId: world.charts[5]?.id,
    visitId: visit.id,
    takenAt: new Date().toISOString(),
    values: { pulse: '95' },
  });
  await doctor.goto(`${urls().clinic}/visits/${visit.id}`);
  await expect(doctor.getByTestId('visit-vitals')).toContainText('مرتفع');
});
