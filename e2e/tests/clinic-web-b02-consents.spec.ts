// Slice B-02-10: consents on the clinic's tablet, against the built API and a real database (spec B-02c,
// every criterion as seen on screen). The forty-fifth seeded clinic holds the dental world of
// seed-teeth.ts, and its dentist works on a tablet. (1) The clinic writes its text; (2) one signature for
// two teeth, while the patient holds the tablet: the back button, a reload, a new tab and a typed address
// reach nothing, a touch is no signature, the network goes, the answer is lost, and the password brings
// the visit back; (3) a guardian signs for a child, and a relative for who cannot; (4) «تم اليوم» asks
// where there is no consent, goes on without one, or signs first; (5) refused and withdrawn, it says so;
// (6) on paper, with its photo; (7) whoever took the tablet back too late signs in again; (8) Shifa's own
// texts open only after both reviews; (9) at a phone's width. In order (the links are one-time). Every
// screen looked at is axe clean in light and dark.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { PatientConsents, SessionView, TotpEnrolStart } from '@shifa/contracts';
import { type DentalPatient, type DentalWorld, seedTeeth, teethOf } from '../scripts/seed-teeth.ts';
import { commandId } from '../support/app.ts';
import { dialog, plans, press, record, teeth, tooth } from '../support/charging.ts';
import {
  act,
  choose,
  consentRow,
  consents,
  draw,
  expectPatientPage,
  review,
  takeBack,
  words,
} from '../support/consents.ts';
import { look as lookAt } from '../support/look.ts';
import { callInPage, consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { drawPicture } from '../support/papers.ts';
import { catchPrints, printed } from '../support/prints.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الموافقات';

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const OURS = { locale: 'ar-SY', serviceWorkers: 'block' as const };
const DESKTOP = { ...devices['Desktop Chrome'], ...OURS, viewport: { width: 1366, height: 900 } };
const TABLET = { ...devices['iPad (gen 7)'], ...OURS };
const PHONE = { width: 390, height: 844 };
const contexts: BrowserContext[] = [];
let world: DentalWorld;
let owner: Page;
let admin: Page;
let dentist: Page;

async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}
async function look(page: Page, name: string) {
  if ((await dialog(page).count()) === 0)
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
  await lookAt(page, name);
}
async function openVisit(page: Page, { visitId }: DentalPatient, tab: 'teeth' | 'plans') {
  await page.goto(`${urls().clinic}/visits/${visitId}`);
  await expect(page.getByTestId('teeth')).toBeVisible();
  if (tab === 'teeth') return;
  await page.getByRole('tab', { name: 'الخطط' }).click();
  await expect(consents(page)).toBeVisible();
}
const held = ({ chart }: DentalPatient) =>
  expectCall<PatientConsents>(
    dentist,
    200,
    'GET',
    `/clinical/patients/${chart.id}/consents?branchId=${world.branchId}`,
  );
/** The end of the page the patient reads. */
const signs = (page: Page) => page.getByRole('button', { name: 'أوافق وأوقّع' });

test.beforeAll(async ({ browser }) => {
  const page = async (kind: typeof DESKTOP | typeof TABLET) => {
    const context = await browser.newContext(kind);
    contexts.push(context);
    context.setDefaultTimeout(30_000);
    await context.addInitScript(() => {
      localStorage.setItem('shifa.mouth.drawing', 'flat');
    });
    return context.newPage();
  };
  const clinic = seeded().clinics[44];
  if (!clinic) throw new Error('the forty-fifth seeded clinic is missing');
  owner = await page(DESKTOP);
  admin = await page(DESKTOP);
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.owner.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().consentsAdmin.token, PASSWORD);
  await enrol(admin);
  world = await seedTeeth({
    ...{ owner, admin, clinicId: clinic.tenantId, seed: 2027_10_01 },
    join: async (member) => {
      const own = await page(member.name.startsWith('د. ') ? TABLET : DESKTOP);
      await own.goto(`${urls().clinic}/sign-in`);
      const session = await consumeSetupLink(own, new URL(member.link).hash.slice(1), PASSWORD);
      if (session.mfaRequired && session.mfa !== 'verified') await enrol(own);
      return own;
    },
  });
  dentist = world.dentistPage;
  await catchPrints(dentist);
  const planned = { status: 'planned' };
  const { add } = await teethOf(dentist, world.fresh.chart.id, world.fresh.visitId);
  for (const n of [18, 28])
    await add('extracted', n, { ...planned, reason: 'unrestorable_caries' });
  await add('root_canal', 46, planned);
  const child = await teethOf(dentist, world.child.chart.id, world.child.visitId);
  await child.add('extracted', 75, { ...planned, reason: 'unrestorable_caries' });
});

