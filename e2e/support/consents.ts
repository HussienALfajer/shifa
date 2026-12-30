// What the B-02-10 journey finds on the screens of a consent, and the page a patient holds.
import { expect, type Locator, type Page } from '@playwright/test';
import type { TotpEnrolStart } from '@shifa/contracts';
import { damascusDate } from '../scripts/seed-a04.ts';
import type { DentalPatient } from '../scripts/seed-teeth.ts';
import { dialog, press } from './charging.ts';
import { expectCall } from './page.ts';
import { urls } from './run.ts';
import { nextCode } from './totp.ts';

export const consents = (page: Page) => page.getByTestId('consents');
export const consentRow = (page: Page, what: string) =>
  consents(page).getByTestId('consent-row').filter({ hasText: what });
/** «افتحها: قلع السن، 18»: the button of a row, by its word and the tooth. */
export const act = (page: Page, word: string, tooth: string) =>
  consents(page)
    .getByRole('button', { name: new RegExp(`^${word}: .*، ${tooth}`) })
    .click();
/** Nothing of the clinic is on it: no menu, no way out but «لطاقم العيادة». */
export async function expectPatientPage(page: Page, title: string) {
  await expect(page).toHaveURL(`${urls().clinic}/consent`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expect(page.getByRole('link')).toHaveCount(0);
}

const LINE = [
  [0.3, 0.3],
  [0.4, 0.7],
  [0.5, 0.35],
  [0.65, 0.65],
  [0.8, 0.4],
] as const;
/** The box signed as with a finger; `isShort`: a touch and no more. */
export async function draw(root: Page | Locator, isShort = false) {
  const pad = root.getByRole('img', { name: /^وقّع هنا/ });
  await pad.scrollIntoViewIfNeeded();
  const box = await pad.boundingBox();
  if (!box) throw new Error('no pad');
  const page = 'mouse' in root ? root : root.page();
  const at = (x: number, y: number) => [box.x + box.width * x, box.y + box.height * y] as const;
  await page.mouse.move(...at(0.2, 0.6));
  await page.mouse.down();
  if (isShort) await page.mouse.move(...at(0.21, 0.6));
  else for (const [x, y] of LINE) await page.mouse.move(...at(x, y), { steps: 8 });
  await page.mouse.up();
}
export async function choose(root: Page | Locator, label: string, option: string) {
  // A required one ends with its mark.
  await root.getByLabel(new RegExp(`^${label}\\s*\\*?$`)).click();
  const page = 'mouse' in root ? root : root.page();
  await page.getByRole('option', { name: option, exact: true }).click();
}
/** «لطاقم العيادة»: the member's password, and the clinic is back. */
export async function takeBack(page: Page, password: string) {
  await press(page, 'لطاقم العيادة');
  await dialog(page)
    .getByLabel(/^كلمة المرور/)
    .fill(password);
  await press(dialog(page), 'عد إلى الزيارة');
  await expect(consents(page)).toBeVisible();
}

/** What the clinic writes of a kind; synthetic, and no advice. */
export const words = (of: string) => ({
  title: `موافقة على ${of}`,
  parts: {
    what: 'نخدّر المكان حتى لا تشعر بألم، ثم نجري العلاج.\n\nيستغرق ذلك نحو نصف ساعة.',
    benefits: 'السن متضرر ولا ينفع إصلاحه بحشوة.',
    risks: 'ألم وتورم أيامًا.\nنزف خفيف في أول يوم.\nالتهاب في مكان العلاج.',
    alternatives: 'الانتظار مع المراقبة، أو علاج آخر يشرحه لك الطبيب.',
    without: 'قد يعود الألم والالتهاب.',
  },
  statement: 'قرأت هذا النص وفهمته، وأوافق على العلاج المذكور.',
});

/** A review of Shifa's texts written in the admin web, dated today and not yet saved. */
export async function review(page: Page, as: string, name: string) {
  await page
    .getByRole('button', { name: new RegExp(`^سجّل مراجعة ${as}`) })
    .first()
    .click();
  await dialog(page)
    .getByLabel(/^المراجِع/)
    .fill(name);
  const [year = '', month = '', day = ''] = damascusDate().split('-');
  await dialog(page).getByRole('spinbutton').first().click();
  await page.keyboard.type(`${day}${month}${year}`);
}

/** A second factor for a member who has none yet. */
export async function enrol(page: Page) {
  const start = await expectCall<TotpEnrolStart>(page, 200, 'POST', '/auth/mfa/enrol/start');
  await expectCall(page, 200, 'POST', '/auth/mfa/enrol/confirm', {
    code: await nextCode(start.manualKey),
  });
}

/** A tab whose questions about the session never reach the server. */
export const unanswered = (tab: Page) => tab.route('**/api/auth/session', (route) => route.abort());
/** That tab, once the device is the patient's: nobody's name is left on it. */
export async function closedAtOnce(tab: Page, name: string) {
  await expectPatientPage(tab, 'الجهاز عند مريض يقرأ موافقته');
  await expect(tab.locator('body')).not.toContainText(name);
  await tab.close();
}

/** It is kept with the work: when it was recorded, whenever the tooth is read again. */
export async function expectKept(page: Page, n: number, word: string) {
  await page.reload();
  await page.locator(`[data-tooth="${String(n)}"]`).click();
  await page.getByRole('button', { name: 'تاريخ السن', exact: true }).click();
  await expect(page.getByTestId('tooth-history')).toContainText(new RegExp(`${word}\\s*سُجّل \\d`));
}

/** A visit's teeth, or the plans beside them with what was signed. */
export async function openVisit(page: Page, { visitId }: DentalPatient, tab: 'teeth' | 'plans') {
  await page.goto(`${urls().clinic}/visits/${visitId}`);
  await expect(page.getByTestId('teeth')).toBeVisible();
  if (tab === 'teeth') return;
  await page.getByRole('tab', { name: 'الخطط' }).click();
  await expect(consents(page)).toBeVisible();
}
