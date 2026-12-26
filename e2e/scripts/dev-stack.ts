// The process behind `pnpm app:up` (scripts/app.mjs, docs/process/run-the-app.md): the stack of
// stack.ts with the dev servers on fixed ports, every port on 127.0.0.1, and the demo of
// seed-demo.ts. scripts/app.mjs starts it apart from the terminal; it runs until `pnpm app:down`
// asks it to stop, and then stops what it started. It writes its containers' ids to a file and
// leaves it there: scripts/app.mjs removes by those ids what stayed, then the file; accounts' keys and sessions never leave its memory but to a
// `pnpm app:*` command that asks over its channel.
import { mkdirSync, writeFileSync } from 'node:fs';
import { get } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { channelPath, serve, stateFolder } from '../../scripts/lib/app-channel.mjs';
import { PLATFORM, writes } from '../support/phone.ts';
import { RUN_ENV, type RunUrls } from '../support/run.ts';
import { nextCode } from '../support/totp.ts';
import { keepContainersLocal } from './local-containers.ts';
import {
  DEMO_ADDRESS,
  DEMO_PASSWORD,
  DEMO_PATIENT_PHONE,
  type DemoAccount,
  seedDemo,
} from './seed-demo.ts';
import { type Ports, Stops, startStack } from './stack.ts';

/** A code with less time left than this is not worth typing: the next one is given. */
const CODE_LEFT_MS = 8000;
const STEP_MS = 30_000;

type Request =
  | { do: 'state' | 'stop' }
  | { do: 'code' | 'session'; role: string }
  | { do: 'keep'; role: string; session: DemoAccount['session'] }
  | { do: 'whatsapp'; phone: string; words: string };

const root = fileURLToPath(new URL('../../', import.meta.url));
const state = stateFolder();
const record = join(state, 'run.json');
const { values } = parseArgs({ options: { ports: { type: 'string' } } });
if (!values.ports) throw new Error('started by pnpm app:up');
const ports = JSON.parse(values.ports) as Ports;

const say = (line: string) => process.stdout.write(`${new Date().toISOString()} ${line}\n`);
const stops = new Stops();
const containers: string[] = [];
const networks: string[] = [];
let phase = 'starting';
let failed: string | null = null;
let run: RunUrls | null = null;
let accounts: DemoAccount[] = [];
let end: () => void = () => undefined;
const ended = new Promise<void>((resolve) => {
  end = resolve;
});

const step = (line: string) => {
  phase = line;
  say(line);
};
const keepRecord = () => {
  writeFileSync(record, JSON.stringify({ pid: process.pid, root, containers, networks }), {
    mode: 0o600,
  });
};
const account = (role: string): DemoAccount => {
  const found = accounts.find((one) => one.role === role);
  if (!found) throw new Error('the accounts are not ready yet');
  return found;
};

async function code(role: string): Promise<{ code: string; seconds: number }> {
  const { key } = account(role);
  const left = STEP_MS - (Date.now() % STEP_MS);
  if (left < CODE_LEFT_MS) await new Promise((resolve) => setTimeout(resolve, left + 50));
  const digits = await nextCode(key);
  return { code: digits, seconds: Math.floor((STEP_MS - (Date.now() % STEP_MS)) / 1000) };
}

async function answer(request: Request): Promise<unknown> {
  switch (request.do) {
    case 'state':
      return {
        pid: process.pid,
        root,
        phase,
        failed,
        ready:
          run && accounts.length > 0
            ? {
                run,
                password: DEMO_PASSWORD,
                address: DEMO_ADDRESS,
                patientPhone: DEMO_PATIENT_PHONE,
                accounts: accounts.map(({ role, app, clinic, name, phone }) => ({
                  ...{ role, app, clinic, name, phone },
                })),
              }
            : null,
      };
    case 'code':
      return code(request.role);
    case 'session':
      return { phone: account(request.role).phone, session: account(request.role).session };
    case 'keep':
      account(request.role).session = request.session;
      return {};
    case 'whatsapp':
      if (!run) throw new Error('the app is not ready yet');
      await writes(PLATFORM, request.phone, request.words);
      return {};
    case 'stop':
      end();
      await finished;
      return { stopped: true };
  }
}

/**
 * The status the clinic's page answers. Its address goes in the Host header, which `fetch` would
 * drop: on Linux a name under `.localhost` may lead nowhere outside a browser.
 */
const bookingPage = (port: string) =>
  new Promise<number | undefined>((resolve, reject) => {
    const headers = { host: `${DEMO_ADDRESS}.localhost:${port}` };
    get({ host: '127.0.0.1', port, headers }, (page) => {
      page.resume();
      page.once('end', () => {
        resolve(page.statusCode);
      });
    }).once('error', reject);
  });

async function start(): Promise<void> {
  // No reaper: test runs share one, and it clears nothing while anyone is connected to it, so a
  // stack that stays up for hours would keep what crashed runs left. The recorded ids do its work.
  process.env['TESTCONTAINERS_RYUK_DISABLED'] = 'true';
  keepContainersLocal({
    container: (id) => {
      containers.push(id);
      keepRecord();
    },
    network: (id) => {
      networks.push(id);
      keepRecord();
    },
  });
  step('starting the database and the services');
  const stack = await startStack({
    ports,
    apps: 'dev',
    allowed: [DEMO_PATIENT_PHONE],
    say: step,
    stops,
  });
  // The slot is for starting: a stack that stays up does not keep test runs waiting.
  stack.releaseSlot();
  void stack.apiEnded.then((log) => {
    if (phase === 'stopping') return;
    failed = 'the API stopped by itself; run pnpm app:down, then pnpm app:up';
    say(`${failed}\n${log}`);
  });
  // Vite ends the process at once on SIGTERM; the containers would stay.
  process.removeAllListeners('SIGTERM');
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) process.on(signal, end);

  process.env[RUN_ENV] = JSON.stringify(stack.run);
  step('filling in the demo data');
  const browser = await chromium.launch();
  const closeBrowser = () => browser.close();
  await stops.add(closeBrowser);
  accounts = await seedDemo({ browser, urls: { ...stack.seed, ...stack.run }, say: step });
  await closeBrowser();
  // Drawn once here, so the first person to open the page does not wait for its compiling.
  step('opening the booking page once');
  const { port } = new URL(stack.run.site);
  const status = await bookingPage(port).catch((err: unknown) => String(err));
  if (status !== 200) say(`the booking page answered ${String(status)}`);
  run = stack.run;
  step('ready');
}

mkdirSync(state, { recursive: true, mode: 0o700 });
let settle: () => void = () => undefined;
const finished = new Promise<void>((resolve) => {
  settle = resolve;
});
const channel = await serve(channelPath(state), (request) => answer(request as Request));
keepRecord();
const starting = start();
try {
  await Promise.race([starting, ended]);
  await ended;
} catch (err) {
  failed = err instanceof Error ? err.message : 'the start failed';
  say(failed);
  process.exitCode = 1;
}
step('stopping');
await stops.all();
// Asked to stop while starting: a container on its way up is stopped as it arrives.
await Promise.race([
  starting.catch(() => undefined),
  new Promise((resolve) => setTimeout(resolve, 60_000)),
]);
settle();
say('stopped');
// `up` reads why it failed before the channel closes.
if (process.exitCode === 1) await new Promise((resolve) => setTimeout(resolve, 3000));
await channel.close();
process.exit();
