// The public site for the journeys (slice A-11a-03): the built server the image holds, on a port of its
// own, behind the run's API. A clinic's page is `<address>.localhost:<port>`, which Chromium takes
// to this computer without a name server. `pnpm app:up` runs `next dev` in its place (hot reload).
import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const APP = fileURLToPath(new URL('../../apps/booking-web/', import.meta.url));
const SERVER = fileURLToPath(
  new URL('../../apps/booking-web/.next/standalone/apps/booking-web/server.js', import.meta.url),
);

type Stop = () => Promise<unknown>;

async function untilUp(site: string, tries: number, child: ChildProcess): Promise<Stop> {
  const gone = new Promise<void>((resolve) => {
    child.once('exit', () => {
      resolve();
    });
  });
  const stop = () => {
    // The dev server ends the process below it only when it leaves by itself: its pipe is closed.
    const pipe = child.stdio[3];
    if (pipe) pipe.destroy();
    else child.kill('SIGKILL');
    return gone;
  };
  for (let i = 0; i < tries && child.exitCode === null; i += 1) {
    const up = await fetch(`${site}/robots.txt`).then(
      (answer) => answer.status === 200,
      () => false,
    );
    if (up) return stop;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (child.exitCode === null) await stop();
  throw new Error('the public site did not start');
}

const settings = (port: number, api: string) => ({
  PORT: String(port),
  BOOKING_WEB_URL: `http://localhost:${String(port)}`,
  SHIFA_API_URL: api,
});

/** Runs until the returned function is called. */
export async function startSite(port: number, api: string): Promise<Stop> {
  if (!existsSync(SERVER)) throw new Error('apps/booking-web/.next is missing: build first');
  const child = spawn(process.execPath, [SERVER], {
    env: { ...process.env, ...settings(port, api), HOSTNAME: '0.0.0.0' },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  return untilUp(`http://localhost:${String(port)}`, 100, child);
}

/**
 * The site's dev server on 127.0.0.1. It must be named `localhost`: given an address, Next takes
 * its own rewrites for another server's and asks itself forever (docs/process/public-site.md).
 */
export async function startSiteDev(port: number, api: string, options: string): Promise<Stop> {
  const next = createRequire(`${APP}package.json`).resolve('next/dist/bin/next');
  const child = spawn(
    process.execPath,
    [next, 'dev', '--port', String(port), '--hostname', 'localhost'],
    {
      cwd: APP,
      env: {
        ...process.env,
        ...settings(port, api),
        NODE_ENV: 'development',
        NEXT_TELEMETRY_DISABLED: '1',
        NODE_OPTIONS: `--dns-result-order=ipv4first ${options}`,
        SHIFA_END_WITH: '3',
      },
      // Not its stdin: the process below it takes that one too, and on Windows waits for a read
      // of the first to end before it starts.
      stdio: ['ignore', 'inherit', 'inherit', 'pipe'],
      windowsHide: true,
    },
  );
  return untilUp(`http://127.0.0.1:${String(port)}`, 1200, child);
}
