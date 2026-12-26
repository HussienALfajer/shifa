// Slice A-10-05: the voice of the waiting room against the built API and a real database (spec A-10
// criteria 8–11, 24–30, 35–39, 43 as seen on screen), with a pack of tones. The thirty-first
// seeded clinic holds the A-05 world. (1) the owner prepares the rooms before any pack is
// published; (2) the eighth super admin uploads a pack the machine refuses, then a good one, and
// hears it by keyboard; (3) publishes it once all it needs is approved; (4) the owner switches the
// voice on, and another open page takes the change by itself; (5) a call stands in «سجل النداءات».
// In order. Every screen looked at is axe clean in light and dark, at the drawings' three widths.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import {
  REQUIRED_VOICE_CLIPS,
  type TotpEnrolStart,
  type VoiceClipList,
  type VoicePackHead,
  type VoicePackList,
} from '@shifa/contracts';
import { SPOILT, tonePack } from '@shifa/voice-pack/testing';
import { type A05World, command, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الصوت';
const REVIEWER = 'مستمع تجريبي';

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
let admin: Page;
let world: A05World;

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
    await look(page, `a10-${name}-${size}`);
  }
}

const part = (page: Page, id: string) => page.getByTestId(`voice-${id}`);
const room = (name: string) => owner.getByRole('listitem', { name, exact: true });

test.beforeAll(async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext(DESKTOP);
    context.setDefaultTimeout(20_000);
    contexts.push(context);
    return context.newPage();
  };
  [owner, doctor, admin] = [await open(), await open(), await open()];
  const clinic = seeded().clinics[30]?.owner;
  if (!clinic) throw new Error('the thirty-first seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(
    owner,
    async (member) => {
      await doctor.goto(`${urls().clinic}/sign-in`);
      await consumeSetupLink(doctor, new URL(member.link).hash.slice(1), PASSWORD);
      await enrol(doctor);
    },
    2027_01_05,
  );
  for (const name of ['العيادة 3', 'المختبر', 'غرفة الليزر']) {
    await expectCall(owner, 201, 'POST', '/scheduling/rooms', {
      branchId: world.branchId,
      name,
      kind: 'room',
    });
  }
  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().packsAdmin.token, PASSWORD);
  await enrol(admin);
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) before a pack is published the rooms are prepared, and nothing is switched on', async () => {
  await owner.goto(`${urls().clinic}/settings/screens`);
  await owner.getByRole('tab', { name: 'الصوت', exact: true }).click();
  await expect(owner.getByRole('heading', { name: 'الصوت', level: 1 })).toBeVisible();
  await expect(part(owner, 'no-pack')).toContainText('الأصوات قيد المراجعة');
  await expect(part(owner, 'call').getByRole('switch')).toBeDisabled();
  await owner.getByRole('button', { name: /^استخدم المقترحين/ }).click();
  await expect(room('المختبر').getByRole('combobox')).toHaveValue('المختبر');
  await lookAtAll(owner, 'voice-no-pack');
  await owner.getByRole('button', { name: 'احفظ' }).click();
  await expect(part(owner, 'saved')).toBeVisible();
  await owner.reload();
  await expect(room('العيادة 3').getByRole('combobox')).toHaveValue('العيادة رقم 3');
});

const upload = (version: string, archive: Buffer) =>
  admin.getByTestId('pack-file').setInputFiles({
    name: `voice-pack-${version}.tar`,
    mimeType: 'application/x-tar',
    buffer: archive,
  });

