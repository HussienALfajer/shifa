// Slice A-07-14: «إرفاق ملف», the gallery, the viewer and an expense's photo on clinic web against the
// built API, a real database and a real Garage (spec A-07 criteria 2, 22, 24, 25, 53, 54, 57 as seen on
// screen). The twenty-first seeded clinic holds the A-05 world. (1) reception attaches a report and a
// photographed sheet; the line is cut in the middle, the files wait on the device and go on from
// where they were, and reception sees them by name alone; (2) the doctor attaches one on the visit
// and reads all three, enlarges a picture and turns a PDF's page; (3) the doctor hides one, takes it
// back, hides it again, and the owner restores it; (4) reception records an expense with its
// receipt and opens it. In order (the links are one-time). Every screen looked at is axe clean in
// light and dark, at the drawings' three widths. Papers are drawn by the journey, of nobody.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { BillingSettings, MemberList, TotpEnrolStart, Visit } from '@shifa/contracts';
import type { A04Member } from '../scripts/seed-a04.ts';
import { type A05World, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { drawPicture, type Paper, writePdf } from '../support/papers.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-المرفقات';
const MB = 1024 * 1024;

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
const files = async (page: Page) => {
  await page.goto(`${urls().clinic}/patients/${patient().id}?tab=files`);
  return page.getByTestId('files-panel');
};
const dialog = (page: Page) => page.getByRole('dialog');
const viewer = (page: Page) => page.getByTestId('file-viewer');
const choose = (page: Page, papers: Paper[]) =>
  dialog(page).locator('input[type="file"][aria-label="اختيار ملف"]').setInputFiles(papers);
const option = async (page: Page, field: RegExp | string, name: string) => {
  await dialog(page).last().getByRole('combobox', { name: field }).click();
  await page.getByRole('option', { name, exact: true }).click();
};

test.beforeAll(async ({ browser }) => {
  const newPage = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    return context.newPage();
  };
  [owner, doctor, reception] = [await newPage(), await newPage(), await newPage()];
  const clinic = seeded().clinics[20]?.owner;
  if (!clinic) throw new Error('the twenty-first seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  // OD-180 (A-05-13): the owner's reception writes come from a registered device.
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, (member) => activate(doctor, member), 2026_12_26);
  await activate(reception, world.receptionist);
  await registerDevice(reception, 'استقبال المرفقات');
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) reception attaches over a line that is cut, and the files go on', async () => {
  const panel = await files(reception);
  await expect(panel).toContainText('لا ملفات بعد');
  await lookAtAll(reception, 'files-empty');
  await panel.getByRole('button', { name: 'إرفاق ملف' }).click();
  const report = writePdf('report-2026.pdf', 3, 3 * MB);
  const sheet = await drawPicture(reception, 'sheet.jpg', '#5b7f95');
  await choose(reception, [report, sheet, { ...sheet, name: 'IMG_1.heic', buffer: HEIC }]);
  await expect(dialog(reception)).toContainText('احفظها JPEG');
  const go = dialog(reception).getByRole('button', { name: 'ارفع ملفين' });
  await expect(go).toBeEnabled();
  await lookAtAll(reception, 'attach');

  // The second piece of the report never leaves: the line is gone.
  const sent: string[] = [];
  await reception.route('**/api/files/uploads/*/chunks/*', async (route) => {
    const piece = new URL(route.request().url()).pathname.split('/uploads/')[1] ?? '';
    if (sent.length === 1) {
      await reception.context().setOffline(true);
      await route.abort('internetdisconnected');
      return;
    }
    sent.push(piece);
    await route.continue();
  });
  await go.click();
  await expect(dialog(reception)).toContainText('في الطابور على هذا الجهاز');
  await lookAtAll(reception, 'attach-offline');
  await dialog(reception).getByRole('button', { name: 'إغلاق' }).last().click();
  await expect(reception.getByRole('button', { name: /ملفان في الطابور/ })).toBeVisible();
  await look(reception, 'a07-attach-tray');

  await reception.unroute('**/api/files/uploads/*/chunks/*');
  reception.on('request', (request) => {
    const piece = new URL(request.url()).pathname.split('/uploads/')[1];
    if (request.method() === 'PUT' && piece !== undefined) sent.push(piece);
  });
  await reception.context().setOffline(false);
  const done = `رُفع ملفان إلى ملف ${patient().displayName}`;
  await expect(reception.getByText(done, { exact: true })).toBeVisible({ timeout: 30_000 });
  // No piece went twice.
  expect(new Set(sent).size).toBe(sent.length);
  expect(sent.length).toBeGreaterThanOrEqual(4);

  await expect(panel).toContainText('الملفات · 2');
  await expect(panel).toContainText('لا ترى محتوى الملفات بعد رفعها');
  await expect(panel).toContainText('report-2026.pdf');
  await lookAtAll(reception, 'files-reception');
  await panel.getByRole('button', { name: /report-2026/ }).click();
  await expect(reception.getByTestId('file-details')).toContainText('report-2026.pdf');
  await look(reception, 'a07-file-details');
});

