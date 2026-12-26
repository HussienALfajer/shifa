// axe-core on a whole page of the real apps (slice A-01-07 checkpoint 5): the WCAG 2.2 A and AA
// rules @shifa/ui's component tests use, plus the page-level rules a component cannot meet
// alone (one h1, one main, headings in order, everything inside a landmark).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, type Page } from '@playwright/test';

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PAGE_RULES = ['page-has-heading-one', 'landmark-one-main', 'heading-order', 'region'];

interface Violation {
  id: string;
  targets: string[];
}

/** Fails, naming each rule and element, when axe finds a violation on the page as shown. */
export async function expectPageAxeClean(page: Page, what: string): Promise<void> {
  // After emulateMedia the theme flips a frame or two later (the matchMedia change, then React's
  // render of data-theme): wait until the page shows the scheme it is given (review 3), and two
  // frames more so the colour transitions it starts are running. The pages keep the device's
  // theme (no stored choice in a fresh context).
  await page.waitForFunction(() => {
    const want = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const themed = document.querySelector('[data-theme]');
    return themed === null || themed.getAttribute('data-theme') === want;
  });
  // Then let fades and transitions end: axe reads colours (as in @shifa/ui's helper).
  await page.evaluate(async () => {
    const frame = () =>
      new Promise((resolve) => {
        requestAnimationFrame(resolve);
      });
    await frame();
    await frame();
    // Running, time-based ones with an end only (A-01-08 checkpoint 5, the phone's switcher
    // sheet): a paused animation (a toast's timer held while it has the pointer or the focus)
    // and a scroll-driven one (its end a percentage, not a number) never settle `finished`.
    const ending = document.getAnimations().filter((animation) => {
      const end: unknown = animation.effect?.getComputedTiming().endTime;
      return animation.playState === 'running' && typeof end === 'number' && Number.isFinite(end);
    });
    await Promise.allSettled(ending.map((animation) => animation.finished));
  });
  // Not addScriptTag(): the pages' policy refuses an inline script, as it should.
  if (!(await page.evaluate(() => 'axe' in window))) await page.evaluate(AXE);
  const violations = await page.evaluate(
    async ({ tags, rules }) => {
      const axe = (
        window as unknown as {
          axe: {
            run: (
              context: Document,
              options: unknown,
            ) => Promise<{
              violations: { id: string; nodes: { target: string[] }[] }[];
            }>;
          };
        }
      ).axe;
      const run = (options: unknown) => axe.run(document, options);
      // One run at a time: axe refuses a second while one is running.
      const wcag = await run({
        runOnly: { type: 'tag', values: tags },
        resultTypes: ['violations'],
      });
      const pageLevel = await run({
        runOnly: { type: 'rule', values: rules },
        resultTypes: ['violations'],
      });
      return [...wcag.violations, ...pageLevel.violations].map((v) => ({
        id: v.id,
        targets: v.nodes.map((n) => n.target.join(' ')),
      }));
    },
    { tags: TAGS, rules: PAGE_RULES },
  );
  const lines = (violations as Violation[]).map((v) => `${v.id}: ${v.targets.join(', ')}`);
  expect(lines, `axe on ${what}`).toEqual([]);
}
