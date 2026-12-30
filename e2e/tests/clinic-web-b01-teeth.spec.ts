// Slice B-01-05: a dentist records on the teeth inside the visit, against the built API and a real
// database (spec B-01a criteria 8 to 12, 14, 17 to 20, 22 and 23 as seen on screen). The fortieth
// seeded clinic holds the dental world of seed-teeth.ts. (1) the tasks of the trial S8 on an empty
// mouth, and one undo; (2) a child's milk tooth and its favourites; (3) «تم اليوم», and an extraction
// of a patient on an anticoagulant; (4) the network goes, the page is lost, and what was recorded
// comes back and goes by itself, unreadable on the disk; (5) two browsers on one tooth, compared;
// (6) the assistant the owner allowed; (7) a phone; (8) the patient's file, read only; (9) signing;
// (10) the solid mouth, once, without a graphics card; (11) the
// assistant's switch on the team page, and the entitlement and the diagnoses in admin web. In order (the links are one-time). Every
// screen looked at is axe clean in light and dark. The flat mouth is pressed: it draws at once.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { Mouth, TotpEnrolStart, Visit } from '@shifa/contracts';
import { linkPlatform } from '../scripts/seed-a11.ts';
import { type DentalPatient, type DentalWorld, seedTeeth, teethOf } from '../scripts/seed-teeth.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice, signInInPage } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الأسنان';

test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

const DESKTOP = {
  ...devices['Desktop Chrome'],
  locale: 'ar-SY',
  serviceWorkers: 'block' as const,
  viewport: { width: 1366, height: 900 },
};
const contexts: BrowserContext[] = [];
let world: DentalWorld;
let owner: Page;
let admin: Page;
let dentist: Page;
/** The same dentist in another browser. */
let tablet: Page;

async function enrol(page: Page): Promise<string> {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
  return start.manualKey;
}

const tooth = (page: Page, n: number) => page.locator(`[data-tooth="${String(n)}"]`);
const card = (page: Page) => page.locator('[data-slot="tooth-card"]');
const line = (page: Page) => page.getByTestId('teeth-line');
const state = (page: Page) => page.getByTestId('teeth-state');
const saved = (page: Page) => expect(state(page)).toHaveAttribute('data-state', 'saved');
const row = (page: Page, item: string) =>
  page.getByTestId('tooth-record').filter({ hasText: item });
const item = (page: Page, name: string) =>
  page.locator('[data-slot="item-picker"]').getByRole('button', { name, exact: true });
const layer = (page: Page, name: 'موجود في الفم' | 'علاج مخطط له') =>
  page.getByRole('radiogroup', { name: 'ماذا تسجّل' }).getByText(name, { exact: true }).click();
async function pick(page: Page, ...surfaces: string[]) {
  for (const name of surfaces)
    await card(page)
      .getByRole('button', { name: new RegExp(`^${name}`) })
      .click();
}

/** `timeout`: the solid mouth is drawn by the processor here, no machine of CI has a graphics card. */
async function open(page: Page, { visitId }: DentalPatient, timeout = 5000) {
  await page.goto(`${urls().clinic}/visits/${visitId}`);
  await expect(page.getByTestId('teeth')).toBeVisible();
  await expect(tooth(page, 11).or(tooth(page, 51))).toBeVisible({ timeout });
}

/** What stands in the mouth, as the server has it: «36 caries O existing». */
async function standing({ chart }: DentalPatient): Promise<string[]> {
  const mouth = await expectCall<Mouth>(
    world.dentistPage,
    200,
    'GET',
    `/clinical/patients/${chart.id}/teeth`,
  );
  return mouth.records
    .filter((r) => r.ended === null)
    .map((r) => [r.tooth ?? r.area, r.item, r.surfaces.join(''), r.status].join(' '));
}

/** Everything the browser keeps of the clinic, as one could read it off the disk. */
const onDisk = (page: Page) =>
  page.evaluate(async () => {
    const read = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => {
          resolve(request.result);
        };
        request.onerror = () => {
          reject(new Error('read'));
        };
      });
    const latin = new TextDecoder('utf-8');
    const found: string[] = [];
    for (const { name } of await indexedDB.databases()) {
      if (!name?.startsWith('shifa-drafts:')) continue;
      const db = await read(indexedDB.open(name));
      for (const table of db.objectStoreNames) {
        const rows = (await read(db.transaction(table).objectStore(table).getAll())) as {
          box: { data: ArrayBuffer };
        }[];
        found.push(...rows.map((r) => JSON.stringify(r) + latin.decode(r.box.data)));
      }
      db.close();
    }
    return found;
  });