test('(2) the doctor attaches on the visit and reads them all', async () => {
  const visit = await expectCall<Visit>(doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: patient().id,
    visitTypeId: world.type.id,
    branchId: world.branchId,
  });
  await doctor.goto(`${urls().clinic}/visits/${visit.id}`);
  const card = doctor.getByTestId('visit-files');
  await card.getByRole('button', { name: 'إرفاق ملف' }).click();
  await expect(dialog(doctor)).toContainText('هذه الزيارة');
  await option(doctor, /^النوع/, 'صورة شعاعية');
  await choose(doctor, [await drawPicture(doctor, 'film.jpg', '#30343a')]);
  await dialog(doctor).getByRole('button', { name: 'ارفع الملف' }).click();
  await expect(card).toContainText('film.jpg', { timeout: 30_000 });
  await expect(dialog(doctor)).toHaveCount(0);
  await lookAtAll(doctor, 'visit-files');
  await card.getByRole('button', { name: 'عرض' }).click();
  await expect(viewer(doctor)).toContainText('هذه الزيارة');
  await expect(viewer(doctor).getByRole('img', { name: 'صورة الملف' })).toBeVisible();
  await doctor.getByRole('button', { name: 'إغلاق العارض' }).click();

  const panel = await files(doctor);
  await expect(panel).toContainText('الملفات · 3');
  // Garage's own thumbnails, asked for as the cards come near.
  await expect(panel.locator('li img')).toHaveCount(2);
  await lookAtAll(doctor, 'files');
  await panel.getByRole('button', { name: /صورة شعاعية/ }).click();
  await expect(viewer(doctor)).toContainText('1 من 3');
  await expect(viewer(doctor).getByRole('img', { name: 'صورة الملف' })).toBeVisible();
  await lookAtAll(doctor, 'viewer');
  await viewer(doctor).getByRole('button', { name: 'تكبير' }).click();
  await look(doctor, 'a07-viewer-zoomed');

  // The report: through the browser's own reader, or beside the page where it has none.
  for (let i = 0; i < 2; i += 1) {
    if (await viewer(doctor).getByText('report-2026.pdf').isVisible()) break;
    await viewer(doctor).getByRole('button', { name: 'الملف التالي' }).click();
  }
  await expect(viewer(doctor)).toContainText('report-2026.pdf');
  await expect(viewer(doctor).getByText('افتح في نافذة جديدة')).toBeVisible();
  await look(doctor, 'a07-viewer-pdf');
  await doctor.keyboard.press('Escape');
  await expect(dialog(doctor)).toHaveCount(0);
});

