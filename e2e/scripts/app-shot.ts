// `pnpm app:shot` (scripts/app.mjs): one picture of one address of the running app, as one of its
// accounts, with the secrets of support/look.ts masked and never inside the repository. The
// account's session is asked of the running stack and given back, so a second picture signs in
// only when the session has ended. What went wrong in the page is printed beside the path.
import { type Browser, type BrowserContextOptions, chromium, type Page } from '@playwright/test';
import { DESKTOP, PHONE } from '../../scripts/lib/app.mjs';
import { ask } from '../../scripts/lib/app-channel.mjs';
import { picture } from '../support/look.ts';
import { answerChallenge, signInThroughScreen } from '../support/screens.ts';
import { DEMO_PASSWORD, type DemoAccount } from './seed-demo.ts';

interface Shot {
  channel: string;
  url: string;
  /** Null on the booking site, which has no accounts here. */
  role: string | null;
  dark: boolean;
  phone: boolean;
  folder: string;
  name: string;
}

const say = (line: string) => process.stdout.write(`${line}\n`);

const SETTLE_WITHIN_MS = 30_000;
const LOADING = '[data-slot="skeleton"], [aria-busy="true"]';

/**
 * Waits until nothing has been asked of the server and nothing is drawn as loading for most of a
 * second; `networkidle` is content with any earlier quiet moment. False: it never rested.
 */
function restOf(page: Page): () => Promise<boolean> {
  const open = new Set<unknown>();
  let last = Date.now();
  page.on('request', (request) => {
    open.add(request);
    last = Date.now();
  });
  const over = (request: unknown) => {
    open.delete(request);
    last = Date.now();
  };
  page.on('requestfinished', over);
  page.on('requestfailed', over);
  return async () => {
    const deadline = Date.now() + SETTLE_WITHIN_MS;
    while (Date.now() < deadline) {
      if ((await page.locator(LOADING).count()) > 0) last = Date.now();
      else if (open.size === 0 && Date.now() - last > 800) return true;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return false;
  };
}

/** Opens the address signed in, through the sign-in screens when the kept session has ended. */
async function openAs(page: Page, shot: Shot, phone: string): Promise<void> {
  await page.goto(shot.url);
  const signIn = page.getByRole('heading', { name: 'تسجيل الدخول' });
  const landed = page.locator('main h1, main h2, h1').first();
  await landed.waitFor({ timeout: 60_000 });
  if (!(await signIn.isVisible())) return;
  const { origin } = new URL(shot.url);
  await signInThroughScreen(page, origin, phone, DEMO_PASSWORD);
  await answerChallenge(page, async () => {
    const answer = await ask(shot.channel, { do: 'code', role: shot.role });
    return (answer as { code: string }).code;
  });
  await page.waitForURL((url) => !/^\/(sign-in|mfa)$/.test(url.pathname));
  const session = await page.context().storageState();
  await ask(shot.channel, { do: 'keep', role: shot.role, session });
  await page.goto(shot.url);
}

async function take(browser: Browser, shot: Shot): Promise<void> {
  const options: BrowserContextOptions = {
    viewport: shot.phone ? PHONE : DESKTOP,
    isMobile: shot.phone,
    hasTouch: shot.phone,
    colorScheme: shot.dark ? 'dark' : 'light',
    locale: 'ar-SY',
    timezoneId: 'Asia/Damascus',
    serviceWorkers: 'block',
  };
  let phone = '';
  if (shot.role !== null) {
    const kept = await ask(shot.channel, { do: 'session', role: shot.role });
    const account = kept as Pick<DemoAccount, 'phone' | 'session'>;
    options.storageState = account.session;
    phone = account.phone;
  }
  const page = await (await browser.newContext(options)).newPage();
  const problems = new Set<string>();
  page.on('pageerror', (err) => problems.add(`script error: ${err.message}`));
  page.on('response', (res) => {
    if (res.status() >= 500) problems.add(`${String(res.status())} ${new URL(res.url()).pathname}`);
  });
  // The dev servers compile a page the first time it is opened.
  page.setDefaultNavigationTimeout(90_000);
  const rested = restOf(page);
  if (shot.role === null) await page.goto(shot.url);
  else await openAs(page, shot, phone);
  if (!(await rested())) problems.add('still loading after 30 seconds');
  // Next's own badge, which only its dev server draws.
  await page.addStyleTag({ content: 'nextjs-portal { display: none }' }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const path = await picture(page, shot.folder, shot.name);
  say(path);
  const at = new URL(page.url());
  if (at.href !== new URL(shot.url).href) say(`the app went to ${at.pathname}`);
  for (const problem of problems) say(`in the page: ${problem}`);
}

const shot = JSON.parse(process.argv[2] ?? '{}') as Shot;
const browser = await chromium.launch();
try {
  await take(browser, shot);
} catch (err) {
  process.stderr.write(`app: ${err instanceof Error ? err.message : 'the picture failed'}\n`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
