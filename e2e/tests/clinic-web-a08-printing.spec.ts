// Slice A-08-08: what a clinic prints as, on clinic web against the built API, a real database and
// file storage (spec A-08 criteria 26–32, 35, 36, 51–53 as seen on screen). The twenty-fourth
// seeded clinic holds the A-05 world. (1) the owner gives a logo and a footer, and the sample
// changes with them; (2) the doctor's signature, cleaned of its paper, is on their own sample;
// (3) a prescription issued without printing reaches reception's «أوراق اليوم» by itself, is
// printed there with nothing of its drugs on the screen, and is taken back once cancelled; an
// empty sheet is printed for a day without a connection; (4) lines typed without a connection stay
// sealed on the device, survive a lost page and are checked once it is back; (5) a sign-out that
// deletes them leaves no draft on the device. In order (the links are one-time). Every screen
// looked at is axe clean in light and dark, at the drawings' three widths.
import {
  type BrowserContext,
  devices,
  expect,
  type Locator,
  type Page,
  test,
} from '@playwright/test';
import type { PrescriptionPage, TotpEnrolStart, Visit } from '@shifa/contracts';
import type { A04Member } from '../scripts/seed-a04.ts';
import { type A05World, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { drawMark } from '../support/papers.ts';
import { catchPrints, printed } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الطباعة';
const DRUG = 'مرهم التجربة';
const FOOTER = 'الدوام من السبت إلى الخميس';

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

/** The paper a preview shows, as text. */
const paperIn = (place: Locator) =>
  place
    .locator('iframe')
    .first()
    .evaluate((frame) => (frame as HTMLIFrameElement).srcdoc);
const sample = (page: Page) => page.getByRole('region', { name: 'مثال الورقة' });
const pick = (page: Page, label: string) =>
  page.locator(`input[type="file"][aria-label="${label}"]`);
const lastPrint = (page: Page) => page.evaluate(() => window.__shifaPrints?.at(-1) ?? '');

const drugs = () => doctor.getByTestId('rx-drugs');
const lines = () => drugs().locator('[data-line]');
const editor = () => doctor.getByTestId('line-editor');
const saveState = () => doctor.getByTestId('save-state');
const rxPath = () => new URL(doctor.url()).pathname;

async function addFree(name: string) {
  await drugs().getByRole('combobox', { name: 'أضف دواء' }).fill(name);
  await doctor.getByRole('option', { name: /نصًا حرًا/ }).click();
  await editor().getByRole('textbox', { name: 'كما ستُطبع' }).fill('مرتين يوميًا');
  await editor().getByRole('button', { name: 'تم', exact: true }).click();
}
async function begin() {
  await doctor.goto(`${urls().clinic}/visits/${visitId}`);
  await doctor
    .getByTestId('visit-prescriptions')
    .getByRole('button', { name: 'وصفة جديدة' })
    .click();
  await expect(drugs()).toContainText('لا أدوية بعد');
}

/** The rows the device keeps, as one could read them off the disk. */
const onDisk = (page: Page) =>
  page.evaluate(async () => {
    const texts: string[] = [];
    for (const { name } of await indexedDB.databases()) {
      if (!name?.startsWith('shifa-drafts:')) continue;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const asked = indexedDB.open(name);
        asked.onsuccess = () => {
          resolve(asked.result);
        };
        asked.onerror = () => {
          reject(new Error('not opened'));
        };
      });
      const rows = await new Promise<unknown[]>((resolve, reject) => {
        const asked = db.transaction('writes').objectStore('writes').getAll();
        asked.onsuccess = () => {
          resolve(asked.result);
        };
        asked.onerror = () => {
          reject(new Error('not read'));
        };
      });
      db.close();
      for (const row of rows) {
        const { box, ...open } = row as { box: Record<string, unknown> };
        const bytes = Object.values(box).map((v) =>
          v instanceof ArrayBuffer || ArrayBuffer.isView(v)
            ? new TextDecoder().decode(v)
            : String(v),
        );
        texts.push([JSON.stringify(open), ...bytes].join(' '));
      }
    }
    return texts;
  });

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    context.setDefaultTimeout(20_000);
    return context.newPage();
  };
  [owner, doctor, reception] = [await open(), await open(), await open()];
  const clinic = seeded().clinics[23]?.owner;
  if (!clinic) throw new Error('the twenty-fourth seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  // OD-180 (A-05-13): the owner's reception writes come from a registered device.
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, (member) => activate(doctor, member), 2026_12_30);
  await activate(reception, world.receptionist);
  const visit = await expectCall<Visit>(doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: world.charts[0]?.id,
    visitTypeId: world.type.id,
    branchId: world.branchId,
  });
  visitId = visit.id;
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the owner’s logo and words are on the sample, then on what is issued', async () => {
  await owner.goto(`${urls().clinic}/settings/print`);
  await expect(
    owner.getByRole('heading', { name: 'هوية العيادة والطباعة', level: 1 }),
  ).toBeVisible();
  await expect(owner.getByText('تستطيع الطباعة من الآن')).toBeVisible();
  expect(await paperIn(sample(owner))).not.toContain('data:image/');
  await lookAtAll(owner, 'branding-first');

  await pick(owner, 'الشعار').setInputFiles(await drawMark(owner, 'logo.png', 'logo'));
  await expect.poll(() => paperIn(sample(owner))).toContain('data:image/');
  await owner.getByRole('textbox', { name: 'نص أسفل الورقة' }).fill(FOOTER);
  await expect.poll(() => paperIn(sample(owner))).toContain(FOOTER);
  await lookAtAll(owner, 'branding-ready');

  await owner.getByRole('button', { name: 'أوراق التقارير' }).click();
  await expect.poll(() => paperIn(sample(owner))).toContain('أول يوم بعد الإجازة');
  await lookAtAll(owner, 'branding-report');
  await owner.getByRole('button', { name: 'ورقة الوصفة' }).click();
  await owner.getByRole('radio', { name: 'ورقي مطبوع مسبقًا' }).click();
  await expect(owner.getByLabel(/^اترك أعلى الورقة/)).toBeVisible();
  await lookAtAll(owner, 'branding-paper');
  await owner.getByRole('radio', { name: 'تُطبع من النظام' }).click();
  await owner.getByRole('button', { name: 'الفروع' }).click();
  await lookAtAll(owner, 'branding-branches');

  await owner.getByTestId('save-bar').getByRole('button', { name: 'احفظ' }).click();
  await expect(owner.getByTestId('save-bar')).toHaveCount(0);
  await owner.reload();
  await expect(owner.getByRole('button', { name: /^بدّله/ })).toBeVisible();
  await expect.poll(() => paperIn(sample(owner))).toContain('data:image/');
});

