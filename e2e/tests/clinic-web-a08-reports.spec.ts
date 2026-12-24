// Slice A-08-07: medical reports on clinic web against the built API and a real database (spec A-08
// criteria 19–21, 33–36, 47, 48 as seen on screen). The twenty-fourth seeded clinic holds the A-05
// world. (1) from the visit the doctor writes a sick leave in presses, over its paper, and issues
// and prints it; (2) it is cancelled for its dates and replaced from the chart, which keeps both;
// (3) a medical report takes what the visit has; (4) a referral letter begun before an allergy was
// recorded does not go out until its doctor has read it. In order. Every screen looked at is axe
// clean in light and dark, at the drawings' three widths.
import {
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';
import type { TotpEnrolStart, Visit } from '@shifa/contracts';
import type { A04Member } from '../scripts/seed-a04.ts';
import { type A05World, command, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { catchPrints, printed } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-التقارير';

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
    await look(page, `a08-${name}-${size}`);
  }
}

const patientId = () => world.charts[0]?.id ?? '';
const report = () => doctor.getByTestId('report');
const press = (name: string | RegExp, within: Locator = report()) =>
  within.getByRole('button', { name, exact: typeof name === 'string' }).click();
const saved = () =>
  expect(doctor.getByTestId('save-state')).toHaveAttribute('data-state', 'saved', {
    timeout: 15_000,
  });
const viewer = () => doctor.getByTestId('document-viewer');
/** The paper in `place` is laid out: its pages are known. */
const laidOut = (place: Locator) =>
  expect(place.getByTestId('paper')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });

async function begin(kind: RegExp) {
  await doctor.goto(`${urls().clinic}/visits/${visitId}`);
  await doctor.getByTestId('visit-reports').getByRole('link', { name: 'تقرير جديد' }).click();
  await press(kind, doctor.getByTestId('report-kinds'));
  await expect(report()).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    return context.newPage();
  };
  [owner, doctor] = [await open(), await open()];
  const clinic = seeded().clinics[23]?.owner;
  if (!clinic) throw new Error('the twenty-fourth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  // OD-180 (A-05-13): the owner's reception writes come from a registered device.
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, (member) => activate(doctor, member), 2026_12_30);
  const visit = await expectCall<Visit>(doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: patientId(),
    visitTypeId: world.type.id,
    branchId: world.branchId,
  });
  visitId = visit.id;
  await expectCall(doctor, 200, 'PUT', `/clinical/visits/${visitId}/note`, {
    ...command(),
    sections: [
      { linkId: 'chief_complaint', text: 'ألم في الحلق منذ يومين.', baseVersion: 0 },
      { linkId: 'examination', text: 'احتقان في البلعوم.', baseVersion: 0 },
    ],
  });
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) a sick leave is written in presses, issued and printed', async () => {
  await doctor.goto(`${urls().clinic}/visits/${visitId}`);
  await doctor.getByTestId('visit-reports').getByRole('link', { name: 'تقرير جديد' }).click();
  const kinds = doctor.getByTestId('report-kinds');
  await expect(kinds).toContainText('ماذا تريد أن تكتب؟');
  await lookAtAll(doctor, 'report-kinds');
  await press(/^إجازة مرضية/, kinds);
  await expect(doctor.getByTestId('report-missing')).toContainText('عدد الأيام');
  await laidOut(report());
  await lookAtAll(doctor, 'leave-missing');

  await press('3 أيام');
  await expect(doctor.getByTestId('leave-span')).toContainText('أول يوم بعدها');
  await report()
    .getByRole('textbox', { name: /^جهة العمل/ })
    .fill('مدرسة تجريبية');
  await saved();
  await laidOut(report());
  await lookAtAll(doctor, 'leave');
  // Everything is on the server, not on this page.
  await doctor.reload();
  await expect(report().getByRole('textbox', { name: /^جهة العمل/ })).toHaveValue('مدرسة تجريبية');

  await catchPrints(doctor);
  await printed(doctor, () => press('إصدار وطباعة'));
  await expect(doctor.getByTestId('issued')).toContainText('هل خرجت الورقة؟');
  await laidOut(report());
  await lookAtAll(doctor, 'leave-issued');
  const paper = await doctor.evaluate(() => window.__shifaPrints?.at(-1) ?? '');
  expect(paper).toContain('مدرسة تجريبية');
  expect(paper).toMatch(/20\d\d-000001/);
  await press('نعم، أنهِ');
  await expect(doctor.getByTestId('visit-reports')).toBeVisible();
});

