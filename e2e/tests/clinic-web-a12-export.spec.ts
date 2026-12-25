// Slice A-12-06: the full export of a clinic on clinic web against the built API, a real database and
// real storage (spec A-12 criteria 32–42 as seen on screen; drawing `A12Export`; OD-274). In the
// thirty-third seeded clinic, in order: (1) the owner starts an export with a password of their own
// and a code; (2) downloads it once it is ready, and the file opens with that password alone; (3) the
// twelfth super admin suspends the clinic, and its owner finds this page open and no other, and
// downloads again. Every screen is axe clean in light and dark. The archive is opened in memory only.
import { devices, expect, type Page, test } from '@playwright/test';
import type { BranchList, PatientChart, TotpEnrolStart } from '@shifa/contracts';
import { createRandom, generatePersonName, generatePhone } from '@shifa/testing';
import { openZip } from '../../apps/api/test/exports/zip-reader.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, sessionOf } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلة-التصدير';
// A seed no other journey or seed script uses: equal seeds give equal phones (409 on consume).
const random = createRandom(2027_01_15);
const patient = generatePersonName(random, { sex: 'female', adult: true, region: 'aleppo' });

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const PAGE = '/settings/export';
/** Typed by the owner; of this run only. */
const ARCHIVE = `e2e-${crypto.randomUUID()}`;
let owner: Page;
let admin: Page;
let totpKey = '';
let tenantId = '';

async function enrolled(page: Page, base: string, token: string): Promise<string> {
  await page.goto(`${base}/sign-in`);
  await consumeSetupLink(page, token, PASSWORD);
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
  return start.manualKey;
}

test.beforeAll(async ({ browser }) => {
  const context = () =>
    browser.newContext({
      ...devices['Desktop Chrome'],
      locale: 'ar-SY',
      serviceWorkers: 'block',
      acceptDownloads: true,
      viewport: WIDE,
    });
  owner = await (await context()).newPage();
  admin = await (await context()).newPage();
  const clinic = seeded().clinics[32];
  if (!clinic) throw new Error('the thirty-third seeded clinic is missing');
  ({ tenantId } = clinic);
  [totpKey] = await Promise.all([
    enrolled(owner, urls().clinic, clinic.owner.token),
    enrolled(admin, urls().admin, seeded().exportAdmin.token),
  ]);
  const { active } = await expectCall<BranchList>(owner, 200, 'GET', '/branches');
  if (!active[0]) throw new Error('the clinic has no branch');
  await expectCall(owner, 200, 'POST', '/me/switch', { tenantId, branchId: active[0].id });
  await expectCall<PatientChart>(owner, 201, 'POST', '/patients', {
    id: crypto.randomUUID(),
    givenName: patient.given,
    familyName: patient.family,
    contactPhone: generatePhone(random, 'SY'),
    sex: 'female',
    age: { value: 34, unit: 'years' },
  });
});

const WIDE = { width: 1440, height: 1000 };
/** The same screen on a tablet and on a phone too. */
async function lookEach(name: string) {
  await look(owner, name);
  await owner.setViewportSize({ width: 820, height: 1180 });
  await look(owner, `${name}-tablet`);
  await owner.setViewportSize({ width: 390, height: 844 });
  await look(owner, `${name}-phone`);
  await owner.setViewportSize(WIDE);
}

const job = () => owner.getByTestId('export-job');

/** Downloads the first part through the page. */
async function download(name: string): Promise<Buffer> {
  const [file] = await Promise.all([
    owner.waitForEvent('download'),
    owner.getByRole('button', { name }).click(),
  ]);
  const chunks: Buffer[] = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

test('(1) the owner starts an export with a password and a code', async () => {
  await owner.goto(`${urls().clinic}/settings`);
  await owner.getByRole('link', { name: 'تصدير بيانات العيادة' }).click();
  await expect(
    owner.getByRole('heading', { name: 'تصدير بيانات العيادة', level: 1 }),
  ).toBeVisible();
  await lookEach('a12-export-page');
  await owner.getByRole('button', { name: 'ابدأ التصدير' }).click();
  const first = owner.getByRole('dialog', { name: 'كلمة مرور الأرشيف' });
  // A suggested one is shown to copy, and typed again by the person; this journey types its own.
  await first.getByRole('button', { name: 'اقترح كلمة قوية' }).click();
  await expect(first.getByRole('button', { name: 'التالي' })).toBeDisabled();
  await look(owner, 'a12-export-password');
  await first.getByLabel('كلمة المرور', { exact: true }).fill(ARCHIVE);
  await first.getByLabel('أعد كتابتها').fill(ARCHIVE);
  await first.getByRole('button', { name: 'التالي' }).click();
  const second = owner.getByRole('dialog', { name: 'تأكيد الهوية' });
  await second.getByLabel('كلمة مرور حسابك').fill(PASSWORD);
  await second.getByLabel('رمز تطبيق المصادقة').fill(await nextCode(totpKey));
  await look(owner, 'a12-export-confirm');
  await second.getByRole('button', { name: 'ابدأ التصدير' }).click();
  await expect(second).toHaveCount(0);
  await expect(job()).toBeVisible();
});

test('(2) downloads it, and only its password opens it', async () => {
  await expect(job()).toContainText('التصدير جاهز', { timeout: 120_000 });
  await expect(owner.getByTestId('export-part')).toHaveCount(1);
  await lookEach('a12-export-ready');
  const file = await download('نزّل الجزء 1');
  const entries = openZip(file, ARCHIVE);
  const patients = [...entries].find(([name]) => name.endsWith('/patient.csv'));
  // As booleans: a failure must not print what the archive holds.
  expect(patients?.[1].content.toString('utf8').includes(patient.family)).toBe(true);
  expect([...entries.keys()].some((name) => name.endsWith('.xlsx'))).toBe(true);
  expect(file.includes(Buffer.from(patient.family, 'utf8'))).toBe(false);
  expect(() => openZip(file, `${ARCHIVE}x`)).toThrow('wrong password');
  await expect(owner.getByTestId('export-log')).toContainText('نُزّل');
});

test('(3) the owner of a suspended clinic has this page and no other', async () => {
  await expectCall(admin, 200, 'PATCH', `/platform/clinics/${tenantId}`, { status: 'suspended' });
  await owner.goto(`${urls().clinic}/patients`);
  if (new URL(owner.url()).pathname === '/choose')
    await owner.getByTestId('clinic-card').filter({ hasText: 'يمكنك تصدير بياناتها' }).click();
  await expect(owner).toHaveURL(`${urls().clinic}${PAGE}`);
  await expect(owner.getByText('العيادة موقوفة: عيادة رحلات التصدير')).toBeVisible();
  await expect(owner.getByRole('navigation')).toHaveCount(0);
  expect((await sessionOf(owner)).suspended).toBe(true);
  await lookEach('a12-export-suspended');
  const file = await download('نزّل ثانية الجزء 1');
  expect(openZip(file, ARCHIVE).size > 0).toBe(true);
  await owner.goto(`${urls().clinic}/reports`);
  await expect(owner).toHaveURL(`${urls().clinic}${PAGE}`);
});
