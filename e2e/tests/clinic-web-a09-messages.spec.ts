// Slice A-09-05: the messages' screens against the built API, a real database and stand-ins of the
// WhatsApp gateway whose webhooks are real (spec A-09 criteria 13, 14, 24–28, 32–34, 46, 48–51, 58 as
// seen on screen). In order: (1) the eighth super admin links the platform's number; (2) the
// twenty-eighth clinic's owner links theirs, a patient turns reminders on by writing to it, and
// the owner tries it on their own phone; (3) the poster prints; the events' switches and a wording
// are saved; (4) the owner proves their own phone; (5) a member with a second factor forgets the
// password, proves the phone, sets another and still passes the challenge; the owner is sent
// elsewhere; (6) administration stops the clinic, which its owner reads, and the phone's own
// logout. Every screen looked at is axe clean in light and dark, at the drawings' widths.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { TotpEnrolStart, WhatsAppState } from '@shifa/contracts';
import { PASSWORD_PHRASE, PROOF_PHRASE } from '@shifa/contracts';
import { type A05World, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { clinicOf, logsOut, messagesTo, PLATFORM, scans, writes } from '../support/phone.ts';
import { catchPrints, printed } from '../support/prints.ts';
import { MESSAGING_OWNER_PHONE, seeded, urls } from '../support/run.ts';
import { passChallenge, signInThroughScreen } from '../support/screens.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الرسائل';
const CHANGED = 'جملة-جديدة-لرحلات-الرسائل';
/** The numbers in the hands of the clinic and of the platform: synthetic. */
const CLINIC_NUMBER = '+963930007418';
const PLATFORM_NUMBER = '+963930009418';

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1280, height: 900 },
};
const contexts: BrowserContext[] = [];
let open: () => Promise<Page>;
let admin: Page;
let owner: Page;
let doctor: Page;
let doctorKey = '';
let world: A05World;

const clinic = () => {
  const found = seeded().clinics[27];
  if (!found) throw new Error('the twenty-eighth seeded clinic is missing');
  return found;
};
const line = () => clinicOf(clinic().tenantId);
const pressOn = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click();
const qrOn = (page: Page) => page.getByRole('img', { name: 'رمز ربط واتساب' });

async function enrol(page: Page): Promise<string> {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
  return start.manualKey;
}

async function lookAtAll(page: Page, name: string) {
  // The code is this proof's alone, and still no screenshot keeps it.
  const mask = [page.getByTestId('proof-code'), page.getByTestId('proof-by-hand')];
  for (const [size, width, height] of [
    ['phone', 390, 844],
    ['tablet', 768, 1024],
    ['desktop', 1280, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await look(page, `a09-${name}-${size}`, mask);
  }
}

/** The code on the page, sent from `phone` as the message the page wrote. */
async function sendsCode(page: Page, phone: string, phrase: string) {
  const shown = page.getByTestId('proof-code');
  await expect(shown).toBeVisible();
  const code = (await shown.innerText()).replace(/\s/g, '');
  expect(code.length === 6, 'a six-character code is shown').toBe(true);
  expect(page.url().includes(code), 'the code is not in the address').toBe(false);
  await writes(PLATFORM, phone, `${phrase} ${code}`);
}

test.beforeAll(async ({ browser }) => {
  open = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    return context.newPage();
  };
  [admin, owner, doctor] = [await open(), await open(), await open()];
  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().messagingAdmin.token, PASSWORD);
  await enrol(admin);
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic().owner.token, PASSWORD);
  await enrol(owner);
  // OD-180 (A-05-13): the owner's reception writes come from a registered device.
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(
    owner,
    async (member) => {
      await doctor.goto(`${urls().clinic}/sign-in`);
      await consumeSetupLink(doctor, new URL(member.link).hash.slice(1), PASSWORD);
      doctorKey = await enrol(doctor);
    },
    2027_01_02,
  );
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the super admin links the platform’s number', async () => {
  await admin.goto(urls().admin);
  await admin.getByRole('link', { name: 'واتساب المنصة' }).click();
  const number = admin.getByTestId('platform-number');
  await expect(number).toHaveAttribute('data-state', 'not_linked');
  await lookAtAll(admin, 'platform-none');
  await pressOn(admin, 'اربط رقم التحقق');
  await expect(admin.getByText('ننتظر المسح')).toBeVisible();
  await lookAtAll(admin, 'platform-scan');
  await scans(PLATFORM, PLATFORM_NUMBER);
  await expect(number).toHaveAttribute('data-state', 'linked', { timeout: 20_000 });
  await expect(qrOn(admin)).toHaveCount(0);
  await lookAtAll(admin, 'platform');
});

