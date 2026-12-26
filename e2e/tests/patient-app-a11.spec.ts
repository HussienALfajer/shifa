// Slice A-11b-06: what a clinic shows in the patient app, on the real backend (spec A-11b criteria 6, 10,
// 11, 21 to 24, 64, 69 as seen on screen). The thirty-sixth seeded clinic's doctor and reception work on
// clinic web; the patient's phone asks the API as the Flutter app does (support/app.ts). In order:
// (1) a prescription is issued, reaches the phone, is opened there and then hidden; (2) the visit's
// summary is sent, read and taken back; (3) a father agrees at reception that his son reads his file,
// and it ends; (4) somebody asks on the web for the account to be deleted, by a clinic's word alone: the
// son's phone hears and refuses it, then he deletes it by his own message. No answer to the phone ever
// holds the note's text. Every screen looked at is axe clean.
import { createHash } from 'node:crypto';
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type {
  AccountPerson,
  ChartLink,
  FoundChartList,
  InboxList,
  PaperDetail,
  PaperList,
  PatientChart,
  PersonList,
  TotpEnrolStart,
  Visit,
} from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { type A05World, command, seedA05World } from '../scripts/seed-a05.ts';
import { linkPlatform } from '../scripts/seed-a11.ts';
import { AppPhone, commandId } from '../support/app.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { PLATFORM, writes } from '../support/phone.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-التطبيق';
/** What the doctor writes for the clinic alone. */
const NOTE = 'يخشى الإبر منذ طفولته، ولم يخبر أهله.';
const PLAN = 'سوائل دافئة وراحة ثلاثة أيام.';
const DRUG = 'باراسيتامول';
const FOUND = 'التهاب حلق خفيف.';

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1280, height: 900 },
};
const HANDSET = { ...devices['Pixel 7'], locale: 'ar-SY', serviceWorkers: 'block' as const };

const random = createRandom(2027_05_02);
const adult = () => generatePersonName(random, { sex: 'male', adult: true, region: 'aleppo' });
/** The son holds the phone that is on both charts. */
const PHONE = generatePhone(random, 'SY');
const SON = { ...adult(), birthDate: '1988-04-09' };
const FATHER = { ...adult(), family: SON.family, birthDate: '1951-02-17' };

const contexts: BrowserContext[] = [];
let owner: Page;
let doctor: Page;
let desk: Page;
let world: A05World;
const app = new AppPhone();
let son: { chart: PatientChart; visit: string };
let father: { chart: PatientChart; visit: string };

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

async function lookAtAll(page: Page, name: string) {
  for (const [size, width, height] of [
    ['phone', 390, 844],
    ['tablet', 768, 1024],
    ['desktop', 1280, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await look(page, `a11b-${name}-${size}`);
  }
}

const register = (who: typeof SON, more: { relation?: 'father' }) =>
  expectCall<PatientChart>(owner, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    givenName: who.given,
    fatherName: who.father,
    familyName: who.family,
    contactPhone: PHONE,
    sex: 'male',
    birthDate: who.birthDate,
    acknowledgedCandidateIds: [],
    ...more,
  });

/** A visit with a note and a prescription, its issue dialog open; the visit’s id. */
async function visitWithPrescription(chart: PatientChart): Promise<string> {
  const visit = await expectCall<Visit>(doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: chart.id,
    visitTypeId: world.type.id,
    branchId: world.branchId,
  });
  await expectCall(doctor, 200, 'PUT', `/clinical/visits/${visit.id}/note`, {
    ...command(),
    sections: [
      { linkId: 'chief_complaint', text: NOTE, baseVersion: 0 },
      { linkId: 'plan', text: PLAN, baseVersion: 0 },
    ],
  });
  await doctor.goto(`${urls().clinic}/visits/${visit.id}`);
  const card = doctor.getByTestId('visit-prescriptions');
  await card.getByRole('button', { name: 'وصفة جديدة' }).click();
  await doctor.getByTestId('rx-drugs').getByRole('combobox', { name: 'أضف دواء' }).fill(DRUG);
  await doctor.getByRole('option', { name: /نصًا حرًا/ }).click();
  const editor = doctor.getByTestId('line-editor');
  await editor.getByRole('textbox', { name: 'كما ستُطبع' }).fill('حبة كل 8 ساعات · 3 أيام');
  await editor.getByRole('button', { name: 'تم', exact: true }).click();
  await expect(doctor.getByTestId('save-state')).toHaveAttribute('data-state', 'saved', {
    timeout: 15_000,
  });
  await doctor.getByTestId('rx-bar').getByRole('button', { name: 'معاينة وإصدار' }).click();
  return visit.id;
}

