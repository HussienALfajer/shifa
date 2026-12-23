// Slice A-07-16: a doctor's visit without a connection on clinic web, against the built API and a real
// database (spec A-07 criteria 27, 39, 43, 58 as seen on screen). The twenty-second seeded clinic
// holds the A-05 world. (1) the line goes while the doctor writes: the note, a set of vitals and a
// diagnosis stay on the device, nothing readable on its disk; the page is lost, and they come back
// and go by themselves; (2) the same section changed on another device meanwhile: both texts are
// shown; (3) a sign-out without a connection: stays, leaves the words here, another member of the
// clinic on the same device sees none of them, and the doctor's next session sends them; (4) a
// sign-out that deletes them asks twice. In order (the links are one-time). Every screen looked at
// is axe clean in light and dark, at the drawings' three widths.
import { type BrowserContext, devices, expect, type Page, test } from '@playwright/test';
import type { TotpEnrolStart, Visit } from '@shifa/contracts';
import type { A04Member } from '../scripts/seed-a04.ts';
import { type A05World, addMember, command, seedA05World } from '../scripts/seed-a05.ts';
import { look } from '../support/look.ts';
import { consumeSetupLink, expectCall, registerDevice, signInInPage } from '../support/page.ts';
import { seeded, urls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';

const PASSWORD = 'جملة-سرية-لرحلات-الانقطاع';
const PLAN = 'راحة وسوائل دافئة ومراجعة بعد أسبوع.';
const DIAGNOSIS = 'ألم عضلي بعد جهد';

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
/** The same doctor on another device. */
let tablet: Page;
let world: A05World;
let doctorOf: A04Member;
let secondOf: A04Member;
let doctorKey = '';
let visit: Visit;

async function enrol(page: Page): Promise<string> {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
  return start.manualKey;
}

/** Their one-time link; the second factor's key when their role owes one. */
async function activate(page: Page, member: A04Member): Promise<string> {
  await page.goto(`${urls().clinic}/sign-in`);
  const session = await consumeSetupLink(page, new URL(member.link).hash.slice(1), PASSWORD);
  return session.mfaRequired && session.mfa !== 'verified' ? enrol(page) : '';
}

async function signIn(page: Page, member: A04Member, key: string) {
  await page.goto(`${urls().clinic}/sign-in`);
  // Whose session it was is settled first: the form, or their home.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await signInInPage(page, member.phone, PASSWORD);
  if (key !== '')
    await expectCall(page, 200, 'POST', '/auth/mfa/challenge', { code: await nextCode(key) });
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

const open = async (page: Page) => {
  await page.goto(`${urls().clinic}/visits/${visit.id}`);
  await expect(page.getByTestId('visit')).toHaveAttribute('data-state', 'draft');
};
const plan = (page: Page) =>
  page
    .getByRole('group', { name: /^الخطة/ })
    .getByRole('textbox')
    .first();
const state = (page: Page) => page.getByTestId('save-state');
const read = () => expectCall<Visit>(tablet, 200, 'GET', `/clinical/visits/${visit.id}`);
const planOf = ({ sections }: Visit) => sections.find((s) => s.linkId === 'plan');
const question = (page: Page) => page.locator('[role="alertdialog"][data-open]');
const leave = (page: Page) => page.getByRole('button', { name: 'خروج', exact: true }).click();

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
    const found: { name: string; rows: number; text: string }[] = [];
    for (const { name } of await indexedDB.databases()) {
      if (!name?.startsWith('shifa-drafts:')) continue;
      const db = await read(indexedDB.open(name));
      for (const table of db.objectStoreNames) {
        const rows = (await read(db.transaction(table).objectStore(table).getAll())) as {
          box: { data: ArrayBuffer };
        }[];
        found.push({
          name: table,
          rows: rows.length,
          text: rows.map((r) => JSON.stringify(r) + latin.decode(r.box.data)).join('\n'),
        });
      }
      db.close();
    }
    return found;
  });
const kept = async (page: Page) => (await onDisk(page)).reduce((all, t) => all + t.rows, 0);

