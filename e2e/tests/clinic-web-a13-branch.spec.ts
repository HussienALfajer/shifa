// Slice A-13-04: the page after a change of branch, and after an automatic sign-out, on clinic web
// against the built API and a real database (spec A-13 criteria 10 to 13 and 16 to 18). The
// thirty-eighth seeded clinic has two branches; one person is a doctor in the first and works at
// reception in the second. (1) the queue stays open in the other branch, with that branch's numbers;
// (2) a page of the doctor's work leads home there and says why; (3) an open visit stays in its branch,
// saved; (4) the owner's unsaved settings are asked about before the switch; (5) a second tab follows, and
// goes home when something was typed in it; (6) an idle sign-out leads back to the page, once; (7) so
// does a television's pairing link opened signed out. In order. Every screen looked at is axe clean in
// light and dark, at the drawing's widths.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { Branch, MemberAdded, TotpEnrolStart, Visit } from '@shifa/contracts';
import { type A05World, newPerson, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import {
  consumeSetupLink,
  expectCall,
  expireSession,
  registerDevice,
  sessionOf,
} from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { passChallenge, signInThroughScreen } from '../support/screens.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الفرعين';
const SECOND = 'فرع اعزاز';
const COMPLAINT = 'ألم في الحلق منذ يومين.';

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
let member: Page;
let world: A05World;
let main = '';
let second = '';
const keys = { owner: '', member: '' };
const phones = { owner: '', member: '' };

async function enrol(page: Page): Promise<string> {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
  return start.manualKey;
}

async function lookAtAll(page: Page, name: string) {
  for (const [size, width, height] of [
    ['phone', 390, 844],
    ['tablet', 768, 1024],
    ['desktop', 1280, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await look(page, `a13-${name}-${size}`);
  }
}

async function switchTo(page: Page, branch: string) {
  await page.getByTestId('clinic-switcher').click();
  await page.getByRole('menu').getByRole('menuitemradio', { name: branch }).click();
}

const inBranch = (page: Page, branch: string) =>
  expect(page.getByTestId('clinic-switcher')).toContainText(branch);

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    context.setDefaultTimeout(20_000);
    contexts.push(context);
    return context.newPage();
  };
  [owner, member] = [await open(), await open()];
  const doctor = await open();
  const clinic = seeded().clinics[37]?.owner;
  if (!clinic) throw new Error('the thirty-eighth seeded clinic is missing');
  phones.owner = clinic.phone;
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  keys.owner = await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(
    owner,
    async (added) => {
      await doctor.goto(`${urls().clinic}/sign-in`);
      await consumeSetupLink(doctor, new URL(added.link).hash.slice(1), PASSWORD);
      await enrol(doctor);
    },
    2027_01_16,
  );
  const { active } = await expectCall<{ active: Branch[] }>(owner, 200, 'GET', '/branches');
  main = active.find((b) => b.id === world.branchId)?.name ?? '';
  second = (await expectCall<Branch>(owner, 201, 'POST', '/branches', { name: SECOND })).id;
  const who = newPerson();
  phones.member = who.phone;
  const added = await expectCall<MemberAdded>(owner, 201, 'POST', '/team/members', {
    name: `د. ${who.given} ${who.family}`,
    phone: who.phone,
    roles: [
      { role: 'doctor', branchId: world.branchId },
      { role: 'receptionist', branchId: second },
    ],
  });
  await member.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(member, new URL(added.link.url).hash.slice(1), PASSWORD);
  keys.member = await enrol(member);
  await expectCall(member, 200, 'POST', '/me/switch', {
    tenantId: (await sessionOf(owner)).tenantId,
    branchId: world.branchId,
  });
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the queue stays open in the other branch, with its own numbers', async () => {
  await owner.goto(`${urls().clinic}/queue`);
  await inBranch(owner, main);
  const booked = world.bookings[0]?.patient.displayName ?? '';
  await expect(owner.getByText(booked).first()).toBeVisible();
  await switchTo(owner, SECOND);
  await inBranch(owner, SECOND);
  await expect(owner).toHaveURL(`${urls().clinic}/queue`);
  await expect(owner.getByRole('heading', { name: 'الدور اليوم', level: 1 })).toBeVisible();
  await expect(owner.getByText(booked)).toHaveCount(0);
  await expect(owner.getByTestId('clinic-switcher')).toBeFocused();
  await look(owner, 'a13-queue-other-branch');
  // The chart is the clinic's: it stays too, at its tab.
  await owner.goto(`${urls().clinic}/patients/${world.charts[0]?.id ?? ''}`);
  await switchTo(owner, main);
  await inBranch(owner, main);
  await expect(owner).toHaveURL(new RegExp(`/patients/${world.charts[0]?.id ?? ''}`));
});

test('(2) a page that is not open in the other branch leads home and says why', async () => {
  await member.goto(`${urls().clinic}/account/phrases`);
  await expect(member.getByRole('heading', { name: 'عباراتي', level: 1 })).toBeVisible();
  await switchTo(member, SECOND);
  await expect(member).toHaveURL(`${urls().clinic}/`);
  await expect(member.getByText(`صفحة «عباراتي» غير مفتوحة لك في ${SECOND}`)).toBeVisible();
  await expect(member.getByText(/^دورك في هذا الفرع: موظف استقبال\./)).toBeVisible();
  await lookAtAll(member, 'closed');
  await member.getByRole('button', { name: 'إغلاق التنبيه' }).click();
  await expect(member.getByText('غير مفتوحة لك')).toHaveCount(0);
  await switchTo(member, main);
  await inBranch(member, main);
});

