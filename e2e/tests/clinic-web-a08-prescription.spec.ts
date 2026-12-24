// Slice A-08-06: a prescription written in a visit on clinic web against the built API and a real
// database (spec A-08 criteria 3–8, 13–16, 38–42, 54 as seen on screen). The twenty-third seeded
// clinic holds the A-05 world and an assistant; the platform's drug list is hidden there, as it is
// before a pharmacist's review. (1) the doctor begins a prescription, writes a drug as free text,
// and records the allergy without leaving it: the line asks for a decision and keeps its reason;
// (2) a drug of the clinic's own is added and dosed in presses, and its dose kept as the usual one;
// (3) the draft saved elsewhere meanwhile waits for a choice, and the assistant reads the result;
// (4) it is issued over its paper, printed as the original, and its drugs copied to a second one;
// (5) the visit is not signed over that draft before it is deleted; (6) after signing, the issued
// one is cancelled and replaced, and the assistant finds both in the chart (criteria 9–12, 21, 25,
// 34–38, 49). In order. Every screen looked at is axe clean in light and dark, at the drawings'
// three widths.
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
import { type A05World, addMember, command, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { catchPrints, printed } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الوصفات';
const PENICILLIN = 'بنسلين ف';
const SYRUP = 'شراب مهدئ';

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
    await look(page, `a08-${name}-${size}`);
  }
}

const drugs = () => doctor.getByTestId('rx-drugs');
const line = (n: number) => drugs().locator(`[data-line="${String(n)}"]`);
const editor = () => doctor.getByTestId('line-editor');
const checks = (page = doctor) => page.getByTestId('rx-checks');
const saved = () =>
  expect(doctor.getByTestId('save-state')).toHaveAttribute('data-state', 'saved', {
    timeout: 15_000,
  });
const card = () => doctor.getByTestId('visit-prescriptions');
const issueBox = () =>
  doctor.getByRole('dialog').filter({ has: doctor.getByTestId('issue-dialog') });