test('(2) a refused pack names its sounds; a good one is heard by keyboard', async () => {
  await admin.goto(`${urls().admin}/voice-packs`);
  await expect(admin.getByRole('heading', { name: 'لا حزمة صوت بعد' })).toBeVisible();
  await lookAtAll(admin, 'packs-none');
  await admin.getByRole('button', { name: 'ارفع حزمة' }).click();
  await look(admin, 'a10-packs-upload');
  await upload(
    '2026.8',
    tonePack('2026.8', {}, (clips) =>
      clips.map((c) => (c.key === 'n.47' ? { ...c, bytes: SPOILT.silent } : c)),
    ),
  );
  const dialog = admin.getByRole('dialog');
  await expect(dialog.getByTestId('pack-problems')).toContainText('47', { timeout: 60_000 });
  await look(admin, 'a10-packs-refused');
  await dialog.getByRole('button', { name: 'اختر ملفًا آخر' }).click();
  await upload('2026.9', tonePack('2026.9'));
  await expect(admin.getByTestId('pack-listen')).toBeVisible({ timeout: 60_000 });
  await expect(admin.getByTestId('pack-2026.9')).toHaveAttribute('data-state', 'in_review');

  await admin.getByRole('textbox', { name: 'اسم المستمع' }).fill(REVIEWER);
  const player = admin.getByTestId('pack-player');
  const right = player.getByRole('button', { name: 'صحيح', exact: true });
  const first = await player.getAttribute('data-clip');
  await player.focus();
  await expect(right).toBeDisabled();
  await admin.keyboard.press('1');
  await expect(player).toHaveAttribute('data-clip', first ?? '');
  await admin.keyboard.press('Space');
  await expect(right).toBeEnabled({ timeout: 15_000 });
  await admin.keyboard.press('1');
  await expect(player).not.toHaveAttribute('data-clip', first ?? '');
  await expect(player).toBeFocused();
  await admin.keyboard.press('2');
  await expect(player.getByText('سُجّل «انظر إلى الشاشة» خطأ.')).toBeVisible();
  await expect(admin.getByTestId('pack-wrong')).toContainText('صوت خاطئ واحد يمنع النشر');
  await lookAtAll(admin, 'packs-review');
});

/** Every clip a publishing needs, marked «صحيح» through the API. */
async function approveNeeded(pack: VoicePackHead) {
  const hashes = new Map<string, string>();
  let cursor: string | null = null;
  do {
    const next: string = cursor === null ? '' : `&cursor=${encodeURIComponent(cursor)}`;
    const page: VoiceClipList = await expectCall<VoiceClipList>(
      admin,
      200,
      'GET',
      `/platform/voice-packs/${pack.id}/clips?mark=all${next}`,
    );
    for (const { key, sha256 } of page.items) hashes.set(key, sha256);
    cursor = page.nextCursor;
  } while (cursor !== null);
  for (const { key } of REQUIRED_VOICE_CLIPS) {
    await expectCall(admin, 200, 'PUT', `/platform/voice-packs/${pack.id}/clips/${key}/mark`, {
      verdict: 'right',
      sha256: hashes.get(key),
      playedToEnd: true,
      reviewer: REVIEWER,
    });
  }
}

test('(3) it is published once all it needs is approved', async () => {
  await expect(admin.getByRole('button', { name: 'انشرها لكل العيادات' })).toBeDisabled();
  const { items } = await expectCall<VoicePackList>(admin, 200, 'GET', '/platform/voice-packs');
  const pack = items.find((p) => p.version === '2026.9');
  if (!pack) throw new Error('the uploaded pack is missing');
  await approveNeeded(pack);
  await admin.reload();
  await admin.getByRole('button', { name: 'انشرها لكل العيادات' }).click();
  await look(admin, 'a10-packs-publish');
  await admin.getByRole('alertdialog').getByRole('button', { name: 'انشرها' }).click();
  await expect(admin.getByTestId('pack-2026.9')).toHaveAttribute('data-state', 'published');
  await admin.getByRole('radio', { name: 'صحيحة' }).click();
  await expect(admin.getByRole('button', { name: /^أوقفه/ }).first()).toBeVisible();
  await lookAtAll(admin, 'packs-published');
});