const issueBox = () =>
  doctor.getByRole('dialog').filter({ has: doctor.getByTestId('issue-dialog') });

async function issue() {
  await issueBox().getByRole('button', { name: 'إصدار فقط' }).click();
  await expect(doctor.getByTestId('issued')).toBeVisible();
}

async function sign(visitId: string) {
  await issueBox().getByRole('button', { name: 'أنهِ', exact: true }).click();
  await doctor.goto(`${urls().clinic}/visits/${visitId}`);
  await doctor.getByTestId('visit-bar').getByRole('button', { name: 'توقيع' }).click();
  await doctor.getByRole('alertdialog').getByRole('button', { name: 'وقّع الزيارة' }).click();
  await expect(doctor.getByTestId('visit')).toHaveAttribute('data-state', 'signed');
}

const papers = () => app.call<PaperList>(200, 'GET', '/patient/papers');
const foundOf = async (name: string) => {
  const { items } = await app.call<FoundChartList>(200, 'GET', '/patient/charts/found');
  const chart = items.find((item) => item.givenName === name);
  if (!chart) throw new Error('the chart is not among those on the number');
  return chart;
};
const linkTo = async (personId: string, who: typeof SON) => {
  const chart = await foundOf(who.given);
  return app.call<ChartLink>(200, 'POST', `/patient/charts/found/${chart.id}/link`, {
    commandId: commandId(),
    personId,
    birthYear: Number(who.birthDate.slice(0, 4)),
  });
};

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    context.setDefaultTimeout(30_000);
    return context.newPage();
  };
  [owner, doctor, desk] = [await open(), await open(), await open()];
  const admin = await open();
  const clinic = seeded().clinics[36]?.owner;
  if (!clinic) throw new Error('the clinic of the patient app is missing');
  const activate = async (page: Page, link: string) => {
    await page.goto(`${urls().clinic}/sign-in`);
    const session = await consumeSetupLink(page, new URL(link).hash.slice(1), PASSWORD);
    if (session.mfaRequired && session.mfa !== 'verified') await enrol(page);
  };
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(owner, (member) => activate(doctor, member.link), 2027_05_01);
  await activate(desk, world.receptionist.link);
  await registerDevice(desk, 'استقبال-1');
  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().patientsAdmin.token, PASSWORD);
  await enrol(admin);
  await linkPlatform(admin);
  son = { chart: await register(SON, {}), visit: '' };
  father = { chart: await register(FATHER, { relation: 'father' }), visit: '' };
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) a prescription reaches the phone, is opened there, and is hidden again', async () => {
  // Nobody follows the chart yet: the paper waits for an account.
  son.visit = await visitWithPrescription(son.chart);
  await expect(issueBox().getByRole('checkbox', { name: 'تظهر في تطبيق المريض' })).toBeChecked();
  await expect(doctor.getByTestId('issue-app')).toContainText('لم يربط المريض حسابًا بعد');
  await issue();
  await expect(doctor.getByTestId('issued-app')).toContainText('بانتظار حساب المريض');
  await sign(son.visit);

  expect(await app.signIn(PHONE)).toBe('open');
  const self = await app.call<AccountPerson>(200, 'PUT', '/patient/persons/self', {
    name: { given: SON.given, father: SON.father, family: SON.family },
    sex: 'male',
    birthDate: SON.birthDate,
    expectVersion: 0,
  });
  const link = await linkTo(self.id, SON);
  expect([link.file, link.why]).toEqual(['open', 'holder']);

  const [paper] = (await papers()).items;
  if (!paper) throw new Error('the prescription did not reach the phone');
  expect([paper.kind, paper.isNew, paper.state]).toEqual(['prescription', true, 'valid']);
  const detail = await app.call<PaperDetail>(200, 'GET', `/patient/papers/${paper.id}`);
  expect(detail.lines.map((line) => line.name)).toEqual([DRUG]);
  const bytes = await app.file(`/patient/papers/${paper.id}/file`);
  expect(bytes.subarray(0, 4).toString('latin1')).toBe('%PDF');
  const made = await app.call<PaperDetail>(200, 'GET', `/patient/papers/${paper.id}`);
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(made.file?.sha256);
  expect((await papers()).items[0]?.isNew).toBe(false);

  // The doctor sees that it was opened, and takes it back.
  await doctor.goto(`${urls().clinic}/visits/${son.visit}`);
  const row = doctor.getByTestId('release-documents').getByRole('listitem');
  await expect(row).toContainText('فُتح');
  await lookAtAll(doctor, 'release-opened');
  await row.getByRole('button', { name: /^إخفاء/ }).click();
  const question = doctor.getByRole('dialog', { name: /^إخفاء/ });
  await expect(question).toContainText('فقد تكون قُرئت أو صُوّرت');
  await question.getByRole('button', { name: 'أخفها' }).click();
  await expect(row).toContainText('مخفي');
  expect((await papers()).items).toEqual([]);
  await app.call(410, 'GET', `/patient/papers/${paper.id}`);
  await app.call(410, 'GET', `/patient/papers/${paper.id}/file`);
});