const viewer = (page = doctor) => page.getByTestId('document-viewer');
/** The paper in `place` is laid out: its pages are known. */
const laidOut = (place: Locator) =>
  expect(place.getByTestId('paper')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
/** The first line goes on over the recorded allergy, unless it already did. */
async function decide() {
  const goOn = line(1).getByRole('button', { name: /^أقرّ وأكمل/ });
  await expect(line(1)).toContainText(/أُقِرَّ بالتنبيه|حساسية مسجّلة/);
  if ((await goOn.count()) === 0) return;
  await line(1).getByRole('button', { name: 'الفائدة أكبر من الخطر' }).click();
  await goOn.click();
  await expect(line(1)).toContainText('أُقِرَّ بالتنبيه');
}
const draftId = () => new URL(doctor.url()).pathname.split('/').at(-1) ?? '';

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    return context.newPage();
  };
  [owner, doctor, assistant] = [await open(), await open(), await open()];
  const clinic = seeded().clinics[22]?.owner;
  if (!clinic) throw new Error('the twenty-third seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  // OD-180 (A-05-13): the owner's reception writes come from a registered device.
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, (member) => activate(doctor, member), 2026_12_28);
  await activate(assistant, await addMember(owner, 'assistant', world.branchId));
  const visit = await expectCall<Visit>(doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: world.charts[0]?.id,
    visitTypeId: world.type.id,
    branchId: world.branchId,
  });
  visitId = visit.id;
  await expectCall(doctor, 200, 'PUT', `/clinical/visits/${visitId}/note`, {
    ...command(),
    sections: [
      { linkId: 'chief_complaint', text: 'ألم في الحلق منذ يومين.', baseVersion: 0 },
      { linkId: 'follow_up_advice', text: 'سوائل دافئة وراحة.', baseVersion: 0 },
    ],
  });
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) an allergy recorded from the prescription stops the drug until the doctor decides', async () => {
  await doctor.goto(`${urls().clinic}/visits/${visitId}`);
  const card = doctor.getByTestId('visit-prescriptions');
  await expect(card).toContainText('لا وصفة في هذه الزيارة');
  await card.getByRole('button', { name: 'وصفة جديدة' }).click();
  await expect(drugs()).toContainText('لا أدوية بعد');
  await expect(doctor.getByText('قائمة أدوية شفاء غير مفعّلة بعد')).toBeVisible();
  await lookAtAll(doctor, 'rx-empty');

  const find = drugs().getByRole('combobox', { name: 'أضف دواء' });
  await find.fill(PENICILLIN);
  await expect(drugs()).toContainText('لا دواء بهذا الاسم');
  await lookAtAll(doctor, 'rx-no-hit');
  await doctor.getByRole('option', { name: /نصًا حرًا/ }).click();
  await editor().getByRole('textbox', { name: 'كما ستُطبع' }).fill('حبة كل 8 ساعات · 7 أيام');
  await editor().getByRole('button', { name: 'تم', exact: true }).click();
  await saved();
  await expect(line(1)).toContainText('الحساسية: لم تُفحص تلقائيًا');
  await expect(checks()).toContainText('هذا لا يعني أنه لا حساسية لديها');

  await doctor.getByRole('button', { name: 'سجّل الحساسية الآن' }).click();
  const dialog = doctor.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^المادة/ }).fill('بنسلين');
  await dialog.getByRole('textbox', { name: 'التفاعل' }).fill('طفح');
  await dialog.getByRole('radio', { name: 'شديدة' }).click();
  await dialog.getByRole('button', { name: 'احفظ' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(line(1).getByRole('alert')).toContainText('حساسية مسجّلة: بنسلين (شديدة)');
  await expect(doctor.getByTestId('rx-bar')).toContainText('دواء واحد ينتظر قرارك');
  await lookAtAll(doctor, 'rx-allergy');

  const goOn = line(1).getByRole('button', { name: /^أقرّ وأكمل/ });
  await expect(goOn).toBeDisabled();
  await line(1).getByRole('button', { name: 'الفائدة أكبر من الخطر' }).click();
  await goOn.click();
  await expect(line(1)).toContainText('أُقِرَّ بالتنبيه');
  await expect(checks()).toContainText('السبب: الفائدة أكبر من الخطر');
  await lookAtAll(doctor, 'rx-acknowledged');
});

test('(2) a drug of the clinic’s own is dosed in presses', async () => {
  await drugs().getByRole('combobox', { name: 'أضف دواء' }).fill(SYRUP);
  await drugs()
    .getByRole('button', { name: `أضف «${SYRUP}» إلى أدوية العيادة` })
    .click();
  const dialog = doctor.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /^العيار/ }).fill('120 mg/5 ml');
  await dialog.getByRole('combobox', { name: 'الشكل' }).click();
  await doctor.getByRole('option', { name: 'شراب', exact: true }).click();
  await dialog.getByRole('combobox', { name: 'المجموعة الدوائية' }).fill('السعال');
  await doctor.getByRole('option', { name: 'مهدئات السعال' }).click();
  await lookAtAll(doctor, 'rx-clinic-drug');
  await dialog.getByRole('button', { name: 'أضف إلى العيادة والوصفة' }).click();
  await expect(dialog).toHaveCount(0);

  await expect(editor()).toContainText('ينقص: الجرعة، عدد المرات، المدة');
  const press = (name: string) => editor().getByRole('button', { name, exact: true }).click();
  await editor().getByRole('button', { name: /^5 مل/ }).click();
  await press('3 مرات');
  await press('بعد الطعام');
  await press('5 أيام');
  await editor()
    .getByRole('textbox', { name: /^تُطبع تحت السطر/ })
    .fill('يُرجّ جيدًا');
  await expect(doctor.getByTestId('will-print')).toContainText('ستُطبع هكذا');
  await press('احفظها كجرعتي المعتادة');
  await expect(editor()).toContainText('حُفظت جرعتي المعتادة');
  await saved();
  await lookAtAll(doctor, 'rx-editor');
  await press('تم');
  await expect(line(2)).toContainText('يُرجّ جيدًا');
  await expect(line(2)).toContainText('الحساسية: قورن الاسم فقط');

  await doctor.getByTestId('rx-advice').getByRole('button', { name: /^انسخ/ }).click();
  await expect(doctor.getByTestId('undo-strip')).toContainText('أُضيفت نصائح الزيارة');
  await saved();
  await lookAtAll(doctor, 'rx-draft');
  // Everything is on the server, not on this page.
  await doctor.reload();
  await expect(line(2)).toContainText(SYRUP);
  await expect(line(1)).toContainText('أُقِرَّ بالتنبيه');
  await expect(doctor.getByTestId('rx-advice').getByRole('textbox')).toHaveValue(
    'سوائل دافئة وراحة.',
  );
});