test('(3) an open visit stays in its branch, and what was typed is saved', async () => {
  const visit = await expectCall<Visit>(member, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: world.charts[4]?.id,
    visitTypeId: world.type.id,
    branchId: world.branchId,
  });
  await member.goto(`${urls().clinic}/visits/${visit.id}`);
  const field = member.getByRole('group', { name: /^الشكوى/ }).getByRole('textbox');
  await field.fill(COMPLAINT);
  await switchTo(member, SECOND);
  await expect(member.getByText(`بقيت الزيارة في ${main}`)).toBeVisible();
  await expect(member.getByText('كل ما كتبته محفوظ. عد إلى ذلك الفرع للمتابعة.')).toBeVisible();
  await expect(member).toHaveURL(`${urls().clinic}/`);
  await lookAtAll(member, 'visit-left');
  await switchTo(member, main);
  await inBranch(member, main);
  const kept = await expectCall<Visit>(member, 200, 'GET', `/clinical/visits/${visit.id}`);
  expect(kept.sections.some((s) => s.text === COMPLAINT)).toBe(true);
});

test('(4) unsaved settings are asked about before the switch', async () => {
  await owner.goto(`${urls().clinic}/billing/settings`);
  await owner.getByLabel('وحدة الليرة السورية').fill('25');
  await switchTo(owner, SECOND);
  const question = owner.getByRole('alertdialog');
  await expect(question).toContainText(`الانتقال إلى ${SECOND} دون حفظ؟`);
  await expect(question.getByRole('button', { name: `ابقَ في ${main}` })).toBeFocused();
  await lookAtAll(owner, 'question');
  await question.getByRole('button', { name: `ابقَ في ${main}` }).click();
  await expect(question).toHaveCount(0);
  await expect(owner.getByLabel('وحدة الليرة السورية')).toHaveValue('25');
  expect((await sessionOf(owner)).branchId).toBe(world.branchId);
  await switchTo(owner, SECOND);
  await question.getByRole('button', { name: 'انتقل دون حفظ' }).click();
  await inBranch(owner, SECOND);
  await expect(owner).toHaveURL(`${urls().clinic}/billing/settings`);
  await expect(owner.getByLabel('وحدة الليرة السورية')).not.toHaveValue('25');
  await expect(owner.getByRole('alertdialog')).toHaveCount(0);
});

test('(5) a second tab follows, and goes home when something was typed in it', async () => {
  const other = await owner.context().newPage();
  await other.goto(`${urls().clinic}/queue`);
  await inBranch(other, SECOND);
  await switchTo(owner, main);
  await inBranch(other, main);
  await expect(other).toHaveURL(`${urls().clinic}/queue`);
  await expect(other.getByText(/أنت الآن في/).first()).toBeVisible();
  await owner.getByLabel('وحدة الليرة السورية').fill('50');
  await switchTo(other, SECOND);
  await inBranch(owner, SECOND);
  await expect(owner).toHaveURL(`${urls().clinic}/`);
  await other.close();
});

test('(6) an idle sign-out leads the same person back to the page, once', async () => {
  const base = urls().clinic;
  const chart = `${base}/patients/${world.charts[1]?.id ?? ''}`;
  await member.goto(chart);
  await inBranch(member, main);
  // What the chart still reads as it opens is activity, and would undo the two hours.
  await member.waitForLoadState('networkidle');
  await expireSession((await sessionOf(member)).sessionId);
  // The page hears it from the next thing it asks.
  await member.getByRole('tab', { name: 'المواعيد' }).click();
  await expect(member.getByTestId('sign-in-reason')).toContainText('خرجت تلقائياً');
  await signInThroughScreen(member, base, phones.member, PASSWORD);
  await passChallenge(member, keys.member);
  // Two branches, so the person says which.
  await expect(member).toHaveURL(`${base}/choose`);
  await member.getByTestId('clinic-card').click();
  await member.getByTestId('branch-card').filter({ hasText: main }).click();
  await expect(member).toHaveURL(new RegExp(`/patients/${world.charts[1]?.id ?? ''}`));
  await inBranch(member, main);
  expect(await member.evaluate(() => sessionStorage.getItem('shifa:return'))).toBeNull();
  await member.goto(`${base}/`);
  await expect(member).toHaveURL(`${base}/`);
});

test('(7) a television’s link opened signed out is followed after signing in', async ({
  browser,
}) => {
  const base = urls().clinic;
  const context = await browser.newContext(DESKTOP);
  contexts.push(context);
  const page = await context.newPage();
  await page.goto(`${base}/settings/screens/add?code=123456`);
  await expect(page).toHaveURL(new RegExp(`^${base}/sign-in`));
  await page.getByLabel('رقم الهاتف', { exact: true }).fill(phones.owner);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'دخول', exact: true }).click();
  await passChallenge(page, keys.owner);
  await expect(page).toHaveURL(new RegExp(`/settings/screens/add\\?code=`));
});