test('(4) the owner switches it on, and another open page takes the change', async () => {
  const other = await contexts[0]?.newPage();
  if (!other) throw new Error('no context');
  await owner.goto(`${urls().clinic}/settings/voice`);
  await expect(part(owner, 'call')).toBeVisible();
  await other.goto(`${urls().clinic}/settings/voice`);
  const otherSwitch = part(other, 'call').getByRole('switch');
  await expect(otherSwitch).not.toBeChecked();

  const listen = room('المختبر').getByRole('button', { name: /^استمع/ });
  await listen.click();
  await expect(room('المختبر').getByRole('button', { name: /^أوقف|^إيقاف/ })).toBeVisible();
  await expect(listen).toBeVisible({ timeout: 10_000 });

  await part(owner, 'call').getByRole('switch').click();
  const window = owner.getByRole('listitem', { name: 'نافذة الاستقبال' }).getByRole('switch');
  await window.click();
  await expect(part(owner, 'none-speaks')).toBeVisible();
  await window.click();
  await expect(part(owner, 'none-speaks')).toHaveCount(0);
  await owner.getByRole('button', { name: 'أضف فترة' }).click();
  await owner.getByTestId('voice-period').getByRole('checkbox', { name: 'صامت' }).click();
  await lookAtAll(owner, 'voice');
  await owner.getByRole('button', { name: 'احفظ' }).click();
  await expect(part(owner, 'saved')).toBeVisible();
  await expect(otherSwitch).toBeChecked({ timeout: 10_000 });
  await expect(other.getByTestId('voice-period')).toHaveCount(1);

  // Both change the same phrase: the second to save is asked.
  const phrase = async (page: Page, name: string) => {
    const field = page
      .getByRole('listitem', { name: 'غرفة الليزر', exact: true })
      .getByRole('combobox');
    await field.fill(name);
    await page.getByRole('option', { name, exact: true }).click();
  };
  await phrase(other, 'غرفة الإجراءات');
  await phrase(owner, 'غرفة المعاينة');
  await owner.getByRole('button', { name: 'احفظ' }).click();
  await expect(part(owner, 'saved')).toBeVisible();
  await expect(part(other, 'stale')).toContainText('«غرفة المعاينة»', { timeout: 10_000 });
  await lookAtAll(other, 'voice-stale');
  await other.getByRole('button', { name: 'خذ تعديله كله' }).click();
  await expect(part(other, 'stale')).toHaveCount(0);
  await other.close();
});

test('(5) a call stands in the log with what became of it; the doctor sees their own', async () => {
  for (const booking of world.bookings.slice(0, 2)) {
    await expectCall(owner, 200, 'POST', `/appointments/${booking.id}/arrive`, command());
  }
  await doctor.goto(`${urls().clinic}/queue/mine`);
  await doctor.getByRole('button', { name: /^التالي: / }).click();
  // The Toast itself: for a moment its screen-reader copy, outside this region, holds the same words.
  const toasts = doctor.getByRole('region', { name: 'الإشعارات', exact: true });
  await expect(toasts.getByText(/^نُودي الرقم /)).toBeVisible();

  await owner.goto(`${urls().clinic}/queue`);
  await owner.getByRole('link', { name: 'سجل النداءات' }).click();
  await expect(owner.getByRole('heading', { name: 'سجل النداءات', level: 1 })).toBeVisible();
  await expect(owner.getByTestId('call-row')).toHaveCount(1);
  await expect(owner.getByTestId('call-row')).toContainText(world.doctor.name);
  await lookAtAll(owner, 'calls');
  await owner.getByRole('checkbox', { name: 'ما لم يُسمع فقط' }).click();
  await expect(owner.getByTestId('call-row').or(owner.getByText('كل النداءات سُمعت'))).toBeVisible();

  await doctor.getByRole('link', { name: 'سجل نداءاتي' }).click();
  await expect(doctor.getByRole('heading', { name: 'سجل نداءاتي', level: 1 })).toBeVisible();
  await expect(doctor.getByTestId('call-row')).toHaveCount(1);
  await lookAtAll(doctor, 'calls-mine');
});