test('(2) the doctor’s signature is cleaned of its paper, and is theirs to begin with', async () => {
  await doctor.goto(`${urls().clinic}/account/print`);
  await expect(doctor.getByRole('heading', { name: 'طباعتي', level: 1 })).toBeVisible();
  await doctor.getByRole('textbox', { name: 'الاختصاص المطبوع' }).fill('طب الأسرة');
  await pick(doctor, 'صورة التوقيع').setInputFiles(await drawMark(doctor, 'signature.png', 'ink'));
  await expect(doctor.getByText('نظّفنا الصورة')).toBeVisible();
  await lookAtAll(doctor, 'my-print-cleaned');
  await doctor.getByRole('radio', { name: 'توقيع وختم بالصورة' }).click();
  await doctor.getByTestId('save-bar').getByRole('button', { name: 'احفظ' }).click();
  await expect(doctor.getByText('تسري على ما تصدره من الآن')).toBeVisible();
  await expect.poll(() => paperIn(sample(doctor))).toContain('data:image/');
  await lookAtAll(doctor, 'my-print');
});

test('(3) reception prints what was issued, and takes back what was cancelled', async () => {
  // Off for reception until the owner allows it (OD-261).
  const papers = reception
    .getByRole('navigation', { name: 'القائمة الرئيسية' })
    .getByRole('link', { name: 'أوراق اليوم' });
  await reception.goto(urls().clinic);
  await expect(reception.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(papers).toHaveCount(0);
  await expectCall(owner, 200, 'PATCH', `/team/members/${world.receptionist.id}`, {
    permissions: [{ key: 'clinical.documents.print', granted: true }],
  });
  await reception.reload();
  await papers.click();
  await expect(reception.getByRole('heading', { name: 'أوراق اليوم', level: 1 })).toBeVisible();
  await expect(reception.getByText('لا أوراق بعد')).toBeVisible();
  await lookAtAll(reception, 'papers-none');

  await begin();
  await addFree(DRUG);
  await expect(saveState()).toHaveAttribute('data-state', 'saved', { timeout: 15_000 });
  await doctor.getByTestId('rx-bar').getByRole('button', { name: 'معاينة وإصدار' }).click();
  const issue = doctor.getByRole('dialog').filter({ has: doctor.getByTestId('issue-dialog') });
  await expect(issue.getByTestId('paper')).toHaveAttribute('data-ready', 'true', {
    timeout: 20_000,
  });
  await issue.getByRole('button', { name: 'إصدار فقط' }).click();
  await expect(doctor.getByTestId('issued')).toContainText('لم تُطبع بعد');
  await issue.getByRole('button', { name: 'أنهِ', exact: true }).click();

  // It comes by itself, and says nothing of what it holds.
  const row = reception.getByTestId('paper-row');
  await expect(row).toContainText('لم تُطبع', { timeout: 20_000 });
  await expect(reception.locator('body')).not.toContainText(DRUG);
  await lookAtAll(reception, 'papers');
  await catchPrints(reception);
  await printed(reception, () => row.getByRole('button', { name: /^اطبع: وصفة/ }).click());
  const paper = await lastPrint(reception);
  expect(paper).toContain(DRUG);
  expect(paper).toContain(FOOTER);
  expect(paper).toContain('data:image/');
  await expect(row).toContainText('هل خرجت؟');
  await lookAtAll(reception, 'papers-out');
  await row.getByRole('button', { name: /^نعم/ }).click();
  await expect(row).not.toContainText('هل خرجت؟');

  const card = doctor.getByTestId('visit-prescriptions');
  await card.getByRole('button', { name: /^افتح وصفة/ }).click();
  await doctor.getByTestId('document-viewer').getByRole('button', { name: 'ألغِها' }).click();
  const question = doctor.getByRole('dialog', { name: /^إلغاء الوصفة/ });
  await question.getByRole('button', { name: 'خطأ في الجرعة' }).click();
  await question.getByRole('button', { name: 'ألغِ فقط', exact: true }).click();
  await expect(doctor.getByTestId('document-cancelled')).toContainText('أُلغيت الآن');
  await expect(reception.getByText('أُلغيت بعد طباعتها', { exact: false })).toBeVisible({
    timeout: 20_000,
  });
  await lookAtAll(reception, 'papers-take-back');
  await row.getByRole('button', { name: /^استُردّت/ }).click();
  await expect(row).toContainText('استُردّت الورقة');

  await reception.getByRole('button', { name: 'ورقة وصفة فارغة' }).click();
  const blank = reception.getByRole('dialog');
  await expect.poll(() => paperIn(blank)).toContain(FOOTER);
  await lookAtAll(reception, 'blank-sheet');
  await reception.context().setOffline(true);
  await printed(reception, () => blank.getByRole('button', { name: 'اطبع', exact: true }).click());
  await reception.context().setOffline(false);
  const empty = await lastPrint(reception);
  expect(empty).toContain(FOOTER);
  expect(empty).not.toContain(DRUG);
});

test('(4) lines typed without a connection stay here, survive a lost page and are checked', async () => {
  await begin();
  const path = rxPath();
  await expect(saveState()).toBeVisible();
  // The device's own check is loaded with the page.
  await doctor.waitForLoadState('networkidle');
  await doctor.context().setOffline(true);
  await expect(doctor.getByText('تُحفظ على هذا الجهاز وتُرسل وحدها')).toBeVisible();
  await addFree(DRUG);
  await expect(saveState()).toContainText('محفوظة على الجهاز');
  await expect(doctor.getByTestId('rx-checks')).toContainText('على تنبيهات حُمّلت');
  await expect(doctor.getByTestId('rx-bar')).toContainText('الإصدار يحتاج اتصالًا.');
  await lookAtAll(doctor, 'rx-offline');
  await expect.poll(async () => (await onDisk(doctor)).length).toBe(1);
  for (const text of await onDisk(doctor)) expect(text.includes(DRUG)).toBe(false);

  await doctor.close();
  const context = contexts[1];
  if (!context) throw new Error('no context');
  await context.setOffline(false);
  doctor = await context.newPage();
  await doctor.goto(`${urls().clinic}${path}`);
  await expect(lines()).toHaveCount(1);
  await expect(lines()).toContainText(DRUG);
  await expect(saveState()).toHaveAttribute('data-state', 'saved', { timeout: 30_000 });
  await expect(lines()).toContainText('الحساسية: لم تُفحص تلقائيًا');
  await expect.poll(async () => (await onDisk(doctor)).length).toBe(0);
  const { prescription } = await expectCall<PrescriptionPage>(
    doctor,
    200,
    'GET',
    `/clinical/prescriptions/${path.split('/').at(-1) ?? ''}`,
  );
  expect(prescription.lines.map((l) => l.freeText?.name)).toEqual([DRUG]);
});

test('(5) a sign-out names the draft that waits, and leaves none once it is deleted', async () => {
  await doctor.context().setOffline(true);
  await addFree('شراب التجربة');
  await expect.poll(async () => (await onDisk(doctor)).length).toBe(1);
  await doctor.getByRole('button', { name: 'خروج', exact: true }).click();
  const question = doctor.locator('[role="alertdialog"][data-open]');
  await expect(question).toContainText('وصفة لم تُرسل');
  await lookAtAll(doctor, 'rx-sign-out');
  await question.getByRole('button', { name: 'اخرج واحذفها من الجهاز' }).click();
  await expect(question).toContainText('أسطر وصفة');
  await question.getByRole('button', { name: 'احذف واخرج' }).click();
  await expect(doctor).toHaveURL(/\/sign-in/);
  expect(await onDisk(doctor)).toEqual([]);
  await doctor.context().setOffline(false);
});
