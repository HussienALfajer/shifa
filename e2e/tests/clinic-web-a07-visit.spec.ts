// Slice A-07-11: «الزيارة», «الملاحق» and «عباراتي» on clinic web against the built API, a real
// database and Centrifugo (spec A-07 criteria 1, 7, 19, 20, 30, 31, 34, 62 as seen on screen). The
// eighteenth seeded clinic holds the A-05 world and a second doctor. (1) the doctor's «التالي»
// opens the visit, the note takes a phrase and the last visit's text, a colleague's vitals arrive
// by themselves, a conflict with another device keeps both, and the visit is signed; (2) the second
// doctor adds an addendum, seen by the first within 2 s; (3) «التالي» from the visit opens the next
// patient's; (4) «عباراتي» and a visit without an appointment. The journeys share this file and run
// in order (the links are one-time). Every screen looked at is axe clean in light and dark, at the
// drawings' three widths.
import {
  type BrowserContext,
  devices,
  expect,
  type Page,
  type Route,
  test,
} from '@playwright/test';
import type { DoctorPhrase, QueueToday, TotpEnrolStart, Visit } from '@shifa/contracts';
import type { A04Member } from '../scripts/seed-a04.ts';
import { type A05World, addMember, command, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الزيارة';
/** A change seen on the other browser: the realtime signal and the refetch. */
const LIVE_MS = 2_000;
const EXAMINATION = 'البلعوم محتقن دون نضح. الصدر صافٍ.';
const FLUIDS = 'سوائل دافئة وراحة.';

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
let second: Page;
let colleague: A04Member;
let world: A05World;
/** The first patient's visit of today. */
let visitId = '';

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

async function activate(page: Page, member: A04Member) {
  await page.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(page, new URL(member.link).hash.slice(1), PASSWORD);
}

/** Writes sections as the doctor's own save does. */
const write = (page: Page, id: string, sections: Record<string, string>, baseVersion = 0) =>
  expectCall(page, 200, 'PUT', `/clinical/visits/${id}/note`, {
    ...command(),
    sections: Object.entries(sections).map(([linkId, text]) => ({ linkId, text, baseVersion })),
  });

/** The three widths of the drawings. */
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

const section = (page: Page, name: string) =>
  page.getByRole('group', { name: new RegExp(`^${name}`) });
const saved = (page: Page) => expect(page.getByTestId('save-state')).toContainText('محفوظ');

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    return context.newPage();
  };
  [owner, doctor, second] = [await open(), await open(), await open()];
  const clinic = seeded().clinics[17]?.owner;
  if (!clinic) throw new Error('the eighteenth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  // OD-180 (A-05-13): the owner's reception writes come from a registered device.
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, (member) => activate(doctor, member), 2026_12_23);
  colleague = await addMember(owner, 'doctor', null);
  await activate(second, colleague);
  await enrol(doctor);
  await enrol(second);

  // The first patient's chart: an earlier signed visit, an allergy and a phrase of the doctor's.
  const [patient] = world.charts;
  if (!patient) throw new Error('no chart');
  const before = await expectCall<Visit>(doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: patient.id,
    visitTypeId: world.type.id,
    branchId: world.branchId,
  });
  await write(doctor, before.id, {
    chief_complaint: 'ألم في الحلق منذ يومين.',
    examination: EXAMINATION,
  });
  const read = await expectCall<Visit>(doctor, 200, 'GET', `/clinical/visits/${before.id}`);
  await expectCall(doctor, 200, 'POST', `/clinical/visits/${before.id}/sign`, {
    expectVersion: read.version,
    expectServices: read.servicesVersion,
  });
  await expectCall(doctor, 200, 'POST', `/clinical/patients/${patient.id}/history`, {
    type: 'allergy',
    agent: 'بنسلين',
    reaction: 'طفح',
    severity: 'severe',
    flagged: true,
  });
  await expectCall<DoctorPhrase>(doctor, 200, 'POST', '/me/phrases', {
    linkId: 'plan',
    label: null,
    text: FLUIDS,
  });
  await expectCall<DoctorPhrase>(doctor, 200, 'POST', '/me/phrases', {
    linkId: 'plan',
    label: 'قياس الضغط',
    text: 'إعادة قياس الضغط بعد أسبوعين.',
  });
  for (const booking of world.bookings.slice(0, 3)) {
    await expectCall(owner, 200, 'POST', `/appointments/${booking.id}/arrive`, command());
  }
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the doctor writes the visit «التالي» opened and signs it', async () => {
  await doctor.goto(`${urls().clinic}/queue/mine`);
  await doctor.getByRole('button', { name: /^التالي: \d+/ }).click();
  await doctor.getByTestId('my-queue-visit').click();
  await expect(doctor.getByTestId('visit')).toHaveAttribute('data-state', 'draft');
  visitId = new URL(doctor.url()).pathname.split('/').at(-1) ?? '';
  const name = world.bookings[0]?.patient.displayName ?? '';
  await expect(doctor.getByRole('heading', { level: 1 })).toContainText(name);
  await expect(doctor.getByRole('list', { name: 'تنبيهات المريض' })).toContainText('بنسلين');

  // An empty visit is not signed.
  await doctor.getByRole('button', { name: 'توقيع' }).click();
  await expect(doctor.getByTestId('sign-problem')).toBeVisible();
  await lookAtAll(doctor, 'visit-refused');

  await section(doctor, 'الشكوى الرئيسية')
    .getByRole('textbox')
    .fill('ألم في الحلق وحرارة منذ يومين.');
  await section(doctor, 'الخطة').getByRole('button', { name: FLUIDS }).click();
  await expect(section(doctor, 'الخطة').getByRole('textbox')).toHaveValue(FLUIDS);
  await section(doctor, 'الفحص').getByRole('button', { name: 'نفس الزيارة السابقة' }).click();
  await expect(section(doctor, 'الفحص').getByRole('textbox')).toHaveValue(EXAMINATION);
  await expect(section(doctor, 'الفحص')).toContainText('منسوخ من زيارة');
  await saved(doctor);

  // Measured meanwhile on another screen: it arrives by itself.
  await expectCall(second, 200, 'POST', '/clinical/vitals', {
    ...command(),
    patientId: world.bookings[0]?.patient.id,
    visitId,
    takenAt: new Date().toISOString(),
    values: { systolic: '148', diastolic: '92', pulse: '88', temperature: '37.9', weight: '64' },
  });
  await expect(doctor.getByTestId('visit')).toContainText('148', { timeout: LIVE_MS });
  await expect(section(doctor, 'الفحص').getByRole('textbox')).toHaveValue(EXAMINATION);
  await expectCall(doctor, 200, 'POST', `/clinical/visits/${visitId}/diagnoses`, {
    ...command(),
    kind: 'free_text',
    text: 'التهاب بلعوم حاد',
    certainty: 'provisional',
  });
  await expect(doctor.getByTestId('visit-diagnoses')).toContainText('التهاب بلعوم حاد');
  await lookAtAll(doctor, 'visit-draft');

  await doctor.getByRole('button', { name: 'عباراتي', exact: true }).click();
  await expect(doctor.getByRole('menuitem', { name: 'إدارة عباراتي…' })).toBeVisible();
  await look(doctor, 'a07-visit-phrases-menu');
  await doctor.keyboard.press('Escape');

  // The same section saved on the doctor's other device while this one is typed in.
  const text = section(doctor, 'التقييم').getByRole('textbox');
  const tablet = await doctor.context().newPage();
  await tablet.goto(`${urls().clinic}/account`);
  const hold = async (route: Route) => {
    await write(tablet, visitId, { assessment: 'فيروسي على الأرجح.' });
    await route.continue();
  };
  await doctor.route('**/note', hold, { times: 1 });
  await text.fill('التهاب فيروسي، لا علامات جرثومية.');
  await expect(doctor.getByTestId('visit-conflict')).toBeVisible();
  await tablet.close();
  await lookAtAll(doctor, 'visit-conflict');
  await doctor.getByRole('button', { name: 'أبقِ نصّي في «التقييم»' }).click();
  await saved(doctor);
  await expect(text).toHaveValue('التهاب فيروسي، لا علامات جرثومية.');

  await doctor.getByRole('button', { name: 'توقيع' }).click();
  const ask = doctor.getByRole('alertdialog');
  await expect(ask).toContainText('التهاب بلعوم حاد');
  await expect(ask).toContainText('راجع النص المنسوخ');
  await look(doctor, 'a07-visit-sign');
  await ask.getByRole('button', { name: 'وقّع الزيارة' }).click();
  await expect(doctor.getByText('وُقّعت الزيارة', { exact: true })).toBeVisible();
  await expect(doctor.getByTestId('visit')).toHaveAttribute('data-state', 'signed');
  await expect(doctor.getByRole('textbox')).toHaveCount(0);
});