test('(3) the draft saved elsewhere waits for a choice; the assistant reads it', async () => {
  const id = draftId();
  const path = `**/api/clinical/prescriptions/${id}`;
  // This screen's saves are held back while the same doctor saves on another device.
  await doctor.route(path, (route) =>
    route.request().method() === 'PUT' ? route.abort() : route.continue(),
  );
  await doctor.getByTestId('rx-advice').getByRole('textbox').fill('راحة ثلاثة أيام.');
  await expect(doctor.getByTestId('save-state')).toHaveAttribute('data-state', 'waiting');
  const other = await contexts[1]?.newPage();
  if (!other) throw new Error('no second page');
  await other.goto(`${urls().clinic}/queue/mine`);
  const { prescription } = await expectCall<PrescriptionPage>(
    other,
    200,
    'GET',
    `/clinical/prescriptions/${id}`,
  );
  await expectCall(other, 200, 'PUT', `/clinical/prescriptions/${id}`, {
    ...command(),
    expectVersion: prescription.version,
    lines: prescription.lines.slice(1).map((l) => ({
      id: l.id,
      drug: l.drug && { source: l.drug.source, id: l.drug.id },
      freeText: l.freeText,
      dose: l.dose,
      quantity: l.quantity,
      note: l.note,
    })),
    advice: 'سوائل دافئة.',
  });
  await other.close();
  await doctor.unroute(path);
  const stale = doctor.getByTestId('rx-stale');
  await expect(stale).toBeVisible({ timeout: 30_000 });
  await expect(doctor.getByTestId('stale-mine')).toContainText('عندك فقط');
  await lookAtAll(doctor, 'rx-stale');
  await stale.getByRole('button', { name: 'اجمعهما' }).click();
  await saved();
  await expect(line(1)).toContainText(PENICILLIN);
  await expect(drugs().locator('[data-line]')).toHaveCount(2);

  await assistant.goto(doctor.url());
  await expect(assistant.getByTestId('save-state')).toContainText('للقراءة فقط');
  await expect(checks(assistant)).toBeVisible();
  await expect(assistant.getByTestId('drug-search')).toHaveCount(0);
  await lookAtAll(assistant, 'rx-reading');
});

test('(4) it is issued once its paper is seen, and printed as the original', async () => {
  await doctor.bringToFront();
  await catchPrints(doctor);
  await decide();
  await doctor.getByTestId('rx-bar').getByRole('button', { name: 'معاينة وإصدار' }).click();
  await laidOut(issueBox());
  await expect(doctor.getByTestId('issue-points')).toContainText('تنبيه حساسية أقررتَ به');
  await lookAtAll(doctor, 'issue');
  await issueBox()
    .getByRole('checkbox', { name: new RegExp(SYRUP) })
    .check();
  await printed(doctor, () => issueBox().getByRole('button', { name: 'إصدار وطباعة' }).click());
  await expect(doctor.getByTestId('issued')).toContainText('هل خرجت الورقة؟');
  await laidOut(issueBox());
  await lookAtAll(doctor, 'issued');
  // The printer's page is the preview's: laid out, numbered, without «نسخة».
  const paper = await doctor.evaluate(() => window.__shifaPrints?.at(-1) ?? '');
  expect(paper).toContain(SYRUP);
  expect(paper).toMatch(/2026-000001|20\d\d-000001/);
  await issueBox().getByRole('button', { name: 'نعم، أنهِ' }).click();
  await expect(card()).toContainText('صادرة');
  await expect(card()).toContainText(SYRUP);

  // Its drugs again, for a second one.
  await card()
    .getByRole('button', { name: /^افتح وصفة/ })
    .click();
  await laidOut(viewer());
  await expect(viewer()).toContainText('مرة واحدة');
  await lookAtAll(doctor, 'document');
  await viewer().getByRole('button', { name: 'انسخ أدويتها إلى وصفة جديدة' }).click();
  await expect(drugs().locator('[data-line]')).toHaveCount(2);
  await expect(line(1)).toContainText('منسوخ من');
  await expect(doctor.getByTestId('rx-bar')).toContainText('دواء واحد ينتظر قرارك');
  await saved();
});

