// One look at a screen in both themes (slice A-01-10 checkpoint 4, "Screens" row): axe in light
// and dark, and, when `E2E_SHOTS` names a folder, a screenshot of each for the owner's comparison
// with the approved drawings. Secrets on screen (a one-time link, a TOTP key, recovery codes) are
// masked in every screenshot: `mask` names them, and the known places are always added. Nothing
// is written without `E2E_SHOTS`; CI sets it and keeps the pictures for a week (ci.yml, `e2e`),
// where anyone can read them: a new place that shows a secret is added here.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { pictureFolder } from '../../scripts/lib/picture-folder.mjs';
import { expectPageAxeClean } from './axe.ts';

// By component slot, so a reworded label or another page's CopyField stays masked (security
// review L1). The TOTP key has no slot of its own yet: its `bdi translate="no"`.
const SECRETS = [
  '[data-slot="copy-field-value"]',
  '[data-slot="qr-code"]',
  '[data-slot="code-list"]',
  '[data-slot="code-list-print"]',
  'bdi[translate="no"]',
  // The code a person types, a waiting screen's pairing code, the code sent by WhatsApp and its
  // message, and a password made visible.
  '[data-slot="otp-slot"]',
  '[data-slot="pairing-digits"]',
  '[data-testid="proof-code"]',
  '[data-testid="proof-by-hand"]',
  'input[type="text"][autocomplete$="-password"]',
];

/**
 * A picture of the page as `<folder>/<name>.png` with every known secret masked; its path. Never
 * inside a repository (picture-folder.mjs). Also `pnpm app:shot`'s.
 */
export async function picture(
  page: Page,
  folder: string,
  name: string,
  mask: Locator[] = [],
): Promise<string> {
  const dir = pictureFolder(folder);
  mkdirSync(dir, { recursive: true });
  const always = SECRETS.map((selector) => page.locator(selector));
  const path = join(dir, `${name}.png`);
  await page.screenshot({
    path,
    fullPage: true,
    animations: 'disabled',
    mask: [...always, ...mask],
  });
  return path;
}

async function shot(page: Page, name: string, mask: Locator[]): Promise<void> {
  const folder = process.env['E2E_SHOTS'];
  if (folder) await picture(page, folder, name, mask);
}

/** The waiting-room screen is dark whatever the device says; the picture comes first, a call passes. */
export async function lookAtScreen(page: Page, name: string): Promise<void> {
  await page.emulateMedia({ colorScheme: 'dark' });
  await shot(page, name, []);
  await expectPageAxeClean(page, name);
}

/** axe clean in light and in dark; a masked screenshot of each when `E2E_SHOTS` is set. */
export async function look(page: Page, name: string, mask: Locator[] = []): Promise<void> {
  await expectPageAxeClean(page, `${name} (light)`);
  await shot(page, `${name}-light`, mask);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expectPageAxeClean(page, `${name} (dark)`);
  await shot(page, `${name}-dark`, mask);
  await page.emulateMedia({ colorScheme: 'light' });
}
