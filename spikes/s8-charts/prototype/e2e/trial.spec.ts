// The faults of the automated trial that a finger and a keyboard decide
// (docs/spikes/s8-automated-trial.md), on the built page.
import { expect, type Page, test } from '@playwright/test';

const PAGE = new URL('../dist/index.html', import.meta.url).href;
const ready = (page: Page) => page.locator('[data-ready]').waitFor();
async function open(page: Page, mouth: string) {
  await page.goto(PAGE);
  await ready(page);
  await page.getByText(mouth).click();
  await page.waitForTimeout(400);
  await ready(page);
}
const line = (page: Page) => page.locator('.line').first();
const skip = (page: Page) => page.getByRole('button', { name: /^تخطَّ السن/ });
const count = (page: Page) => page.getByText(/^قيس \d+ من \d+/);
const tool = (page: Page, name: string) => page.locator('.tool').filter({ hasText: name }).click();
async function gums(page: Page) {
  await page.getByRole('button', { name: 'اللثة', exact: true }).first().click();
  await expect(skip(page)).toBeVisible();
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('one tap on a tooth opens it and records nothing', async ({ page }) => {
    await open(page, 'فم فارغ');
    for (const n of [45, 44]) {
      const number = page.locator(`.mouth-number[data-tooth="${String(n)}"]`);
      const box = await number.boundingBox();
      if (!box) throw new Error('no number');
      // Low on the window, where the sheet comes up under the finger.
      await page.evaluate(
        (by) => {
          window.scrollBy(0, by);
        },
        box.y + box.height / 2 - 766,
      );
      await page.waitForTimeout(200);
      const now = await number.boundingBox();
      if (!now) throw new Error('no number');
      await page.touchscreen.tap(now.x + now.width / 2 + 34, now.y + now.height / 2 - 8);
      await expect(page.locator('.sheet[data-open="true"] header b')).toHaveText(String(n));
      await page.waitForTimeout(400);
      await expect(page.locator('.recorded')).toContainText('لا شيء مسجّل');
      await page.locator('.shut').click();
    }
  });
});

test('a tap on a tooth of a scrolled page opens that tooth', async ({ page }, { project }) => {
  test.skip(project.name !== 'tablet', 'a finger, on a page longer than the window');
  await page.goto(PAGE);
  await ready(page);
  await page.locator('.mouth-number[data-tooth="46"]').tap();
  await page.evaluate(() => {
    window.scrollTo(0, 9999);
  });
  await page.waitForTimeout(200);
  const box = await page.locator('.mouth-number[data-tooth="25"]').boundingBox();
  if (!box) throw new Error('no number');
  await page.touchscreen.tap(box.x + box.width / 2 - 44, box.y + box.height / 2 + 12);
  await expect(page.locator('.tooth-card header b')).toHaveText('25');
  await page.waitForTimeout(400);
  await expect(page.locator('.tooth-card header b')).toHaveText('25');
});

test('Enter after a skipped tooth skips no other, by mouse and by keyboard', async ({ page }) => {
  await open(page, 'فم فارغ');
  await gums(page);
  await skip(page).click();
  await expect(skip(page)).toHaveText('تخطَّ السن 17');
  await page.keyboard.type('54');
  await page.keyboard.press('Enter');
  await expect(count(page)).toHaveText('قيس 2 من 186 موضعًا');
  await skip(page).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(skip(page)).toHaveText('تخطَّ السن 16');
});

test('a corrected number does not send the next one over its neighbour', async ({ page }) => {
  await open(page, 'فم فارغ');
  await gums(page);
  await page.keyboard.type('323');
  const first = page.getByRole('button', { name: /^الدهليزي، الوحشي: 3 مم/ });
  // The card is on 17 now.
  await page.locator('.mouth-number[data-tooth="18"]').click();
  await first.click();
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '٥', code: 'Digit5' }));
  });
  await expect(line(page)).toContainText('كان 3 وصار 5');
  // On to where the entry stopped, not to the place beside it.
  await expect(skip(page)).toHaveText('تخطَّ السن 17');
  await page.keyboard.press('4');
  await expect(count(page)).toHaveText('قيس 4 من 192 موضعًا');
  await page.getByRole('button', { name: /تراجع/ }).click();
  await expect(line(page)).toContainText('أُلغي: السن 17');
});

test('a correction goes back to where the entry stopped, past a tooth left for later', async ({
  page,
}) => {
  await open(page, 'فم فارغ');
  await gums(page);
  await page.keyboard.type('323');
  await page.locator('.mouth-number[data-tooth="16"]').click();
  await page.keyboard.type('323');
  await expect(skip(page)).toHaveText('تخطَّ السن 15');
  // The mouse stays on the tooth that was pressed; the line still says what was corrected.
  await page.locator('.mouth-number[data-tooth="18"]').click();
  await page.keyboard.type('4');
  await expect(line(page)).toContainText('كان 3 وصار 4');
  await page.keyboard.type('23');
  await expect(skip(page)).toHaveText('تخطَّ السن 15');
  // The last one was wrong: taken back and typed again, it changes nothing about the way on.
  await page.keyboard.press('Backspace');
  await expect(skip(page)).toHaveText('تخطَّ السن 18');
  await page.keyboard.type('5');
  await expect(skip(page)).toHaveText('تخطَّ السن 15');
});

test('bleeding is a percentage only once it is known everywhere', async ({ page }) => {
  await open(page, 'فم فارغ');
  await gums(page);
  await page.keyboard.type('4b3');
  const blood = page.locator('.scale li[data-tone="blood"]');
  await expect(blood).toContainText('لم يُحدَّد في موضع واحد');
  await expect(blood).not.toContainText('%');
  await page.getByRole('button', { name: /^لا نزف في بقية ما قيس/ }).click();
  await expect(blood).toContainText('50% من المواضع');
});

test('a filling ends the caries it treats, and says so', async ({ page }) => {
  await open(page, 'فم فارغ');
  await page.keyboard.type('36');
  const occlusal = page.locator('.chips button').filter({ hasText: 'الإطباقي' });
  await occlusal.click();
  await tool(page, 'نخر');
  await occlusal.click();
  await tool(page, 'حشوة');
  await expect(line(page)).toContainText('وانتهى بذلك: نخر (الإطباقي)');
  await expect(page.locator('.recorded li')).toHaveCount(1);
});

test('the record of a milk tooth stays on the card when it falls', async ({ page }) => {
  await open(page, 'أسنان مختلطة');
  await page.keyboard.type('85');
  await page.getByRole('button', { name: /^بزغ الدائم 45/ }).click();
  await expect(line(page)).toContainText('محفوظ في بطاقة السن 45');
  await expect(page.locator('.recorded')).toContainText('محفوظ من السن اللبني 85: نخر');
  await page.getByRole('button', { name: /^ما زال اللبني 85/ }).click();
  await expect(page.locator('.recorded li').first()).toContainText('نخر');
});