test('(2) a second doctor’s addendum reaches the first within 2 s', async () => {
  await second.goto(`${urls().clinic}/visits/${visitId}`);
  await expect(second.getByTestId('visit')).toHaveAttribute('data-state', 'signed');
  await second.getByRole('button', { name: 'إضافة ملحق' }).click();
  const dialog = second.getByRole('dialog');
  await dialog.getByRole('radio', { name: /^تصحيح/ }).click();
  await dialog.getByRole('combobox', { name: /^على قسم/ }).click();
  await second.getByRole('option', { name: 'الشكوى الرئيسية' }).click();
  await dialog.getByRole('textbox', { name: /^نص الملحق/ }).fill('مدة الأعراض ثلاثة أيام.');
  await lookAtAll(second, 'addendum');
  await dialog.getByRole('button', { name: 'أضِف الملحق' }).click();
  await expect(second.getByTestId('visit-addenda')).toContainText('مدة الأعراض ثلاثة أيام.');
  await expect(doctor.getByTestId('visit-addenda')).toContainText(colleague.name, {
    timeout: LIVE_MS,
  });
  await expect(doctor.getByTestId('visit-note')).toContainText('عليه ملحق: تصحيح');
  await lookAtAll(second, 'visit-signed');
});

test('(3) «التالي» from the visit saves and opens the next patient’s', async () => {
  const next = doctor.getByRole('button', { name: /^التالي: \d+/ });
  await next.click();
  // Entered under a minute ago: asked once (I20).
  const quick = doctor.getByRole('alertdialog');
  await expect(quick).toBeVisible();
  await quick.getByRole('button').last().click();
  const name = world.bookings[1]?.patient.displayName ?? '';
  await expect(doctor.getByRole('heading', { level: 1 })).toContainText(name);
  expect(doctor.url()).not.toContain(visitId);

  // Typed and left at once: saved on the way, and read by the colleague without a field.
  await section(doctor, 'الشكوى الرئيسية').getByRole('textbox').fill('سعال منذ أسبوع.');
  const draft = new URL(doctor.url()).pathname;
  await doctor.getByRole('link', { name: 'دوري' }).first().click();
  await expect(doctor.getByRole('heading', { name: 'دوري', level: 1 })).toBeVisible();
  await second.goto(`${urls().clinic}${draft}`);
  await expect(second.getByTestId('visit-note')).toContainText('سعال منذ أسبوع.');
  await expect(second.getByRole('textbox')).toHaveCount(0);
  await lookAtAll(second, 'visit-other-doctor');
  const day = await expectCall<QueueToday>(
    owner,
    200,
    'GET',
    `/queue/today?branchId=${world.branchId}`,
  );
  expect(day.cards.some((c) => c.inRoom?.patient.displayName === name)).toBe(true);
});