test.beforeAll(async ({ browser }) => {
  const page = async () => {
    const context = await browser.newContext(DESKTOP);
    contexts.push(context);
    return context.newPage();
  };
  [owner, doctor, tablet] = [await page(), await page(), await page()];
  const clinic = seeded().clinics[21]?.owner;
  if (!clinic) throw new Error('the twenty-second seeded clinic is missing');
  await owner.goto(`${urls().clinic}/sign-in`);
  await consumeSetupLink(owner, clinic.token, PASSWORD);
  await enrol(owner);
  await registerDevice(owner, 'مكتب المالك');
  world = await seedA05World(
    owner,
    async (member) => {
      doctorOf = member;
      doctorKey = await activate(doctor, member);
    },
    2026_12_29,
  );
  secondOf = await addMember(owner, 'assistant', world.branchId);
  await activate(tablet, secondOf);
  await signIn(tablet, doctorOf, doctorKey);
  visit = await expectCall<Visit>(doctor, 200, 'POST', '/clinical/visits', {
    commandId: crypto.randomUUID(),
    patientId: world.charts[0]?.id,
    visitTypeId: world.type.id,
    branchId: world.branchId,
  });
});

test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('(1) what is written without a connection stays here, comes back and goes by itself', async () => {
  await open(doctor);
  await doctor.context().setOffline(true);
  await expect(doctor.getByTestId('visit-offline')).toContainText('حُفظ على الجهاز');
  await plan(doctor).fill(PLAN);
  await expect(state(doctor)).toContainText('غير متصل · حُفظ على الجهاز');

  await doctor.getByRole('button', { name: 'سجّل العلامات' }).click();
  const dialog = doctor.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'إلغاء' }).click();
  await doctor.context().setOffline(false);
  await expect(doctor.getByTestId('visit-offline')).toHaveCount(0);
  await expect(state(doctor)).toHaveAttribute('data-state', 'saved');
  // The dialogs read their limits and lists once with the line up.
  await doctor.getByRole('button', { name: 'سجّل العلامات' }).click();
  await expect(dialog.getByRole('textbox', { name: /^النبض/ })).toBeVisible();
  await doctor.context().setOffline(true);
  await expect(dialog).toContainText('تُحفظ على الجهاز');
  await dialog.getByRole('textbox', { name: /^النبض/ }).fill('88');
  await lookAtAll(doctor, 'offline-vitals');
  await dialog.getByRole('button', { name: 'احفظ على الجهاز' }).click();
  await expect(doctor.getByTestId('visit-vitals').getByTestId('kept-row')).toContainText('88 /min');

  await doctor.getByRole('button', { name: 'أضف تشخيصًا' }).click();
  await expect(dialog).toContainText('البحث في القائمة يحتاج اتصالًا');
  await dialog.getByRole('combobox').fill(DIAGNOSIS);
  await lookAtAll(doctor, 'offline-diagnosis');
  await dialog.getByRole('option', { name: new RegExp(DIAGNOSIS) }).click();
  await dialog.getByRole('button', { name: 'أضف إلى الزيارة' }).click();
  await expect(doctor.getByTestId('visit-diagnoses').getByTestId('kept-row')).toContainText(
    DIAGNOSIS,
  );
  await plan(doctor).fill(`${PLAN} ثم فحص.`);
  await expect.poll(() => kept(doctor)).toBe(3);
  await lookAtAll(doctor, 'visit-offline');
  const disk = await onDisk(doctor);
  for (const { text } of disk)
    for (const words of [PLAN, DIAGNOSIS, visit.patient.displayName, 'plan', 'pulse'])
      expect(text.includes(words), 'readable on the disk').toBe(false);

  // The page is lost with the line still down; the browser opens again once it is back.
  await doctor.close();
  const context = contexts[1];
  if (!context) throw new Error('no context');
  await context.setOffline(false);
  doctor = await context.newPage();
  await doctor.goto(urls().clinic);
  await expect
    .poll(async () => {
      const now = await read();
      return [planOf(now)?.text, now.vitals.length, now.diagnoses.length];
    })
    .toEqual([`${PLAN} ثم فحص.`, 1, 1]);
  await expect.poll(() => kept(doctor)).toBe(0);
});

test('(2) the same section written on another device meanwhile: both texts are shown', async () => {
  await open(doctor);
  await doctor.context().setOffline(true);
  await plan(doctor).fill('نص هذا الجهاز');
  await expect.poll(() => kept(doctor)).toBe(1);
  await expectCall(tablet, 200, 'PUT', `/clinical/visits/${visit.id}/note`, {
    ...command(),
    sections: [
      { linkId: 'plan', text: 'نص اللوح', baseVersion: planOf(await read())?.version ?? 0 },
    ],
  });
  await doctor.goto('about:blank');
  await doctor.context().setOffline(false);
  // Another page of the clinic: it is sent, refused, and waits for its doctor.
  await doctor.goto(urls().clinic);
  const tray = doctor.getByRole('button', { name: 'واحد لم يُرسل وينتظر قرارك' });
  await expect(tray).toBeVisible();
  await tray.click();
  await expect(doctor.getByTestId('kept-row')).toContainText('تغيّر النص على جهاز آخر');
  await lookAtAll(doctor, 'kept-tray');
  await doctor.getByRole('link', { name: /^افتح زيارة/ }).click();
  const both = doctor.getByTestId('conflict-plan');
  await expect(both).toContainText('نص هذا الجهاز');
  await expect(both).toContainText('نص اللوح');
  await both.getByRole('button', { name: 'أبقِ نصّي في «الخطة»' }).click();
  await expect(state(doctor)).toHaveAttribute('data-state', 'saved');
  await expect.poll(async () => planOf(await read())?.text).toBe('نص هذا الجهاز');
  await expect.poll(() => kept(doctor)).toBe(0);
});

