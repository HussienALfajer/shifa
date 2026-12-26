#!/usr/bin/env node
// `pnpm app:up | app:down | app:shot | app:code | app:whatsapp` (docs/process/run-the-app.md): the
// whole product on this computer with demo data. The pure part is lib/app.mjs, the channel to the
// running stack lib/app-channel.mjs, the stack e2e/scripts/dev-stack.ts.
import { spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { join } from 'node:path';
import {
  addressOf,
  busyMessage,
  busyPorts,
  otherCheckout,
  parseArgs,
  parseRecord,
  portsWith,
  removeLeftovers,
  shotName,
  summary,
  UsageError,
} from './lib/app.mjs';
import { ask, channelPath, stateFolder } from './lib/app-channel.mjs';
import { createStackIo } from './lib/stack-io.mjs';

const root = join(import.meta.dirname, '..');
const io = createStackIo(root, 'app');
const state = stateFolder();
const channel = channelPath(state);
const record = join(state, 'run.json');
const log = join(state, 'up.log');
const READY_WITHIN_MS = 10 * 60_000;

const say = (line) => io.out(`app: ${line}`);
const print = (lines) => {
  for (const line of lines) io.out(line);
};

/** Someone answers on the port, on either address `localhost` may mean. */
const isBusy = async (port) => {
  const answers = (host) =>
    new Promise((done) => {
      const socket = connect({ host, port, timeout: 1000 });
      const say = (value) => {
        socket.destroy();
        done(value);
      };
      socket.once('connect', () => say(true));
      socket.once('timeout', () => say(false));
      socket.once('error', () => say(false));
    });
  return (await Promise.all([answers('127.0.0.1'), answers('::1')])).includes(true);
};

const logEnd = () => readFileSync(log, 'utf8').trimEnd().split('\n').slice(-15);

/** Waits while a stack is on its way out, two minutes at most; what is there after that. */
async function untilGone() {
  let now = await ask(channel, { do: 'state' }).catch(() => null);
  for (let i = 0; i < 120 && now?.phase === 'stopping'; i += 1) {
    await io.sleep(1000);
    now = await ask(channel, { do: 'state' }).catch(() => null);
  }
  return now;
}

/** Waits until the stack answers that it is ready; says each step once. */
async function untilReady(child) {
  const deadline = Date.now() + READY_WITHIN_MS;
  let last = '';
  while (Date.now() < deadline) {
    const now = await ask(channel, { do: 'state' }).catch(() => null);
    if (now && now.phase !== last && now.phase !== 'stopping') {
      last = now.phase;
      say(last);
    }
    if (now?.ready && !now.failed) return now.ready;
    if (now?.failed || (now === null && child?.exitCode !== null)) {
      say(`the start failed${now?.failed ? `: ${now.failed}` : ''}; the end of ${log}:`);
      print(logEnd());
      // pnpm ends what a failed command left behind: the stack stops its services first.
      if ((await untilGone()) === null) await cleanLeftovers();
      return null;
    }
    await io.sleep(500);
  }
  say(`not ready after ${READY_WITHIN_MS / 60_000} minutes; see ${log}, then pnpm app:down`);
  return null;
}

/**
 * After a stack has ended, however it did: removes by id what it did not stop itself, and only
 * then the record of those ids. True when nothing is left.
 */
async function cleanLeftovers() {
  const left = parseRecord(io.readFile(record));
  if (left === null) return true;
  const { removed, remain } = await removeLeftovers(left, io);
  if (removed > 0) say(`removed ${removed} of its containers and networks that had stayed`);
  if (remain > 0) {
    say(`${remain} of its containers and networks could not be removed. Is Docker running? Then`);
    say(`run pnpm app:down again; their ids are in ${record}`);
    return false;
  }
  rmSync(record, { force: true });
  return true;
}

/** One stack runs per computer: what it shows and holds is another checkout's, so nothing is done. */
function refuseOther(now) {
  const other = otherCheckout(now, root);
  if (other === null) return;
  throw new UsageError(
    `the app is running from ${other}, not from this checkout. Use it there, or stop it with\n` +
      'pnpm app:down --other (it may be in use) and start this one with pnpm app:up',
  );
}

async function alreadyRunning(now) {
  refuseOther(now);
  say(now.ready ? 'already running' : 'already starting');
  const ready = await untilReady(null);
  if (!ready) return 1;
  print(summary(ready));
  return 0;
}

/** The running stack's state; one on its way out is waited for. */
async function current() {
  const now = await ask(channel, { do: 'state' });
  if (now?.phase !== 'stopping') return now;
  say('an earlier run is stopping; waiting for it');
  return untilGone();
}

async function up({ shift }) {
  const now = await current();
  if (now) return alreadyRunning(now);
  const began = Date.now();
  const docker = await io.run('docker', ['info', '--format', '{{.ServerVersion}}'], {
    capture: true,
    captureErr: true,
  });
  if (docker.code !== 0) {
    say('Docker does not answer. Start Docker Desktop (or the Docker service), wait until it');
    say('says it is running, then run pnpm app:up again.');
    return 1;
  }
  if (!(await cleanLeftovers())) return 1;
  const ports = portsWith(shift);
  const busy = await busyPorts(ports, isBusy);
  if (busy.length > 0) {
    for (const line of busyMessage(busy)) say(line);
    return 1;
  }
  const { chromium } = createRequire(join(root, 'e2e', 'package.json'))('@playwright/test');
  if (!existsSync(chromium.executablePath())) {
    say('Chromium is missing: pnpm --filter @shifa/e2e exec playwright install chromium');
    return 1;
  }
  say('building the API (over a minute the first time, seconds after)');
  const build = await io.run('pnpm', ['exec', 'turbo', 'run', 'build', '--filter=@shifa/api'], {
    capture: true,
    captureErr: true,
  });
  if (build.code !== 0) {
    print(`${build.stdout}${build.stderr}`.trimEnd().split('\n').slice(-30));
    say('the API does not build');
    return 1;
  }
  mkdirSync(state, { recursive: true, mode: 0o700 });
  const out = openSync(log, 'w', 0o600);
  // Apart from this terminal: closing it does not end the app.
  const child = spawn(
    process.execPath,
    [join(root, 'e2e', 'scripts', 'dev-stack.ts'), '--ports', JSON.stringify(ports)],
    { cwd: root, detached: true, windowsHide: true, stdio: ['ignore', out, out] },
  );
  closeSync(out);
  const ready = await untilReady(child);
  child.unref();
  if (!ready) return 1;
  say(`ready in ${Math.round((Date.now() - began) / 1000)} seconds`);
  print(summary(ready));
  return 0;
}

async function down({ other }) {
  if (!other) refuseOther(await ask(channel, { do: 'state' }));
  const stopped = await ask(channel, { do: 'stop' });
  if (!(await cleanLeftovers())) return 1;
  say(stopped ? 'stopped' : 'not running');
  return 0;
}

const running = async () => {
  const now = await ask(channel, { do: 'state' });
  refuseOther(now);
  if (now?.ready) return now.ready;
  throw new UsageError(now ? 'still starting: wait for pnpm app:up' : 'not running: pnpm app:up');
};

async function shot(request) {
  const ready = await running();
  const job = {
    channel,
    url: addressOf(ready, request.app, request.path),
    role: request.role,
    dark: request.dark,
    phone: request.phone,
    folder: request.out ?? join(state, 'shots'),
    name: shotName(request),
  };
  const script = join(root, 'e2e', 'scripts', 'app-shot.ts');
  return (await io.run(process.execPath, [script, JSON.stringify(job)])).code;
}

async function main(request) {
  switch (request.do) {
    case 'up':
      return up(request);
    case 'down':
      return down(request);
    case 'shot':
      return shot(request);
    case 'code': {
      await running();
      const { code, seconds } = await ask(channel, request);
      io.out(code);
      process.stderr.write(`app: valid for about ${seconds} seconds, once\n`);
      return 0;
    }
    default:
      await running();
      await ask(channel, request);
      say('sent');
      return 0;
  }
}

try {
  process.exitCode = await main(parseArgs(process.argv.slice(2)));
} catch (err) {
  process.stderr.write(`app: ${err.message}\n`);
  process.exitCode = err instanceof UsageError ? 2 : 1;
}
// The started stack holds nothing of this process, but its handle would keep it waiting.
process.exit();
