// A phone's browser on the built site against the stand-in API (slice A-11a-05): each state is looked at
// by axe and for a page wider than the screen; `SITE_SHOTS` keeps a picture of it for the comparison
// with the approved drawings, outside this public repository.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve, sep } from 'node:path';
import { type Browser, type BrowserContext, chromium, type Page, type Request } from 'playwright';
import { expect, onTestFailed } from 'vitest';
import { type FakeApi, startFakeApi } from './fake-api.ts';
import { newWorld, type World } from './fake-patient.ts';
import { type Site, startSite } from './serve.ts';

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PAGE_RULES = ['page-has-heading-one', 'landmark-one-main', 'heading-order', 'region'];
const REPO = resolve(import.meta.dirname, '../../..');
export const PHONE_AGENT =
  'Mozilla/5.0 (Linux; Android 11; SM-A125F) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';

export interface Visit {
  page: Page;
  context: BrowserContext;
  world: World;
}
export interface Browsed {
  /** A new device in front of a new account. */
  visit: (path: string, more?: Visiting) => Promise<Visit>;
  /** Another device of the same world. */
  device: (path: string, more?: Visiting) => Promise<Visit>;
  api: FakeApi;
  close: () => Promise<void>;
}
export interface Visiting {
  agent?: string;
  width?: number;
  dark?: boolean;
  /** The clinic's address; null for the platform's own name. */
  clinic?: string | null;
  /** Changes the world before the page is asked for. */
  world?: (world: World) => void;
}

/**
 * What broke on the way, printed when the test fails: a page that says «تعذّر فتح الصفحة» does not say
 * whether the browser dropped the request (`net::ERR_…`) or the site answered 502.
 */
function nameTheCause(context: BrowserContext): void {
  const broken: string[] = [];
  const note = (request: Request, what: string) => {
    broken.push(`${new Date().toISOString()} ${request.method()} ${request.url()}: ${what}`);
  };
  context.on('requestfailed', (r) => {
    note(r, r.failure()?.errorText ?? 'failed');
  });
  context.on('response', (r) => {
    if (r.status() >= 500) note(r.request(), String(r.status()));
  });
  onTestFailed(() => {
    process.stderr.write(`Requests that broke:\n${broken.join('\n') || 'none'}\n`);
  });
}

export async function startBrowsing(): Promise<Browsed> {
  const api = await startFakeApi();
  const site: Site = await startSite(api.url, 'http://localhost');
  const browser: Browser = await chromium.launch();
  const open: BrowserContext[] = [];
  const device = async (path: string, more: Visiting = {}): Promise<Visit> => {
    const label = more.clinic === null ? '' : `${more.clinic ?? 'yasmin'}.`;
    const context = await browser.newContext({
      userAgent: more.agent ?? PHONE_AGENT,
      viewport: { width: more.width ?? 390, height: 844 },
      hasTouch: true,
      locale: 'ar',
      colorScheme: more.dark ? 'dark' : 'light',
      baseURL: `http://${label}localhost:${String(site.port)}`,
    });
    open.push(context);
    context.setDefaultTimeout(20_000);
    nameTheCause(context);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('close', () => {
      if (errors.length > 0) throw new Error(errors.join('\n'));
    });
    await page.goto(path);
    return { page, context, world: api.world };
  };
  return {
    api,
    device,
    visit: async (path, more = {}) => {
      await Promise.all(open.splice(0).map((c) => c.close()));
      api.world = newWorld();
      more.world?.(api.world);
      return device(path, more);
    },
    close: async () => {
      await browser.close();
      site.close();
      await api.close();
    },
  };
}

/** What a person reads on the page: no direction marks, single spaces. */
export async function words(page: Page): Promise<string> {
  const text = await page.locator('main').innerText();
  return text.replace(/[\u2066-\u2069]/g, '').replace(/\s+/g, ' ');
}

export async function reads(page: Page, ...said: string[]): Promise<void> {
  for (const each of said) {
    await expect.poll(() => words(page), { timeout: 20_000, message: each }).toContain(each);
  }
}

async function shot(page: Page, name: string) {
  const folder = process.env['SITE_SHOTS'];
  if (!folder) return;
  const dir = resolve(folder);
  if (dir === REPO || dir.startsWith(`${REPO}${sep}`)) {
    throw new Error('SITE_SHOTS must name a folder outside the repository');
  }
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${name}.png`), fullPage: true, animations: 'disabled' });
}

/** The state as drawn: right to left, no wider than the phone, axe clean. */
export async function look(page: Page, name: string): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    // A dialog that is there a moment has not begun to appear yet: it starts with the next frames.
    for (let i = 0; i < 3; i += 1) await new Promise((next) => requestAnimationFrame(next));
    const ending = document.getAnimations().filter((a) => {
      const end = a.effect?.getComputedTiming().endTime;
      return a.playState === 'running' && typeof end === 'number' && Number.isFinite(end);
    });
    await Promise.allSettled(ending.map((a) => a.finished));
  });
  await shot(page, name);
  const fits = await page.evaluate(() => ({
    dir: document.documentElement.dir,
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  expect(fits, name).toEqual({ dir: 'rtl', over: 0 });
  if (!(await page.evaluate(() => 'axe' in window))) {
    // The page's policy refuses a script it does not know, by its address or in the document.
    const { readFileSync } = await import('node:fs');
    await page.evaluate(readFileSync(AXE, 'utf8'));
  }
  const found = await page.evaluate(
    async ({ tags, rules }) => {
      const { axe } = window as unknown as {
        axe: {
          run: (
            of: Document,
            how: unknown,
          ) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }>;
        };
      };
      const run = (type: string, values: string[]) =>
        axe.run(document, { runOnly: { type, values }, resultTypes: ['violations'] });
      const both = [await run('tag', tags), await run('rule', rules)];
      return both.flatMap((r) =>
        r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      );
    },
    { tags: TAGS, rules: PAGE_RULES },
  );
  expect(found, `axe on ${name}`).toEqual([]);
}