test('(3) attached by mistake: hidden, taken back, and restored by the owner', async () => {
  const panel = doctor.getByTestId('files-panel');
  const hide = async () => {
    await panel.getByRole('button', { name: /صورة شعاعية/ }).click();
    await viewer(doctor).getByRole('button', { name: 'أُرفق خطأً…' }).click();
    await dialog(doctor).last().getByRole('radio', { name: 'ورقة مريض آخر' }).click();
  };
  await hide();
  await lookAtAll(doctor, 'file-hide');
  await dialog(doctor).last().getByRole('button', { name: 'أخفِه' }).click();
  await expect(panel).toContainText('الملفات · 2');
  await doctor.getByRole('button', { name: 'تراجع' }).click();
  await expect(panel).toContainText('الملفات · 3');
  await hide();
  await dialog(doctor).last().getByRole('button', { name: 'أخفِه' }).click();
  await expect(panel).toContainText('الملفات · 2');

  // The owner reads clinical content once they switch it on for themselves (OD-106).
  const { members } = await expectCall<MemberList>(owner, 200, 'GET', '/team/members');
  const self = members.find((m) => m.isSelf);
  await expectCall(owner, 200, 'PATCH', `/team/members/${self?.id ?? ''}`, {
    permissions: [{ key: 'clinical.notes.view', granted: true }],
  });
  const all = await files(owner);
  await expect(all).toContainText('الملفات · 2');
  await all.getByRole('radio', { name: /^مع المخفية/ }).click();
  await expect(all).toContainText('«ورقة مريض آخر»');
  await lookAtAll(owner, 'files-hidden');
  await all.getByRole('button', { name: /ورقة مريض آخر/ }).click();
  await expect(viewer(owner)).toContainText('مخفي: أُرفق خطأً');
  await look(owner, 'a07-viewer-hidden');
  await viewer(owner).getByRole('button', { name: 'أعِده' }).click();
  await expect(owner.getByText('عاد الملف', { exact: true })).toBeVisible();
  // The doctor's open list hears of it on the chart's own channel.
  await expect(panel).toContainText('الملفات · 3', { timeout: 15_000 });
});

test('(4) an expense with its receipt', async () => {
  const settings = await expectCall<BillingSettings>(owner, 200, 'GET', '/billing/settings');
  await expectCall(owner, 200, 'PUT', '/billing/settings', {
    expectVersion: settings.version,
    cashUnits: [
      { currency: 'SYP', unit: '10' },
      { currency: 'TRY', unit: '1' },
      { currency: 'USD', unit: '1' },
    ],
    expenseCategories: [{ label: 'قرطاسية', archived: false }],
  });
  await reception.setViewportSize({ width: 1280, height: 900 });
  await reception.goto(`${urls().clinic}/billing/drawer`);
  await reception.getByRole('button', { name: 'فتح صندوقي' }).click();
  await dialog(reception).getByLabel('ليرة تركية', { exact: true }).fill('500');
  await dialog(reception).getByRole('button', { name: 'فتح الصندوق' }).click();
  await expect(dialog(reception)).toHaveCount(0);

  await reception.getByRole('button', { name: 'مصروف', exact: true }).click();
  await option(reception, 'العملة', 'ليرة تركية');
  await dialog(reception).getByLabel('المبلغ', { exact: true }).fill('20');
  await option(reception, 'الفئة', 'قرطاسية');
  await choose(reception, [await drawPicture(reception, 'receipt.jpg', '#8a6f4d')]);
  await expect(dialog(reception)).toContainText('رُفع');
  await lookAtAll(reception, 'expense-photo');
  await dialog(reception).getByRole('button', { name: 'حفظ المصروف' }).click();
  await expect(dialog(reception)).toHaveCount(0);
  await reception.getByRole('button', { name: /الإيصال/ }).click();
  await expect(dialog(reception).getByRole('img', { name: 'صورة الإيصال' })).toBeVisible();
  await look(reception, 'a07-expense-receipt');
});

/** What an iPhone keeps when it is not asked for JPEG: the head of a HEIC file. */
const HEIC = Buffer.concat([
  Buffer.from([0, 0, 0, 24]),
  Buffer.from('ftypheic', 'latin1'),
  Buffer.alloc(64),
]);