test('(2) the visit’s summary is corrected, sent, read and taken back', async () => {
  const card = doctor.getByTestId('release-summary');
  await card.getByRole('button', { name: 'جهّز الملخص للمريض' }).click();
  const editor = doctor.getByTestId('summary-editor');
  await expect(editor.getByRole('textbox', { name: 'ما عليك فعله' })).toHaveValue(PLAN);
  await expect(editor).not.toContainText(NOTE);
  await editor.getByRole('textbox', { name: 'ما وجده الطبيب' }).fill(FOUND);
  await lookAtAll(doctor, 'summary-editor');
  await editor.getByRole('button', { name: 'أرسله إلى المريض' }).click();
  await expect(card).toContainText('أُرسل الملخص إلى المريض.');

  const [paper] = (await papers()).items;
  if (!paper) throw new Error('the summary did not reach the phone');
  expect(paper.kind).toBe('summary');
  const { summary } = await app.call<PaperDetail>(200, 'GET', `/patient/papers/${paper.id}`);
  expect([summary?.found, summary?.todo]).toEqual([FOUND, PLAN]);

  await doctor.reload();
  await card.getByRole('button', { name: 'اسحبه' }).click();
  const question = doctor.getByRole('dialog', { name: 'سحب الملخص؟' });
  await expect(question).toContainText('فقد يكون قرأه أو صوّره');
  await question.getByRole('button', { name: 'اسحبه' }).click();
  await expect(card).toContainText('سُحب الملخص.');
  await app.call(410, 'GET', `/patient/papers/${paper.id}`);
  expect(app.heard(NOTE)).toBe(false);
});

test('(3) a father agrees at reception that his son reads his file, and it ends', async () => {
  father.visit = await visitWithPrescription(father.chart);
  await issue();
  await sign(father.visit);
  const person = await app.call<AccountPerson>(201, 'POST', '/patient/persons', {
    commandId: commandId(),
    name: { given: FATHER.given, father: FATHER.father, family: FATHER.family },
    sex: 'male',
    birthDate: FATHER.birthDate,
    relation: 'parent',
  });
  const link = await linkTo(person.id, FATHER);
  // The appointments alone, until he says yes himself.
  expect(link.file).toBe('needs_consent');
  const closed = await papers();
  expect(closed.items).toEqual([]);
  expect(closed.closed).toEqual([person.id]);

  await desk.goto(`${urls().clinic}/patients/${father.chart.id}`);
  const account = desk.getByTestId('app-account');
  await expect(account).toContainText('المواعيد فقط');
  await expect(account).toContainText('من أبناء صاحب الملف');
  await lookAtAll(desk, 'account-appointments');
  await account.getByRole('button', { name: /^سجّل موافقة/ }).click();
  const consent = desk.getByRole('dialog', { name: /^موافقة/ });
  const send = consent.getByRole('button', { name: 'سجّل الموافقة' });
  await expect(send).toBeDisabled();
  for (const box of await consent.getByRole('checkbox').all()) await box.click();
  await lookAtAll(desk, 'account-consent');
  await send.click();
  await expect(desk.getByTestId('account-said')).toContainText('سُجّلت موافقة');
  await expect(account).toContainText('يرى الملف الطبي');

  const [paper] = (await papers()).items;
  expect([paper?.kind, paper?.personId]).toEqual(['prescription', person.id]);
  await app.call(200, 'GET', `/patient/papers/${paper?.id ?? ''}`);

  await account.getByRole('button', { name: /^أوقف رؤية الملف/ }).click();
  await desk
    .getByRole('dialog', { name: /^إغلاق ملف/ })
    .getByRole('button', { name: 'أغلق الملف' })
    .click();
  await expect(desk.getByTestId('account-said')).toContainText('أُغلق الملف الطبي');
  await expect(account).toContainText('المواعيد فقط');
  await lookAtAll(desk, 'account-stopped');
  expect((await papers()).items).toEqual([]);
  await app.call(404, 'GET', `/patient/papers/${paper?.id ?? ''}`);
  // The phone is told that it is closed, and by nobody's name.
  const { items } = await app.call<PersonList>(200, 'GET', '/patient/persons');
  const now = items.find((one) => one.id === person.id)?.links[0];
  expect([now?.file, now?.why]).toEqual(['closed', null]);
  expect(app.heard(NOTE)).toBe(false);
});

