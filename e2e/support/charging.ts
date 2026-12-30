// What the B-02-08 journey finds on the screens of a charge, an agreement and the review list.
import { expect, type Locator, type Page } from '@playwright/test';
import { printed } from './prints.ts';

export const dialog = (page: Page) =>
  page.locator('[role="alertdialog"][data-open], [role="dialog"][data-open]');
export const press = (root: Page | Locator, name: string | RegExp) =>
  root.getByRole('button', typeof name === 'string' ? { name, exact: true } : { name }).click();
export const plans = (page: Page) => page.getByTestId('plans');
export const tooth = (page: Page, n: number) => page.locator(`[data-tooth="${String(n)}"]`);
export const record = (page: Page, item: string) =>
  page.getByTestId('tooth-record').filter({ hasText: item });
export const teeth = (page: Page) => page.getByTestId('teeth');
export const account = (page: Page) => page.getByTestId('visit-account');
export const drawer = (page: Page) => page.getByTestId('invoice-drawer');
export const reviews = (page: Page) => page.getByTestId('review-row');
export const review = (page: Page, what: string) => reviews(page).filter({ hasText: what });

/** Takes `dollars` in the open payment dialog; the receipt is printed into the tab. */
export async function take(page: Page, dollars: number) {
  const pay = page.getByTestId('pay-dialog');
  await expect(pay).toBeVisible();
  await pay
    .locator('[data-slot="tender"][data-currency="USD"]:not([data-non-cash])')
    .getByRole('spinbutton')
    .first()
    .fill(String(dollars));
  await printed(page, () => press(pay, 'قبض وطباعة الإيصال'));
  await press(page.getByTestId('pay-saved'), 'تم');
}
export async function closeDrawer(page: Page) {
  await page.keyboard.press('Escape');
  await expect(drawer(page)).toHaveCount(0);
}
