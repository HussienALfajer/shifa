// Every task of the trial done as a doctor would, on the built page opened from disk with the
// network off. The page's own log says whether each one was right.
import { expect, type Locator, type Page, test } from '@playwright/test';

const PAGE = new URL('../dist/index.html#session', import.meta.url).href;
const button = (page: Page | Locator, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).first();
const tooth = (page: Page, n: number) =>
  page.locator(`.mouth-number[data-tooth="${String(n)}"]`).click();
const tool = (page: Page, name: string) => page.locator('.tool').filter({ hasText: name }).click();
const surface = (page: Page, name: string) =>
  page.locator('.chips button').filter({ hasText: name }).click();
const joint = (page: Page, place: string) =>
  page.locator(`.joint[data-place="${place}"]`).first().click();
const side = (page: Page, name: string) => button(page.locator('.record'), name).click();

async function hurts(page: Page, kind: string, much: number) {
  await button(page, kind).click();
  await button(page, `الشدة ${String(much)}`).click();
}
const save = (page: Page) => button(page.locator('.record'), 'احفظ').click();

const DENTIST: readonly ((page: Page) => Promise<void>)[] = [
  async (page) => {
    await tooth(page, 36);
    await surface(page, 'الإطباقي');
    await tool(page, 'نخر');
  },
  async (page) => {
    await tooth(page, 16);
    for (const s of ['الإنسي', 'الإطباقي', 'الوحشي']) await surface(page, s);
    // All three stay lit, and one press records them.
    await expect(page.locator('.chips [aria-pressed="true"]:not(.mod)')).toHaveCount(3);
    // Pressed too early: the page says so and nothing is lost.
    await button(page, 'أنهيت المهمة').click();
    await expect(page.getByText('عندك تسجيل لم يُحفظ')).toBeVisible();
    await tool(page, 'حشوة');
  },
  async (page) => {
    await tooth(page, 12);
    await tool(page, 'غير موجود');
  },
  async (page) => {
    // The other order: nothing is recorded before it is confirmed.
    await tool(page, 'مقلوع');
    await tooth(page, 46);
    await button(page, 'سجّل مقلوع').click();
    // Looking at another tooth changes nothing.
    await tooth(page, 36);
  },
  async (page) => {
    await button(page, 'علاج مخطط له').click();
    await tooth(page, 26);
    await tool(page, 'تاج');
  },
  async (page) => {
    await button(page, 'علاج مخطط له').click();
    await tool(page, 'جسر');
    await tooth(page, 44);
    await tooth(page, 46);
    await button(page, 'سجّل الجسر').click();
  },
  async (page) => {
    await tooth(page, 24);
    await button(page, 'حذف نخر').click();
  },
  async (page) => {
    await tool(page, 'نخر');
    await tooth(page, 75);
    await surface(page, 'الإطباقي');
    await button(page, 'سجّل نخر').click();
  },
  async (page) => {
    await button(page, 'تخطَّ السن 48').click();
    const rows = await page.locator('.session-numbers bdi').allTextContents();
    // 0 is no depth, and 1 with a 0 after it is ten: neither leaves a wrong number behind.
    await page.keyboard.press('0');
    await expect(page.getByText('لم يُسجّل شيء')).toBeVisible();
    await page.keyboard.press('1');
    await page.keyboard.press('0');
    await expect(page.getByRole('button', { name: /10 مم/ })).toHaveCount(1);
    await page.keyboard.press('Backspace');
    for (const depth of rows.flatMap((r) => r.split(' '))) {
      if (depth === '10') await button(page, 'عشرة فأكثر').click();
      await page.keyboard.press(depth === '10' ? '0' : depth);
    }
  },
  () => Promise.resolve(),
];