test.beforeAll(async ({ browser }) => {
  const page = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    context.setDefaultTimeout(30_000);
    await context.addInitScript(() => {
      if (localStorage.getItem('shifa.mouth.drawing') === null)
        localStorage.setItem('shifa.mouth.drawing', 'flat');
    });
    return context.newPage();
  };
  const clinic = seeded().clinics[39];
  if (!clinic) throw new Error('the fortieth seeded clinic is missing');
  [owner, admin] = [await page(), await page()];
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.owner.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  await admin.goto(`${urls().admin}/sign-in`);
  await consumeSetupLink(admin, seeded().dentalAdmin.token, PASSWORD);
  await enrol(admin);
  await linkPlatform(admin);
  let dentistKey = '';
  world = await seedTeeth({
    owner,
    admin,
    clinicId: clinic.tenantId,
    seed: 2027_06_05,
    join: async (member) => {
      const own = await page();
      await own.goto(`${urls().clinic}/sign-in`);
      const token = new URL(member.link).hash.slice(1);
      const session = await consumeSetupLink(own, token, PASSWORD);
      if (session.mfaRequired && session.mfa !== 'verified') dentistKey = await enrol(own);
      return own;
    },
  });
  dentist = world.dentistPage;
  tablet = await page();
  await tablet.goto(`${urls().clinic}/sign-in`);
  await expect(tablet.getByRole('heading', { level: 1 })).toBeVisible();
  await signInInPage(tablet, world.dentist.phone, PASSWORD);
  if (dentistKey !== '')
    await expectCall(tablet, 200, 'POST', '/auth/mfa/challenge', {
      code: await nextCode(dentistKey),
    });
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) the tasks of the trial, on a mouth with nothing recorded, and one undo', async () => {
  const page = dentist;
  await open(page, world.fresh);
  await look(page, 'b01-teeth-empty');

  await tooth(page, 36).click();
  await pick(page, 'الإطباقي');
  await item(page, 'نخر').click();
  await expect(line(page)).toHaveText(/^سُجّل: السن 36، نخر/);

  await tooth(page, 16).click();
  await card(page).getByRole('button', { name: 'MOD' }).click();
  await item(page, 'حشوة').click();
  await tooth(page, 12).click();
  await item(page, 'غير موجود').click();
  await tooth(page, 46).click();
  await item(page, 'مقلوع').click();
  await row(page, 'مقلوع').getByRole('button', { name: 'من قبل خارج العيادة' }).click();

  // By its number; treated before, and a crown planned.
  await page.keyboard.type('26');
  await expect(card(page)).toContainText('26');
  await item(page, 'معالجة لبّية').click();
  await layer(page, 'علاج مخطط له');
  await item(page, 'تاج').click();
  await expect(row(page, 'تاج')).toContainText('مخطط له');

  // A tooth that is not there, then the bridge over it.
  await layer(page, 'موجود في الفم');
  await tooth(page, 45).click();
  await item(page, 'غير موجود').click();
  await tooth(page, 35).click();
  await item(page, 'غير موجود').click();
  await layer(page, 'علاج مخطط له');
  await item(page, 'جسر').click();
  await tooth(page, 34).click();
  await tooth(page, 36).click();
  await expect(page.getByTestId('bridge-maker')).toContainText('35');
  await look(page, 'b01-teeth-bridge');
  await page.getByRole('button', { name: 'سجّل الجسر' }).click();
  await expect(page.getByTestId('bridge-maker')).toHaveCount(0);

  // The wrong tooth, taken off; and one press too many, undone.
  await layer(page, 'موجود في الفم');
  await tooth(page, 24).click();
  await pick(page, 'الإطباقي');
  await item(page, 'نخر').click();
  await page.getByRole('button', { name: 'حذف نخر' }).click();
  await expect(line(page)).toHaveText(/^حُذف/);
  await tooth(page, 21).click();
  await item(page, 'تاج').click();
  await page.getByRole('button', { name: 'تراجع' }).click();
  await expect(line(page)).toHaveText(/^أُلغي ما يلي/);

  await saved(page);
  expect((await standing(world.fresh)).sort()).toEqual(
    [
      '36 caries O finding',
      '16 filling MOD existing',
      '12 missing  finding',
      '46 extracted  elsewhere',
      '26 root_canal  existing',
      '26 crown  planned',
      '45 missing  finding',
      '35 missing  finding',
      '34 bridge  planned',
      '35 bridge  planned',
      '36 bridge  planned',
    ].sort(),
  );
});

