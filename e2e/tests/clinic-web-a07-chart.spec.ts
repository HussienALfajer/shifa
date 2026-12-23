// Slice A-07-13: «السجل السريري» and «التاريخ المرضي» of «ملف المريض» on clinic web against the built
// API and a real database (spec A-07 criteria 14–16, 28, 33, 47–51 as seen on screen). The twentieth
// seeded clinic holds the A-05 world and an assistant. (1) the assistant records an allergy and a
// medicine on a chart nobody asked about; (2) the doctor sees the chip on the visit they open, and
// the chart holds the visit, its diagnosis, its vitals and its trend; the history is reviewed and an
// item ended, never deleted; (3) the receptionist sees the data and nothing clinical. In order (the
// links are one-time). Every screen looked at is axe clean in light and dark, at the drawings'
// three widths.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { PatientHistory, TotpEnrolStart, Visit } from '@shifa/contracts';
import type { A04Member } from '../scripts/seed-a04.ts';
import { type A05World, addMember, command, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-السجل';
const DIAGNOSIS = 'التهاب بلعوم حاد';
const COMPLAINT = 'ألم في الحلق وحرارة منذ يومين.';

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
let reception: Page;
let world: A05World;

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
    ['laptop', 1024, 768],
    ['phone', 390, 844],
    ['tablet', 768, 1024],
    ['desktop', 1280, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await look(page, `a07-${name}-${size}`);
  }
}

const patient = () => {
  const [chart] = world.charts;
  if (!chart) throw new Error('no chart');
  return chart;
};
const open = (page: Page, search = '') =>
  page.goto(`${urls().clinic}/patients/${patient().id}${search}`);
const chips = (page: Page) => page.getByRole('list', { name: 'تنبيهات المريض' });