const SURGEON: readonly ((page: Page) => Promise<void>)[] = [
  async (page) => {
    await joint(page, 'knee/left');
    await side(page, 'يسار');
    await hurts(page, 'ألم حاد طاعن', 7);
    // Pressed too early: the page says so and nothing is lost.
    await button(page, 'أنهيت المهمة').click();
    await expect(page.getByText('عندك تسجيل لم يُحفظ')).toBeVisible();
    await save(page);
  },
  async (page) => {
    await joint(page, 'wrist/right');
    await joint(page, 'hand-4-pip/right');
    await side(page, 'يمين');
    await button(page, 'تورّم').click();
    await save(page);
  },
  async (page) => {
    await pressBone(page, 'elbow/right', 'elbow/left');
    await page.locator('.joint.level[data-place="level-L4-L5/midline"]').first().click();
    await side(page, 'في الوسط');
    await hurts(page, 'ألم حاد طاعن', 6);
    await save(page);
  },
  async (page) => {
    await pressBone(page, 'elbow/right', 'elbow/left');
    await side(page, 'في الوسط');
    await hurts(page, 'ألم ثقيل', 5);
    await button(page, 'يمتد إلى مكان آخر').click();
    await pressBone(page, 'knee/right', 'ankle/right');
    await page.locator('.ask').getByRole('button', { name: 'يمين', exact: true }).click();
    await save(page);
  },
  async (page) => {
    await joint(page, 'hip/right');
    await side(page, 'الجهتان');
    await hurts(page, 'ألم ثقيل', 4);
    await save(page);
  },
  async (page) => {
    await button(page, /^عدّل الركبة/).click();
    await side(page, 'يسار');
    await save(page);
  },
];
/** On the drawing itself, half way between two joints of the first picture. */
async function pressBone(page: Page, a: string, b: string) {
  const at = async (place: string) => {
    const box = await page.locator(`.joint[data-place="${place}"]`).first().boundingBox();
    if (!box) throw new Error(place);
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  await expect(page.locator(`.joint[data-place="${a}"]`).first()).toBeVisible();
  const [[x, y], [z, q]] = [await at(a), await at(b)];
  // The lumbar spine stands a little below the elbows.
  await page.mouse.click((x + z) / 2, (y + q) / 2 + (a.startsWith('elbow') ? 10 : 0));
}

for (const [code, steps] of [
  ['D1', DENTIST],
  ['S1', SURGEON],
] as const) {
  test(`${code}: every task, the network off`, async ({ page, context }) => {
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('request', (r) => {
      if (!/^(?:file|data|blob):/.test(r.url())) problems.push(r.url());
    });
    await context.setOffline(true);
    await page.goto(PAGE);
    await button(page, code).click();
    for (const [i, work] of steps.entries()) {
      await test.step(`task ${String(i + 1)}`, async () => {
        await expect(page.getByText(`المهمة ${String(i + 1)} من`)).toBeVisible();
        await button(page, 'ابدأ').click();
        await page.locator('[data-ready]').waitFor();
        await work(page);
        // The page comes back to the same task, with what was done.
        if (i === 0) {
          await page.reload();
          await page.locator('[data-ready]').waitFor();
        }
        await button(page, 'أنهيت المهمة').click();
        if (code === 'D1' && i === 9) {
          await button(page, 'أظهر الجواب').click();
          for (const box of (await page.locator('.session-tick input').all()).slice(0, 3)) {
            await box.check();
          }
          await button(page, 'سجّل الجواب').click();
        }
      });
    }
    const log = JSON.parse(await page.locator('textarea[readonly]').inputValue()) as {
      tasks: { task: string; result: string; missing: string[]; extra: string[] }[];
    };
    expect(log.tasks.filter((t) => t.result !== 'right')).toEqual([]);
    expect(log.tasks).toHaveLength(steps.length);
    const file = page.waitForEvent('download');
    await page.getByText('نزّلها ملفًا').click();
    expect((await file).suggestedFilename()).toBe(`shifa-s8-${code}.json`);
    expect(problems).toEqual([]);
  });
}