test('(4) «عباراتي», and a visit without an appointment', async () => {
  await doctor.goto(`${urls().clinic}/account`);
  await doctor.getByRole('link', { name: 'إدارة عباراتي' }).click();
  await expect(doctor.getByRole('heading', { name: 'عباراتي', level: 1 })).toBeVisible();
  await look(doctor, 'a07-phrases-empty');
  await doctor.getByRole('tab', { name: /^الخطة/ }).click();
  const plan = doctor.getByRole('region', { name: /^الخطة · عباراتي/ });
  await expect(plan).toContainText(FLUIDS);
  await expect(plan).toContainText('استُعملت مرة واحدة');
  await lookAtAll(doctor, 'phrases');
  await doctor.getByRole('button', { name: 'أعلى: قياس الضغط' }).click();
  await expect(plan.getByRole('listitem').first()).toContainText('قياس الضغط');
  await doctor.getByRole('button', { name: 'خيارات: قياس الضغط' }).click();
  await doctor.getByRole('menuitem', { name: 'حذف' }).click();
  await doctor.getByRole('alertdialog').getByRole('button', { name: 'احذف العبارة' }).click();
  await expect(plan.getByRole('listitem')).toHaveCount(1);
  await doctor.getByRole('button', { name: 'تراجع' }).click();
  await expect(plan.getByRole('listitem')).toHaveCount(2);
  await doctor.getByRole('button', { name: 'عبارة جديدة' }).click();
  await expect(doctor.getByRole('button', { name: 'احفظ في عباراتي' })).toBeVisible();
  await look(doctor, 'a07-phrases-new');

  const chart = world.charts[0];
  await doctor.goto(`${urls().clinic}/patients/${chart?.id ?? ''}`);
  await doctor.getByRole('button', { name: 'زيارة بدون موعد' }).click();
  const dialog = doctor.getByRole('dialog');
  await dialog.getByRole('combobox', { name: /^نوع الزيارة/ }).click();
  await doctor.getByRole('option', { name: world.type.name }).click();
  await look(doctor, 'a07-walk-in');
  await dialog.getByRole('button', { name: 'افتح الزيارة' }).click();
  await expect(doctor.getByTestId('visit')).toHaveAttribute('data-state', 'draft');
  await expect(doctor.getByTestId('visit')).toContainText('زيارة بدون موعد');
});