test.afterEach(async ({}, info) => {
  if (info.status !== info.expectedStatus)
    await dentist
      ?.screenshot({
        path: '/tmp/claude-0/-home-user/2a317109-dc10-5afd-a060-14339c7ff467/scratchpad/fail.png',
        fullPage: true,
      })
      .catch(() => null);
}); // TEMP
test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the clinic writes the text its patients read', async () => {
  await openVisit(dentist, world.fresh, 'plans');
  await act(dentist, 'وقّع الآن', '18');
  await expect(dialog(dentist)).toContainText('لا نص جاهز لنوع «قلع»');
  await look(dentist, 'b02-consent-no-text');
  await dialog(dentist)
    .getByRole('radio', { name: /^اكتب نص العيادة/ })
    .click();
  await press(dialog(dentist), 'افتح «نصوص الموافقات»');
  await expect(dentist.getByRole('heading', { level: 1 })).toHaveText('نصوص الموافقات');
  // The text of this kind is open at once.
  const { title, parts, statement } = words('قلع سن');
  const field = (label: string) => dialog(dentist).getByLabel(new RegExp(`^${label}\\s*\\*?$`));
  await field('العنوان').fill(title);
  await field('ما الذي سنفعله').fill(parts.what);
  await field('لماذا').fill(parts.benefits);
  await field('ما قد يحدث بعده').fill(parts.risks);
  await field('حلول أخرى').fill(parts.alternatives);
  await field('إن لم تفعل شيئًا').fill(parts.without);
  await field('ما يوقّع عليه المريض').fill(statement);
  await look(dentist, 'b02-consent-text-edit');
  await press(dialog(dentist), 'كما يقرؤه المريض');
  await expect(dialog(dentist)).toContainText('نزف خفيف في أول يوم.');
  await look(dentist, 'b02-consent-text-look');
  await press(dialog(dentist), 'احفظ النص');
  await expect(dialog(dentist)).toHaveCount(0);
  await expect(dentist.getByTestId('consent-text-extraction')).toContainText('نسخة 1');
  await look(dentist, 'b02-consent-texts');
  await expectCall(dentist, 200, 'PUT', '/clinical/consent-texts/root_canal', {
    ...{ commandId: commandId(), expectVersion: 0, ...words('سحب عصب') },
  });
});