test('(2) the owner links the clinic’s number, a patient opts in, the owner tries it', async () => {
  await owner.goto(`${urls().clinic}/settings`);
  await owner.getByRole('link', { name: 'واتساب العيادة' }).click();
  await expect(owner.getByRole('heading', { name: 'لم يُربط رقم بعد' })).toBeVisible();
  await lookAtAll(owner, 'whatsapp-fresh');
  await pressOn(owner, 'ابدأ الربط');
  await expect(owner.getByText('قد يحظر واتساب هذا الرقم.')).toBeVisible();
  await lookAtAll(owner, 'whatsapp-risk');
  await owner.getByRole('checkbox', { name: 'قرأت هذا وأتحمّل مسؤولية الرقم' }).check();
  await pressOn(owner, 'أوافق، أظهر الرمز');
  await expect(owner.getByText('ننتظر المسح')).toBeVisible();
  await expect(qrOn(owner)).toBeVisible();
  await lookAtAll(owner, 'whatsapp-scan');

  await scans(line(), CLINIC_NUMBER);
  // The signal, or the next reading of the code, moves the page: nobody presses anything.
  await expect(owner.getByRole('heading', { name: 'رُبط الرقم' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(qrOn(owner)).toHaveCount(0);
  const optIns = owner.getByTestId('opt-ins');
  await expect(optIns).toContainText('0');
  await lookAtAll(owner, 'whatsapp-just-linked');

  const patient = world.charts[0]?.contactPhone ?? '';
  await writes(line(), patient, 'اشتراك');
  await expect(async () => {
    await owner.reload();
    await expect(optIns.locator('strong')).toHaveText('1', { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await lookAtAll(owner, 'whatsapp');

  await pressOn(owner, 'جرّب على رقمي');
  const dialog = owner.getByRole('dialog', { name: 'جرّب كأنك مريض' });
  await expect(dialog.getByRole('img', { name: 'رمز مراسلة العيادة' })).toBeVisible();
  await lookAtAll(owner, 'whatsapp-trial');
  await writes(line(), MESSAGING_OWNER_PHONE, 'اشتراك');
  await expect(owner.getByText(/أُرسلت رسالة التجربة إلى|وصلت رسالة التجربة إلى/)).toBeVisible({
    timeout: 30_000,
  });
  expect(await messagesTo(line(), MESSAGING_OWNER_PHONE)).toBeGreaterThan(0);
  // Outside production nobody else ever receives one (MSG-32).
  expect(await messagesTo(line(), patient)).toBe(0);
  await lookAtAll(owner, 'whatsapp-tried');
});

test('(3) the poster prints; a switch and a wording are saved', async () => {
  await owner.getByRole('link', { name: 'الملصق والبطاقة' }).first().click();
  await expect(owner.getByTestId('paper')).toHaveAttribute('data-ready', 'true', {
    timeout: 20_000,
  });
  await lookAtAll(owner, 'poster');
  await catchPrints(owner);
  await printed(owner, () => pressOn(owner, 'اطبع'));
  await expect(owner.getByText('أُرسل إلى الطابعة.')).toBeVisible();
  await pressOn(owner, 'البطاقة التي يعرضها الاستقبال');
  await expect(owner.getByRole('dialog')).toContainText('اشتراك');
  await lookAtAll(owner, 'card');
  await owner.keyboard.press('Escape');

  await owner.getByRole('link', { name: 'الرسائل والتذكيرات' }).click();
  const soon = owner.locator('[data-event="reminder_soon"]').getByRole('switch');
  await expect(soon).toBeVisible();
  await lookAtAll(owner, 'events');
  const before = await soon.isChecked();
  await soon.click();
  await expect(soon).toBeChecked({ checked: !before });
  await owner.reload();
  await expect(soon).toBeChecked({ checked: !before });

  await pressOn(owner, 'نصوص «تذكير قبل الموعد بيوم»');
  const editor = owner.getByRole('dialog');
  const area = editor.getByRole('textbox');
  const original = await area.inputValue();
  await lookAtAll(owner, 'wordings');
  await area.fill(original.replace('{الوقت}', ''));
  await expect(editor).toContainText('ينقص النص: الوقت');
  await expect(editor.getByRole('button', { name: 'احفظ', exact: true })).toBeDisabled();
  await lookAtAll(owner, 'wordings-missing');
  await area.fill(`${original} شكرًا لكم.`);
  await editor.getByRole('button', { name: 'احفظ', exact: true }).click();
  await expect(editor).toContainText('حُفظت الصيغ.');
  await lookAtAll(owner, 'wordings-saved');
});

test('(4) the owner proves their own phone', async () => {
  await owner.goto(`${urls().clinic}/account`);
  await expect(owner.getByText('غير موثّق')).toBeVisible();
  await lookAtAll(owner, 'account-unverified');
  await pressOn(owner, 'وثّق رقمي');
  await expect(owner.getByRole('img', { name: 'رمز يفتح واتساب' })).toBeVisible();
  await lookAtAll(owner, 'verify');
  await sendsCode(owner, MESSAGING_OWNER_PHONE, PROOF_PHRASE);
  await expect(owner.getByText('وُثّق رقمك.')).toBeVisible({ timeout: 20_000 });
  await expect(owner.getByText('غير موثّق')).toHaveCount(0);
  await lookAtAll(owner, 'account-verified');
});

test('(5) a forgotten password: a member sets another, an owner is sent elsewhere', async () => {
  const page = await open();
  const ask = async (phone: string) => {
    await page.goto(`${urls().clinic}/sign-in`);
    await page.getByRole('link', { name: 'نسيت كلمة المرور؟' }).click();
    await page.getByLabel('رقم الهاتف المسجّل في العيادة').fill(phone);
  };
  await ask(world.doctor.phone);
  await lookAtAll(page, 'forgot-phone');
  await pressOn(page, 'متابعة');
  await expect(page.getByTestId('proof-code')).toBeVisible();
  await lookAtAll(page, 'forgot-code');
  // Another phone proves nothing.
  await sendsCode(page, MESSAGING_OWNER_PHONE, PASSWORD_PHRASE);
  await expect(page.getByText('وصلت الرسالة من رقم آخر.')).toBeVisible({ timeout: 20_000 });
  await lookAtAll(page, 'forgot-other');
  await pressOn(page, 'رمز جديد');
  await sendsCode(page, world.doctor.phone, PASSWORD_PHRASE);
  await expect(page.getByRole('heading', { name: 'كلمة مرور جديدة' })).toBeVisible({
    timeout: 20_000,
  });
  await page.getByLabel('كلمة المرور الجديدة', { exact: true }).fill(CHANGED);
  await page.getByLabel('أعد كتابتها', { exact: true }).fill(CHANGED);
  await lookAtAll(page, 'forgot-new');
  await pressOn(page, 'احفظ كلمة المرور');
  await expect(page.getByRole('heading', { name: 'تغيّرت كلمة المرور' })).toBeVisible();
  await lookAtAll(page, 'forgot-done');

  // Every session of theirs ended; the new password still owes the second factor.
  await doctor.goto(urls().clinic);
  await expect(doctor).toHaveURL(/\/sign-in/);
  await signInThroughScreen(doctor, urls().clinic, world.doctor.phone, CHANGED);
  await passChallenge(doctor, doctorKey);
  await expect(doctor).not.toHaveURL(/\/(sign-in|mfa)/);

  await ask(MESSAGING_OWNER_PHONE);
  await pressOn(page, 'متابعة');
  await sendsCode(page, MESSAGING_OWNER_PHONE, PASSWORD_PHRASE);
  await expect(
    page.getByRole('heading', { name: 'لا تتغير كلمة المرور من هنا لهذا الرقم' }),
  ).toBeVisible({ timeout: 20_000 });
  await lookAtAll(page, 'forgot-no-way');
});

test('(6) administration stops the clinic, and the phone removes the link', async () => {
  await admin.goto(`${urls().admin}/clinics/${clinic().tenantId}?tab=messages`);
  await expect(admin.getByTestId('clinic-messaging')).toHaveAttribute('data-state', 'linked');
  await lookAtAll(admin, 'clinic-messages');
  await pressOn(admin, 'أوقف إرسال هذه العيادة');
  const ask = admin.getByRole('dialog');
  await ask.getByLabel('السبب').fill('مراجعة تجريبية');
  await lookAtAll(admin, 'clinic-stop');
  await ask.getByRole('button', { name: 'أوقف الإرسال' }).click();
  await expect(admin.getByText('السبب: مراجعة تجريبية')).toBeVisible();

  await owner.goto(`${urls().clinic}/settings/whatsapp`);
  await expect(owner.getByText('السبب: مراجعة تجريبية')).toBeVisible();
  await lookAtAll(owner, 'whatsapp-stopped');
  await pressOn(admin, 'أعد السماح بالإرسال');
  await expect(admin.getByTestId('clinic-messaging')).toHaveAttribute('data-state', 'linked');

  // Heard live: the page is open and nobody reads it again.
  const state = owner.getByTestId('whatsapp-state');
  await expect(state).toHaveAttribute('data-state', 'linked', { timeout: 20_000 });
  await logsOut(line());
  await expect(state).toHaveAttribute('data-state', 'unlinked_by_phone', { timeout: 20_000 });
  await lookAtAll(owner, 'whatsapp-unlinked');
  const now = await expectCall<WhatsAppState>(owner, 200, 'GET', '/messaging/whatsapp');
  expect(now.optIns.count).toBe(1);

  await admin.goto(`${urls().admin}/whatsapp`);
  await expect(admin.locator(`[data-clinic="${clinic().tenantId}"]`)).toBeVisible();
  await lookAtAll(admin, 'platform-attention');
});