test('(4) a deletion by a clinic’s word is refused by the phone, whose own word deletes; the clinic keeps its charts', async ({
  browser,
}) => {
  const context = await browser.newContext(HANDSET);
  contexts.push(context);
  const page = await context.newPage();
  await page.goto(`${urls().site}/delete-account`);
  await page.getByLabel('رقم الهاتف').fill(PHONE.replace('+963', '0'));
  await page.getByRole('button', { name: 'تابع' }).click();
  await page.getByRole('button', { name: 'ليس عندي واتساب' }).click();
  await expect(page.getByText('أرِ هذا الرمز للاستقبال').first()).toBeVisible();
  const words = await page.getByText(/^أو يكتبه الموظف/).innerText();
  const code = /[0-9A-Z]{3}\s?[0-9A-Z]{3}/.exec(words)?.[0].replace(/\s/g, '') ?? '';
  expect(code.length).toBe(6);

  // Reception proves the number, and is not told what for.
  await desk.goto(`${urls().clinic}/patients/verify-phone`);
  await desk.getByLabel('أو اكتب الرمز').fill(code);
  await desk.getByRole('button', { name: 'تحقق' }).click();
  await expect(desk.getByText('رمز صحيح')).toBeVisible();
  await expect(desk.getByText(/حذف/)).toHaveCount(0);
  await desk.getByRole('checkbox', { name: 'الشخص أمامي والهاتف بيده' }).click();
  await desk.getByRole('button', { name: 'وثّق الرقم' }).click();
  await expect(desk.getByText('يكمل المريض من هاتفه.').first()).toBeVisible();

  await expect(page.getByText('سؤال أخير قبل الحذف').first()).toBeVisible({ timeout: 20_000 });
  await page.getByLabel('سنة ميلادك').fill('1988');
  await page.getByRole('button', { name: 'تابع' }).click();
  await expect(page.getByText('تأكيد الحذف').first()).toBeVisible();
  await look(page, 'a11b-delete-confirm');
  await page.getByRole('button', { name: 'احذف حسابي' }).click();
  // The clinic's word deletes nothing at once: the account's phone is told, and its use refuses it.
  await expect(page.getByText('طلب الحذف ينتظر').first()).toBeVisible();
  await look(page, 'a11b-delete-held');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(PHONE.slice(-6));
  const inbox = await app.call<InboxList>(200, 'GET', '/patient/inbox');
  expect(inbox.items.map((item) => item.event)).toContain('deletion_asked');
  await page.reload();
  await expect(page.getByText('توقف طلب الحذف').first()).toBeVisible();
  await look(page, 'a11b-delete-refused');

  // The phone's own message does.
  await page.getByRole('button', { name: 'أثبت الرقم من واتساب' }).click();
  await page.getByLabel('رقم الهاتف').fill(PHONE.replace('+963', '0'));
  await page.getByRole('button', { name: 'تابع' }).click();
  const link = await page.getByRole('link', { name: 'افتح واتساب وأرسل' }).getAttribute('href');
  await writes(PLATFORM, PHONE, new URL(link ?? '').searchParams.get('text') ?? '');
  await expect(page.getByText('سؤال أخير قبل الحذف').first()).toBeVisible({ timeout: 20_000 });
  await page.getByLabel('سنة ميلادك').fill('1988');
  await page.getByRole('button', { name: 'تابع' }).click();
  await page.getByRole('button', { name: 'احذف حسابي' }).click();
  await expect(page.getByText('بدأ الحذف').first()).toBeVisible();
  await expect(page.getByText(/^يُحذف حسابك يوم/)).toBeVisible();
  await look(page, 'a11b-delete-done');
  // The number stays neither in the address nor in the browser.
  expect(page.url()).not.toContain(PHONE.slice(-6));
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(PHONE.slice(-6));

  // Out of every phone at once; the clinic's own chart is untouched.
  await app.call(401, 'GET', '/patient/papers');
  const chart = await expectCall<PatientChart>(desk, 200, 'GET', `/patients/${son.chart.id}`);
  expect(chart.contactPhone).toBe(PHONE);
});