test('(2) it is cancelled for its dates and replaced; the chart keeps both', async () => {
  await doctor.goto(`${urls().clinic}/patients/${patientId()}?tab=clinical`);
  const timeline = doctor.getByTestId('chart-timeline');
  await timeline.getByRole('radio', { name: 'التقارير' }).click();
  await expect(timeline.getByTestId('timeline-row')).toHaveCount(1);
  await lookAtAll(doctor, 'chart-reports');
  await timeline.getByRole('button', { name: /^افتح إجازة مرضية/ }).click();
  await laidOut(viewer());
  await lookAtAll(doctor, 'leave-document');
  await press('ألغِها', viewer());
  const question = doctor.getByRole('dialog', { name: /^إلغاء الإجازة المرضية/ });
  await press('خطأ في التواريخ', question);
  await lookAtAll(doctor, 'leave-cancel');
  await press('ألغِ وأصدر بديلًا', question);
  await expect(doctor.getByTestId('document-cancelled')).toContainText('أُلغيت الآن');
  await viewer().getByRole('link', { name: 'افتح مسودة البديل' }).click();
  await expect(doctor.getByTestId('report-replacing')).toContainText('بديل عن الإجازة الملغاة');
  await press('5 أيام');
  await saved();
  await laidOut(report());
  await lookAtAll(doctor, 'leave-replacement');
  await press('إصدار فقط');
  await expect(doctor.getByTestId('issued')).toContainText('لم تخرج ورقة بعد');
  await lookAtAll(doctor, 'leave-issued-only');

  await doctor.goto(`${urls().clinic}/patients/${patientId()}?tab=clinical`);
  await timeline.getByRole('radio', { name: 'التقارير' }).click();
  await expect(timeline.getByTestId('timeline-row')).toHaveCount(2);
  await expect(timeline).toContainText('بديل عن');
  await expect(timeline).toContainText('بديلها');
});

test('(3) a medical report takes what the visit has', async () => {
  await begin(/^تقرير طبي/);
  await expect(doctor.getByTestId('report-missing')).toContainText('قسم واحد على الأقل');
  await press('القصة');
  await press('الفحص');
  await expect(report().getByRole('textbox', { name: 'القصة المرضية' })).toHaveValue(
    'ألم في الحلق منذ يومين.',
  );
  await report().getByRole('textbox', { name: 'التوصية' }).fill('راحة ومتابعة.');
  await saved();
  await laidOut(report());
  await lookAtAll(doctor, 'medical-report');
  await press('إصدار فقط');
  await expect(doctor.getByTestId('issued')).toContainText('صدر التقرير');
});

test('(4) a letter waits for its doctor to read an allergy recorded since', async () => {
  await begin(/^رسالة إحالة/);
  await expect(doctor.getByTestId('allergy-unknown')).toBeVisible();
  await report()
    .getByRole('textbox', { name: /^إلى من/ })
    .fill('قسم الأذن والأنف والحنجرة');
  await report()
    .getByRole('textbox', { name: /^سبب الإحالة/ })
    .fill('تقييم اللوزتين');
  await saved();
  await laidOut(report());
  await lookAtAll(doctor, 'referral');
  // On another device, while the letter is open here.
  await expectCall(doctor, 200, 'POST', `/clinical/patients/${patientId()}/history`, {
    type: 'allergy',
    agent: 'بنسلين',
    reaction: 'طفح',
    severity: 'severe',
  });
  await press('إصدار فقط');
  const changed = doctor.getByTestId('allergy-changed');
  await expect(changed).toContainText('بنسلين');
  await expect(report().getByRole('button', { name: 'إصدار فقط' })).toBeDisabled();
  await lookAtAll(doctor, 'referral-allergy');
  await press('خذها من الملف', changed);
  await expect(report().getByRole('textbox', { name: /^الحساسية/ })).toHaveValue(/بنسلين/);
  await saved();
  await press('إصدار فقط');
  await expect(doctor.getByTestId('issued')).toContainText('صدرت الإحالة');
});