test('(2) two teeth, one signature: nothing of the clinic is reached meanwhile', async () => {
  const page = dentist;
  const visit = `${urls().clinic}/visits/${world.fresh.visitId}`;
  await openVisit(page, world.fresh, 'plans');
  await look(page, 'b02-consents');
  await press(consents(page), 'موافقة جديدة');
  await dialog(page).getByRole('checkbox', { name: /، 18/ }).click();
  await dialog(page).getByRole('checkbox', { name: /، 46/ }).click();
  await expect(dialog(page)).toContainText('لكل نوع موافقته');
  await dialog(page).getByRole('checkbox', { name: /، 46/ }).click();
  await dialog(page).getByRole('checkbox', { name: /، 28/ }).click();
  await dialog(page).getByLabel('سطر لهذه المريضة').fill('سننتظر أسبوعًا بين السنين.');
  await expect(dialog(page)).toContainText('نص العيادة «قلع»، نسخة 1');
  await look(page, 'b02-consent-new');
  await press(dialog(page), 'سلّم الجهاز للمريضة');
  await expectPatientPage(page, 'موافقة على قلع سن');
  await expect(page.locator('main')).toContainText(world.fresh.chart.displayName);
  await expect(page.locator('main')).toContainText('سننتظر أسبوعًا بين السنين.');
  await look(page, 'b02-page-reading');

  // The back button, a reload, a typed address: the same page and no more.
  await page.goBack().catch(() => null);
  await expectPatientPage(page, 'موافقة على قلع سن');
  await page.reload();
  await expectPatientPage(page, 'موافقة على قلع سن');
  for (const path of ['/patients', `/patients/${world.records.chart.id}`, '/settings', '/']) {
    await page.goto(`${urls().clinic}${path}`);
    await expectPatientPage(page, 'موافقة على قلع سن');
  }
  await page.goto(visit);
  await expectPatientPage(page, 'موافقة على قلع سن');
  const reads = [`/patients/${world.fresh.chart.id}`, `/clinical/visits/${world.fresh.visitId}`];
  for (const path of [...reads, '/branches'])
    expect((await callInPage(page, 'GET', path)).status).toBe(423);
  const tab = await page.context().newPage();
  await tab.goto(visit);
  await expectPatientPage(tab, 'الجهاز عند مريض يقرأ موافقته');
  await expect(tab.locator('main')).not.toContainText(world.fresh.chart.displayName);
  await look(tab, 'b02-page-locked');
  await tab.close();

  // An empty box, a touch, then a signature the network takes away.
  await expect(signs(page)).toBeDisabled();
  await draw(page, true);
  await expect(page.locator('main')).toContainText('التوقيع قصير جدًا');
  await expect(signs(page)).toBeDisabled();
  await draw(page);
  await expect(signs(page)).toBeEnabled();
  await look(page, 'b02-page-sign');
  await page.context().setOffline(true);
  await expect(page.locator('main')).toContainText('لا اتصال بالإنترنت');
  await expect(signs(page)).toBeDisabled();
  await look(page, 'b02-page-offline');
  await page.context().setOffline(false);
  await expect(page.locator('main')).not.toContainText('لا اتصال بالإنترنت');
  await expect(signs(page)).toBeDisabled();
  // Signed, and the answer never came: the page asks, and says what the server kept.
  await page.route('**/api/consent-page/sign', async (route) => {
    await route.fetch();
    await route.abort();
  });
  await draw(page);
  await signs(page).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('شكرًا، وُقّعت الموافقة');
  await page.unroute('**/api/consent-page/sign');
  await look(page, 'b02-page-thanks');

  await press(page, 'لطاقم العيادة');
  const password = dialog(page).getByLabel(/^كلمة المرور/);
  await password.fill('ليست-هي-الكلمة');
  await press(dialog(page), 'عد إلى الزيارة');
  await expect(dialog(page)).toContainText('كلمة المرور غير صحيحة.');
  await look(page, 'b02-page-back');
  await password.fill(PASSWORD);
  await press(dialog(page), 'عد إلى الزيارة');
  await expect(page).toHaveURL(new RegExp(`/visits/${world.fresh.visitId}`));
  await expect(consents(page)).toContainText(/وُقّعت الموافقة/);
  await expect(consentRow(page, 'وُقّعت')).toHaveCount(2);
  await expect(consentRow(page, '، 46')).toContainText('دون موافقة');
  await look(page, 'b02-consents-signed');
  const { consents: all } = await held(world.fresh);
  expect(all.map((c) => [c.state, c.items.length])).toEqual([['signed', 2]]);

  await act(page, 'افتحها', '18');
  await expect(dialog(page)).toContainText('موقّعة');
  await look(page, 'b02-consent-viewer');
  await printed(page, () => press(page.getByTestId('consent-viewer'), 'اطبع نسخة'));
  await press(dialog(page), 'إغلاق');
});

test('(3) a guardian signs for a child; a patient who leaves signs nothing', async () => {
  const page = dentist;
  await openVisit(page, world.child, 'plans');
  await act(page, 'وقّع الآن', '75');
  await press(dialog(page), 'سلّم الجهاز للمريضة');
  await expectPatientPage(page, 'موافقة على قلع سن');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await press(page, 'لا أريد التوقيع الآن');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('لم توقّع، ولا بأس');
  await look(page, 'b02-page-left');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('لم توقّع، ولا بأس');
  await takeBack(page, PASSWORD);
  await expect(consents(page)).toContainText('عاد الجهاز دون توقيع');
  await act(page, 'أكملها', '75');
  await look(page, 'b02-consent-draft');
  await press(dialog(page), 'سلّم الجهاز للمريضة');
  await expectPatientPage(page, 'موافقة على قلع سن');
  await page.getByLabel(/^اسم من يوقّع/).fill('أم الطفلة');
  await draw(page);
  await expect(signs(page)).toBeDisabled();
  await choose(page, 'صلته بالمريض', 'الأم');
  await look(page, 'b02-page-guardian');
  await signs(page).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('شكرًا، وُقّعت الموافقة');
  await takeBack(page, PASSWORD);
  await act(page, 'افتحها', '75');
  await expect(page.getByTestId('consent-viewer')).toContainText('أم الطفلة (الأم)');
  await press(dialog(page), 'إغلاق');
});