test('(5) the visit is signed only once the draft is gone', async () => {
  await doctor.getByTestId('rx-bar').getByRole('link', { name: 'العودة إلى الزيارة' }).click();
  await expect(card()).toContainText('وصفة · مسودة');
  await expect(card()).toContainText('دواءان');
  await lookAtAll(doctor, 'visit-prescriptions');

  const sign = doctor.getByTestId('visit-bar').getByRole('button', { name: 'توقيع' });
  await sign.click();
  const question = doctor.getByRole('alertdialog');
  await expect(question).toContainText('في الزيارة وصفة لم تصدر');
  await lookAtAll(doctor, 'sign-draft');
  await question.getByRole('button', { name: 'احذف المسودة ووقّع' }).click();
  await expect(question).toContainText('توقيع زيارة');
  await question.getByRole('button', { name: 'وقّع الزيارة' }).click();
  await expect(doctor.getByTestId('visit')).toHaveAttribute('data-state', 'signed');
  await expect(card()).not.toContainText('مسودة');
  await expect(card().getByRole('button', { name: 'وصفة جديدة' })).toHaveCount(0);
});

test('(6) after signing, it is cancelled and replaced; the chart keeps both', async () => {
  await card()
    .getByRole('button', { name: /^افتح وصفة/ })
    .click();
  await laidOut(viewer());
  await viewer().getByRole('button', { name: 'ألغِها' }).click();
  const question = doctor.getByRole('dialog', { name: /^إلغاء الوصفة/ });
  await question.getByRole('button', { name: 'خطأ في الجرعة' }).click();
  await question.getByRole('checkbox', { name: /^أنهِ .* من «الأدوية الحالية»/ }).check();
  await lookAtAll(doctor, 'cancel');
  await question.getByRole('button', { name: 'ألغِ وأصدر بديلًا' }).click();
  await expect(doctor.getByTestId('document-cancelled')).toContainText('أُلغيت الآن');
  await laidOut(viewer());
  await lookAtAll(doctor, 'document-cancelled');
  await viewer().getByRole('link', { name: 'افتح مسودة البديل' }).click();
  await expect(doctor.getByTestId('prescription')).toContainText('بديل');
  await lookAtAll(doctor, 'rx-replacement');
  await decide();
  await doctor.getByTestId('rx-bar').getByRole('button', { name: 'معاينة وإصدار' }).click();
  await laidOut(issueBox());
  await issueBox().getByRole('button', { name: 'إصدار فقط' }).click();
  await expect(doctor.getByTestId('issued')).toContainText('لم تُطبع بعد');
  await issueBox().getByRole('button', { name: 'أنهِ', exact: true }).click();
  await expect(card()).toContainText('ملغاة');

  await assistant.goto(`${urls().clinic}/patients/${world.charts[0]?.id ?? ''}`);
  const timeline = assistant.getByTestId('chart-timeline');
  await timeline.getByRole('radio', { name: 'الوصفات' }).click();
  await expect(timeline.getByTestId('timeline-row')).toHaveCount(2);
  await expect(timeline).toContainText('بديل عن');
  await expect(timeline).toContainText('بديلها');
  await lookAtAll(assistant, 'chart-prescriptions');
  await timeline
    .getByRole('button', { name: /^افتح وصفة/ })
    .last()
    .click();
  await laidOut(viewer(assistant));
  await expect(viewer(assistant).getByRole('button', { name: 'ألغِها' })).toHaveCount(0);
  await expect(viewer(assistant)).toContainText('السبب: خطأ في الجرعة');
});