test('(2) a child: the milk tooth, with the favourites that are for it', async () => {
  const page = dentist;
  await open(page, world.child);
  await tooth(page, 16).click();
  await expect(item(page, 'زرعة')).toBeVisible();
  await tooth(page, 75).click();
  await expect(page.getByRole('tab', { name: 'مفضلتي للأطفال' })).toBeVisible();
  await expect(item(page, 'بتر اللب')).toBeVisible();
  await expect(item(page, 'زرعة')).toHaveCount(0);
  await pick(page, 'الإطباقي');
  await item(page, 'نخر').click();
  await saved(page);
  expect(await standing(world.child)).toEqual(['75 caries O finding']);
  await look(page, 'b01-teeth-child');
});

test('(3) «تم اليوم», and the extraction of a patient on an anticoagulant', async () => {
  const page = dentist;
  await open(page, world.records);
  await tooth(page, 46).click();
  await look(page, 'b01-teeth-records');
  await row(page, 'معالجة لبّية').getByRole('button', { name: 'تم اليوم' }).click();
  // No consent was signed for it: it is asked about, and never stops the work (B-02-10).
  await expect(page.getByRole('dialog')).toContainText('لا موافقة موقّعة');
  await page.getByRole('button', { name: 'متابعة دون موافقة' }).click();
  await expect(line(page)).toContainText('تم اليوم: ');

  await tooth(page, 27).click();
  await layer(page, 'علاج مخطط له');
  await item(page, 'مقلوع').or(item(page, 'قلع')).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('المريض يأخذ وارفارين');
  await expect(dialog.getByRole('button', { name: 'خطّط للقلع' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'كسر لا يمكن ترميمه' }).click();
  await look(page, 'b01-teeth-extraction');
  await dialog.getByRole('button', { name: 'خطّط للقلع' }).click();
  await expect(dialog).toHaveCount(0);
  await saved(page);
  const now = await standing(world.records);
  expect(now).toContain('46 root_canal  done_here');
  expect(now).toContain('27 extracted  planned');
});

test('(4) without a network it is kept here unreadable, survives the page, and goes by itself', async () => {
  const page = dentist;
  await open(page, world.records);
  await page.context().setOffline(true);
  await expect(page.getByText('لا شبكة الآن، والتسجيل مستمر')).toBeVisible();
  await tooth(page, 31).click();
  await item(page, 'تاج').click();
  await tooth(page, 32).click();
  await pick(page, 'الإنسي');
  await item(page, 'نخر').click();
  await expect(state(page)).toHaveText(/محفوظ على الجهاز، ينتظر الإرسال: 2/);
  await expect(page.getByRole('button', { name: 'توقيع' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'اثنان بانتظار الإرسال' })).toBeVisible();
  await look(page, 'b01-teeth-offline');
  const disk = await onDisk(page);
  expect(disk.length).toBeGreaterThan(0);
  for (const words of ['caries', 'crown', world.records.chart.givenName])
    expect(
      disk.some((row) => row.includes(words)),
      'readable on the disk',
    ).toBe(false);

  // The page is lost with the line still down; the browser opens again once it is back.
  const context = page.context();
  await page.close();
  await context.setOffline(false);
  dentist = await context.newPage();
  world.dentistPage = dentist;
  await dentist.goto(urls().clinic);
  await expect
    .poll(async () => (await standing(world.records)).filter((r) => /^3[12] /.test(r)))
    .toEqual(['31 crown  existing', '32 caries M finding']);
  await expect.poll(async () => (await onDisk(dentist)).length).toBe(0);
});

test('(5) two browsers on one tooth: nothing is lost, and the dentist chooses', async () => {
  const page = dentist;
  await open(page, world.records);
  await page.context().setOffline(true);
  await tooth(page, 33).click();
  await pick(page, 'الإنسي');
  await item(page, 'نخر').click();
  await tooth(page, 34).click();
  await item(page, 'تاج').click();
  const other = await teethOf(tablet, world.records.chart.id, world.records.visitId);
  await other.add('caries', 33, { surfaces: ['D'] });
  await page.context().setOffline(false);

  await expect(state(page)).toHaveText(/السن 33 ينتظر اختيارك/);
  await expect(page.getByText('تسجيلان على السن 33 في الوقت نفسه')).toBeVisible();
  // The other tooth is saved meanwhile.
  await expect.poll(() => standing(world.records)).toContain('34 crown  existing');
  await page.getByRole('button', { name: 'قارن واختر' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('region', { name: /^تسجيلك/ })).toContainText('الإنسي');
  await expect(dialog.getByRole('region', { name: /^تسجيل د/ })).toContainText('الوحشي');
  await look(page, 'b01-teeth-conflict');
  await dialog.getByRole('button', { name: 'أبقِ تسجيلي' }).click();
  await saved(page);
  await expect
    .poll(async () => (await standing(world.records)).filter((r) => r.startsWith('33 ')))
    .toEqual(['33 caries M finding']);
});

test('(6) the assistant the owner allowed records under their own name', async () => {
  const page = world.assistantPage;
  await open(page, world.records);
  await tooth(page, 41).click();
  await item(page, 'تاج').click();
  await saved(page);
  await expect(row(page, 'تاج')).toContainText(world.assistant.name);
  await expect(page.getByTestId('visit-bar')).toContainText('ما تسجّله يحمل اسمك');
  await expect(page.getByRole('button', { name: 'توقيع' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'غيّر المفضلة' })).toHaveCount(0);
  await look(page, 'b01-teeth-assistant');
});

test('(7) on a phone the tooth opens over the mouth, and closes back to it', async () => {
  const page = dentist;
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, world.records);
  await expect(line(page)).toHaveText('اضغط السن لتسجّل عليه.');
  await look(page, 'b01-teeth-phone');
  await tooth(page, 15).click();
  const sheet = page.getByTestId('tooth-sheet');
  await expect(sheet).toContainText('الضاحك الثاني العلوي الأيمن');
  await pick(page, 'الإطباقي');
  await item(page, 'نخر').click();
  await expect(line(page)).toHaveText(/^سُجّل: السن 15/);
  await look(page, 'b01-teeth-phone-tooth');
  await sheet.getByRole('button', { name: 'أغلق السن' }).click();
  await expect(sheet).toHaveCount(0);
  await saved(page);
  await page.setViewportSize(DESKTOP.viewport);
});

test('(8) the patient’s file shows the mouth and changes nothing', async () => {
  const page = dentist;
  await page.goto(`${urls().clinic}/patients/${world.records.chart.id}`);
  await page.getByRole('tab', { name: 'الأسنان' }).click();
  await expect(tooth(page, 46)).toBeVisible();
  await tooth(page, 46).click();
  await expect(line(page)).toHaveText(/^للقراءة فقط/);
  await expect(row(page, 'معالجة لبّية').first()).toBeVisible();
  await expect(page.locator('[data-slot="item-picker"]')).toHaveCount(0);
  await look(page, 'b01-teeth-chart');
});

test('(9) a visit with teeth alone is signed, and is read from then on', async () => {
  const page = dentist;
  await open(page, world.fresh);
  await page.getByRole('button', { name: 'توقيع' }).click();
  const question = page.locator('[role="alertdialog"][data-open], [role="dialog"][data-open]');
  await expect(question).toContainText('على الأسنان في هذه الزيارة');
  await look(page, 'b01-teeth-sign');
  // What the note does not say yet may stay out of it (B-01-07).
  await question.getByRole('button', { name: 'وقّع من دون إضافتها' }).click();
  await expect(page.getByTestId('visit')).toHaveAttribute('data-state', 'signed');
  const { signed } = await expectCall<Visit>(
    page,
    200,
    'GET',
    `/clinical/visits/${world.fresh.visitId}`,
  );
  expect(signed).not.toBeNull();
  await page.getByRole('tab', { name: 'الأسنان' }).click();
  await tooth(page, 36).click();
  await expect(page.locator('[data-slot="item-picker"]')).toHaveCount(0);
});

test('(10) the solid mouth comes up, and a tooth of it is chosen', async () => {
  const page = dentist;
  await page.evaluate(() => {
    localStorage.setItem('shifa.mouth.drawing', 'solid');
  });
  await open(page, world.records, 20_000);
  await expect(page.locator('[data-testid="teeth"] canvas').first()).toBeVisible();
  await tooth(page, 46).click();
  await expect(card(page)).toContainText('46');
  await look(page, 'b01-teeth-solid');
});

test('(11) the switch on the team page, the entitlement and the list of diagnoses', async () => {
  await owner.goto(`${urls().clinic}/team`);
  await owner.getByText(world.assistant.name).click();
  const allowed = owner.getByRole('switch', { name: /^التسجيل على مخطط الأسنان/ });
  await expect(allowed).toBeChecked();
  await look(owner, 'b01-teeth-team');

  await admin.goto(`${urls().admin}/clinics/${seeded().clinics[39]?.tenantId ?? ''}`);
  await admin.getByRole('tab', { name: 'الاشتراك والحدود' }).click();
  await expect(admin.getByText('مخطط الأسنان', { exact: true })).toBeVisible();
  await look(admin, 'b01-teeth-entitlement');
  await admin.goto(`${urls().admin}/clinical-lists`);
  await admin.getByRole('tab', { name: 'تشخيصات الأسنان' }).click();
  await expect(admin.getByText('يكتب أطباء الأسنان التشخيص نصًا حرًا')).toBeVisible();
  await look(admin, 'b01-teeth-lists');
});