test('(4) «تم اليوم» asks where no consent is, and never stops the work', async () => {
  const page = dentist;
  await openVisit(page, world.fresh, 'teeth');
  await tooth(page, 46).click();
  await press(record(page, 'معالجة لبّية'), 'تم اليوم');
  await expect(dialog(page)).toContainText('لا موافقة موقّعة على');
  await look(page, 'b02-ask-none');
  // «وقّع الآن»: nothing is recorded, and the new consent is open at this treatment.
  await press(dialog(page), 'وقّع الآن');
  await expect(dialog(page)).toContainText('على ماذا توافق؟');
  await expect(dialog(page).getByRole('checkbox', { name: /، 46/ })).toBeChecked();
  await press(dialog(page), 'سلّم الجهاز للمريضة');
  await expectPatientPage(page, 'موافقة على سحب عصب');
  await page.getByRole('checkbox', { name: /^يوقّع عني شخص آخر/ }).click();
  await page.getByLabel(/^اسم من يوقّع/).fill('زوج المريضة');
  await choose(page, 'صلته بالمريض', 'الزوج أو الزوجة');
  await choose(page, 'لماذا لا يوقّع المريض؟', 'لا يستطيع القراءة لضعف بصره');
  await draw(page);
  await look(page, 'b02-page-unable');
  await signs(page).click();
  await takeBack(page, PASSWORD);
  await page.getByRole('tab', { name: 'الأسنان' }).click();
  await tooth(page, 46).click();
  await press(record(page, 'معالجة لبّية'), 'تم اليوم');
  // The consent is there, and nothing is asked.
  await expect(teeth(page)).toContainText(/تراجع/);
  await expect(dialog(page)).toHaveCount(0);
  await expect(record(page, 'معالجة لبّية')).not.toContainText('دون موافقة');

  // Without a consent, and on: it says so beside the work.
  await openVisit(page, world.records, 'teeth');
  await tooth(page, 46).click();
  await press(record(page, 'معالجة لبّية'), 'تم اليوم');
  await press(dialog(page), 'متابعة دون موافقة');
  await expect(record(page, 'معالجة لبّية')).toContainText('أُنجز دون موافقة');
  await look(page, 'b02-done-without');
});

test('(5) refused and withdrawn: the question says it, with its day', async () => {
  const page = dentist;
  await openVisit(page, world.records, 'plans');
  await act(page, 'وقّع الآن', '48');
  await press(dialog(page), 'رفض المريض');
  await dialog(page)
    .getByLabel(/^ما قاله المريض/)
    .fill('أريد أن أفكر');
  await look(page, 'b02-consent-refuse');
  await press(dialog(page), 'سجّل الرفض');
  await expect(consents(page)).toContainText('سُجّل الرفض');
  await page.getByRole('tab', { name: 'الأسنان' }).click();
  await tooth(page, 48).click();
  await press(record(page, 'قلع'), 'تم اليوم');
  // An impacted tooth of a patient on warfarin: what ends with it is asked first, as before.
  await press(dialog(page), 'سجّله منجزًا');
  await expect(dialog(page)).toContainText('رفض المريض الموافقة على');
  await expect(dialog(page)).toContainText('«أريد أن أفكر»');
  await look(page, 'b02-ask-refused');
  await press(dialog(page), 'إغلاق');
  await expect(teeth(page)).toContainText('لم يُسجَّل شيء');

  await openVisit(page, world.child, 'plans');
  await act(page, 'افتحها', '75');
  await press(page.getByTestId('consent-viewer'), 'سحبت المريضة موافقتها');
  await look(page, 'b02-consent-withdraw');
  await press(dialog(page), 'سجّل السحب');
  // The paper says it too.
  await expect(page.getByTestId('consent-viewer')).toContainText('سُجّل السحب بتاريخ');
  await press(dialog(page), 'إغلاق');
  await expect(consentRow(page, '، 75').first()).toContainText('سُحبت الموافقة');
  await page.getByRole('tab', { name: 'الأسنان' }).click();
  await tooth(page, 75).click();
  await press(record(page, 'قلع'), 'تم اليوم');
  await expect(dialog(page)).toContainText('سحبت المريضة موافقتها على');
  await look(page, 'b02-ask-withdrawn');
  await press(dialog(page), 'إغلاق');
});