test.beforeAll(async ({ browser }) => {
  const newPage = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    return context.newPage();
  };
  [owner, doctor, assistant, reception] = [
    await newPage(),
    await newPage(),
    await newPage(),
    await newPage(),
  ];
  const clinic = seeded().clinics[19]?.owner;
  if (!clinic) throw new Error('the twentieth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  // OD-180 (A-05-13): the owner's reception writes come from a registered device.
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, (member) => activate(doctor, member), 2026_12_25);
  await activate(assistant, await addMember(owner, 'assistant', world.branchId));
  await activate(reception, world.receptionist);
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the assistant records an allergy and a medicine on a new chart', async () => {
  await open(assistant);
  await expect(assistant.getByRole('tab', { name: 'السجل السريري' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(assistant.getByTestId('chart-timeline')).toContainText('لا زيارات بعد');
  await lookAtAll(assistant, 'chart-empty');
  // The chip of an allergy never asked about leads to where it is recorded.
  await chips(assistant).getByRole('button').click();
  await expect(assistant).toHaveURL(/\?tab=history$/);
  const allergies = assistant.getByTestId('history-allergy');
  await expect(allergies).toContainText('لم يُسأل بعد');
  await lookAtAll(assistant, 'history-empty');

  await allergies.getByRole('button', { name: 'حساسية جديدة' }).click();
  const dialog = assistant.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^المادة/ }).fill('بنسلين');
  await dialog.getByRole('textbox', { name: 'التفاعل' }).fill('طفح');
  await dialog.getByRole('radio', { name: 'شديدة' }).click();
  await lookAtAll(assistant, 'history-allergy');
  await dialog.getByRole('button', { name: 'احفظ' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(allergies.getByTestId('history-item')).toContainText('بنسلين');
  await expect(chips(assistant)).toContainText('بنسلين');

  await assistant.getByRole('button', { name: 'دواء حالي جديد' }).click();
  await dialog.getByRole('textbox', { name: /^الدواء/ }).fill('وارفارين');
  await dialog.getByRole('textbox', { name: 'الجرعة' }).fill('حبة مساءً');
  await dialog.getByRole('radio', { name: 'نعم' }).first().click();
  await look(assistant, 'a07-history-medication');
  await dialog.getByRole('button', { name: 'احفظ' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(chips(assistant)).toContainText('وارفارين');
});

test('(2) the doctor sees it on the visit, and the visit on the chart', async () => {
  const visit = await expectCall<Visit>(doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: patient().id,
    visitTypeId: world.type.id,
    branchId: world.branchId,
  });
  await doctor.goto(`${urls().clinic}/visits/${visit.id}`);
  await expect(chips(doctor)).toContainText('بنسلين');
  await expect(chips(doctor)).toContainText('وارفارين');

  await expectCall(doctor, 200, 'PUT', `/clinical/visits/${visit.id}/note`, {
    ...command(),
    sections: [{ linkId: 'chief_complaint', text: COMPLAINT, baseVersion: 0 }],
  });
  // One after the other as they are sent: earlier ones would be yesterday's just after midnight.
  for (const [systolic, diastolic] of [
    ['148', '92'],
    ['139', '88'],
    ['128', '82'],
  ] as const)
    await expectCall(doctor, 200, 'POST', '/clinical/vitals', {
      ...command(),
      patientId: patient().id,
      visitId: visit.id,
      takenAt: new Date().toISOString(),
      values: { systolic, diastolic, weight: '64' },
    });
  await expectCall(doctor, 200, 'POST', `/clinical/visits/${visit.id}/diagnoses`, {
    ...command(),
    kind: 'free_text',
    text: DIAGNOSIS,
    certainty: 'confirmed',
  });
  const written = await expectCall<Visit>(doctor, 200, 'GET', `/clinical/visits/${visit.id}`);
  await expectCall(doctor, 200, 'POST', `/clinical/visits/${visit.id}/sign`, {
    expectVersion: written.version,
    expectServices: written.servicesVersion,
  });

  await open(doctor);
  const row = doctor.getByTestId('timeline-row');
  await expect(row).toContainText(DIAGNOSIS);
  await expect(row).toContainText('موقّعة');
  await expect(doctor.getByTestId('chart-problems')).toContainText(DIAGNOSIS);
  await expect(doctor.getByTestId('chart-medications')).toContainText('وارفارين');
  await expect(doctor.getByTestId('chart-trend')).toContainText('128/82');
  await row.getByRole('button', { name: /^اقرأ هنا/ }).click();
  await expect(row).toContainText(COMPLAINT);
  await lookAtAll(doctor, 'chart');

  // What the history says of the chart, from its chip: reviewed, then an item ended with a reason.
  await chips(doctor)
    .getByRole('button', { name: /وارفارين/ })
    .click();
  await expect(doctor.getByTestId('history-medication').getByTestId('history-item')).toBeFocused();
  await doctor.getByRole('button', { name: 'راجعتُه اليوم' }).click();
  await expect(doctor.getByTestId('history-reviewed')).toContainText('راجعه');
  await doctor.getByRole('button', { name: 'خيارات وارفارين' }).click();
  await doctor.getByRole('menuitem', { name: 'لم يعد قائمًا…' }).click();
  const dialog = doctor.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^السبب/ }).fill('أُوقف الدواء');
  await look(doctor, 'a07-history-end');
  await dialog.getByRole('button', { name: 'أنهِ البند' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(doctor.getByTestId('history-medication')).toContainText('أُوقف الدواء');
  await expect(chips(doctor)).not.toContainText('وارفارين');
  await lookAtAll(doctor, 'history');
  const kept = await expectCall<PatientHistory>(
    doctor,
    200,
    'GET',
    `/clinical/patients/${patient().id}/history`,
  );
  expect(kept.items.map((item) => item.ended === null)).toEqual([true, false]);
});

test('(3) the receptionist sees the data and nothing clinical', async () => {
  const asked: string[] = [];
  reception.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/clinical')) asked.push(pathname);
  });
  await open(reception);
  await expect(reception.getByRole('tab', { name: 'البيانات' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await lookAtAll(reception, 'chart-data');
  await reception.getByRole('tab', { name: 'السجل السريري' }).click();
  await expect(reception.getByTestId('record-denied')).toContainText(
    'السجل السريري للطبيب والمساعدة',
  );
  await expect(reception.locator('body')).not.toContainText('بنسلين');
  await expect(reception.locator('body')).not.toContainText(DIAGNOSIS);
  await lookAtAll(reception, 'chart-denied');
  expect(asked).toEqual([]);

  // The owner, whose clinical reading is off until they turn it on.
  await open(owner, '?tab=clinical');
  await expect(owner.getByTestId('record-denied')).toContainText('السجل السريري مغلق للمالك');
  await look(owner, 'a07-chart-owner-off');
});
