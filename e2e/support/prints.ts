// The prints a journey made (slice A-06-12): the app prints from a hidden page of its own and
// removes it once printing returns, so `catchPrints()` replaces `print()` on every such page with
// a copy of its document, kept in the tab. `printsMade()` counts them; `paperShot()` shows the
// last one at its paper's width and, when `E2E_SHOTS` names a folder, keeps a raster image of the
// paper as the printer driver would receive it. Synthetic data only, as on every screen here.
import { mkdirSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';

declare global {
  interface Window {
    __shifaPrints?: string[];
  }
}

const REPO = resolve(fileURLToPath(new URL('../../', import.meta.url)));

/**
 * From now on, each print in this tab is kept, not sent to a printer, after a reload too: a real
 * `print()` in headless Chromium blocks the tab.
 */
export async function catchPrints(page: Page): Promise<void> {
  await page.addInitScript(keep);
  await page.evaluate(keep);
}

function keep(): void {
  if (window.__shifaPrints !== undefined) return;
  window.__shifaPrints = [];
  const proto = HTMLIFrameElement.prototype;
  const before = Object.getOwnPropertyDescriptor(proto, 'contentWindow');
  Object.defineProperty(proto, 'contentWindow', {
    configurable: true,
    get(this: HTMLIFrameElement) {
      const win = before?.get?.call(this) as Window | null;
      if (win) {
        Object.defineProperty(win, 'print', {
          configurable: true,
          value: () => {
            window.__shifaPrints?.push(`<!doctype html>${win.document.documentElement.outerHTML}`);
          },
        });
      }
      return win;
    },
  });
}

/** Waits until `count` prints were made in this tab. */
export async function expectPrints(page: Page, count: number): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => window.__shifaPrints?.length ?? 0), { timeout: 10_000 })
    .toBe(count);
}

/**
 * Runs `action` and waits for the print it starts: the print page is added to the document while
 * it lays out, so a step that opens a menu waits until it is gone.
 */
export async function printed(page: Page, action: () => Promise<void>): Promise<void> {
  const before = await page.evaluate(() => window.__shifaPrints?.length ?? 0);
  await action();
  await expectPrints(page, before + 1);
}

/** The last print, laid out at `widthMm`; a raster image of `slot` when `E2E_SHOTS` is set. */
export async function paperShot(
  page: Page,
  name: string,
  slot: string,
  widthMm: number,
): Promise<void> {
  const folder = process.env['E2E_SHOTS'];
  if (!folder) return;
  const dir = resolve(folder);
  if (dir === REPO || dir.startsWith(`${REPO}${sep}`)) {
    throw new Error('E2E_SHOTS must name a folder outside the repository');
  }
  mkdirSync(dir, { recursive: true });
  await page.evaluate((width) => {
    const html = window.__shifaPrints?.at(-1) ?? '';
    const frame = document.createElement('iframe');
    frame.dataset['testid'] = 'printed-paper';
    frame.style.cssText = `position:fixed;inset-block-start:0;inset-inline-start:0;width:${String(width)}mm;height:400mm;border:0;background:white;z-index:2147483647`;
    frame.srcdoc = html;
    document.body.append(frame);
  }, widthMm);
  const paper = page.frameLocator('[data-testid="printed-paper"]').locator(`[data-slot="${slot}"]`);
  await expect(paper).toBeVisible();
  await page
    .frameLocator('[data-testid="printed-paper"]')
    .locator('body')
    .evaluate(async () => {
      await document.fonts.ready;
    });
  await paper.screenshot({ path: join(dir, `${name}.png`), animations: 'disabled' });
  await page.evaluate(() => {
    document.querySelector('[data-testid="printed-paper"]')?.remove();
  });
}