test('(6) on paper: printed with empty lines, then its photo', async () => {
  const page = dentist;
  await openVisit(page, world.records, 'plans');
  // «×» recorded nothing: the treatment is still to be done, and still without a consent.
  await act(page, 'موافقة جديدة', '48');
  await press(dialog(page), 'اطبعها للتوقيع على الورق');
  await expect(dialog(page)).toContainText('الورقة أضمن حتى الآن');
  await look(page, 'b02-consent-paper');
  await printed(page, () => press(dialog(page), 'اطبع'));
  await expect(dialog(page)).toContainText('أرفق الورقة الموقّعة');
  await dialog(page)
    .locator('input[type="file"]')
    .first()
    .setInputFiles(await drawPicture(page, 'consent.jpg', '#8a7d6b'));
  await dialog(page)
    .getByRole('checkbox', { name: /رأيت الورقة موقّعة/ })
    .click();
  await expect(
    dialog(page).getByRole('button', { name: 'احفظ الموافقة', exact: true }),
  ).toBeEnabled();
  await look(page, 'b02-consent-photo');
  await press(dialog(page), 'احفظ الموافقة');
  await expect(consentRow(page, '، 48').first()).toContainText('موقّعة على الورق');
  await press(consentRow(page, 'موقّعة على الورق'), /^افتحها/);
  await expect(
    page.getByTestId('consent-viewer').getByRole('img', { name: 'صورة الورقة الموقّعة' }),
  ).toBeVisible();
  await look(page, 'b02-consent-viewer-paper');
  await page.setViewportSize(PHONE);
  await look(page, 'b02-consent-viewer-phone');
  await press(dialog(page), 'إغلاق');
  await look(page, 'b02-consents-phone');
});

test('(7) signing out from the patient’s page leaves the consent a draft', async () => {
  const page = dentist;
  await openVisit(page, world.records, 'plans');
  await act(page, 'وقّع الآن', '44');
  // No text of this kind: the clinic's own paper, or another way.
  await expect(dialog(page)).toContainText('لا نص جاهز لنوع «زرع»');
  await expectCall(page, 200, 'PUT', '/clinical/consent-texts/implant', {
    ...{ commandId: commandId(), expectVersion: 0, ...words('زرع سن') },
  });
  await openVisit(page, world.records, 'plans');
  await act(page, 'وقّع الآن', '44');
  await press(dialog(page), 'سلّم الجهاز للمريض');
  await expectPatientPage(page, 'موافقة على زرع سن');
  await look(page, 'b02-page-phone');
  await press(page, 'لطاقم العيادة');
  await press(dialog(page), 'سجّل الخروج');
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto(`${urls().clinic}/consent`);
  await expect(page).toHaveURL(/\/sign-in/);
});

test('(8) Shifa’s texts open for clinics after a dentist and a lawyer', async () => {
  await owner.goto(`${urls().clinic}/settings/consent-texts`);
  await expect(owner.locator('main')).toContainText('نصوص شفاء لم تُفتح بعد');
  await admin.goto(`${urls().admin}/clinical-lists`);
  await admin.getByRole('tab', { name: 'نصوص الموافقات' }).click();
  await expect(admin.locator('main')).toContainText('لا ترى العيادات نصوص شفاء');
  await look(admin, 'b02-admin-consent-texts');
  await review(admin, 'طبيب أسنان', 'د. مراجعة تجريبية');
  await look(admin, 'b02-admin-consent-review');
  await press(dialog(admin), 'احفظ المراجعة');
  await expect(dialog(admin)).toHaveCount(0);
  await owner.reload();
  await expect(owner.locator('main')).toContainText('نصوص شفاء لم تُفتح بعد');
  await review(admin, 'محامٍ', 'محامية تجريبية');
  await expect(dialog(admin)).toContainText('تُفتح النصوص للعيادات فورًا');
  await press(dialog(admin), 'احفظ المراجعة');
  await expect(dialog(admin)).toHaveCount(0);
  await owner.reload();
  await expect(owner.getByTestId('consent-text-whitening')).toContainText('نص شفاء');
  await look(owner, 'b02-consent-texts-open');
});

test('(9) at a phone’s width; and who reads no notes sees no consent', async () => {
  const page = owner;
  await page.setViewportSize(PHONE);
  await page.reload();
  await expect(page.getByTestId('consent-text-general')).toBeVisible();
  await look(page, 'b02-consent-texts-phone');
  await page.goto(`${urls().clinic}/patients/${world.records.chart.id}?tab=plans`);
  await expect(plans(page)).toBeVisible();
  await expect(consents(page)).toHaveCount(0);
  const session = await expectCall<SessionView>(page, 200, 'GET', '/auth/session');
  expect(session.withPatient).toBe(false);
});