test('(3) a sign-out without a connection leaves it closed here, for the same doctor only', async () => {
  await doctor.context().setOffline(true);
  await plan(doctor).fill('نص بقي على الجهاز');
  await expect.poll(() => kept(doctor)).toBe(1);
  await leave(doctor);
  await expect(question(doctor)).toContainText('غير متصل: لم يُرسل كل شيء');
  await expect(question(doctor)).toContainText('«الخطة»');
  await lookAtAll(doctor, 'sign-out-offline');
  await question(doctor).getByRole('button', { name: 'ابقَ' }).click();
  await expect(question(doctor)).toHaveCount(0);
  await leave(doctor);
  await question(doctor).getByRole('button', { name: 'اخرج وأبقِها على الجهاز' }).click();
  await expect(doctor).toHaveURL(/\/sign-in/);
  await expect(doctor.getByRole('heading', { name: 'تسجيل الدخول' })).toBeVisible();
  await look(doctor, 'a07-signed-out-offline');

  // The line comes back: the session the server did not hear ended is ended, not used.
  await doctor.context().setOffline(false);
  await signIn(doctor, secondOf, '');
  await doctor.goto(urls().clinic);
  await expect(doctor.getByRole('button', { name: 'خروج', exact: true })).toBeVisible();
  await expect(doctor.getByText('بانتظار الإرسال')).toHaveCount(0);
  expect(planOf(await read())?.text).toBe('نص هذا الجهاز');
  expect(await kept(doctor)).toBe(1);

  await signIn(doctor, doctorOf, doctorKey);
  await doctor.goto(urls().clinic);
  await expect.poll(async () => planOf(await read())?.text).toBe('نص بقي على الجهاز');
});

test('(4) a sign-out sends what waits and leaves by itself, or deletes it after a second question', async () => {
  await open(doctor);
  // The server does not answer: the line itself is up.
  await doctor.route('**/api/clinical/visits/*/note', (route) => route.abort());
  await plan(doctor).fill('نص للحذف');
  await expect.poll(() => kept(doctor)).toBe(1);
  await leave(doctor);
  await expect(question(doctor)).toContainText('لم يُرسل كل شيء بعد');
  await lookAtAll(doctor, 'sign-out');
  await question(doctor).getByRole('button', { name: 'أرسلها ثم اخرج' }).click();
  await expect(question(doctor)).toContainText('ما بقي ظاهر هنا');
  await lookAtAll(doctor, 'sign-out-left');
  await question(doctor).getByRole('button', { name: 'اخرج واحذفها من الجهاز' }).click();
  await expect(question(doctor)).toContainText('يضيع: نص «الخطة»');
  await lookAtAll(doctor, 'sign-out-delete');
  await question(doctor).getByRole('button', { name: 'رجوع' }).click();
  await expect(question(doctor)).toContainText('لم يُرسل كل شيء بعد');
  await question(doctor).getByRole('button', { name: 'اخرج واحذفها من الجهاز' }).click();
  await question(doctor).getByRole('button', { name: 'احذف واخرج' }).click();
  await expect(doctor).toHaveURL(/\/sign-in/);
  expect(await kept(doctor)).toBe(0);
  await doctor.unroute('**/api/clinical/visits/*/note');

  await signIn(doctor, doctorOf, doctorKey);
  await open(doctor);
  await expect(plan(doctor)).toHaveValue('نص بقي على الجهاز');
  let calls = 0;
  await doctor.route('**/api/clinical/visits/*/note', async (route) => {
    calls += 1;
    if (calls <= 1) await route.abort();
    else await route.continue();
  });
  await plan(doctor).fill('نص أُرسل عند الخروج');
  await leave(doctor);
  // The first try failed before the question; pressed, it goes.
  await question(doctor).getByRole('button', { name: 'أرسلها ثم اخرج' }).click();
  await expect(doctor).toHaveURL(/\/sign-in/);
  expect(planOf(await read())?.text).toBe('نص أُرسل عند الخروج');
});
