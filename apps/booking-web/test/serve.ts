// The site as its image runs it: built once for all test files (`build.ts`), one server per file.
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { join } from 'node:path';

const APP = join(import.meta.dirname, '..');
const DIST = '.next/test';
export const SITE = 'shifa.invalid';

export const run = (script: string, env: Record<string, string> = {}) =>
  spawn(process.execPath, [script], {
    cwd: APP,
    env: { ...process.env, SHIFA_SITE_DIST: DIST, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createServer();
    probe.listen(0, '127.0.0.1', () => {
      const found = (probe.address() as { port: number }).port;
      probe.close(() => {
        resolve(found);
      });
    });
  });

const isUp = (port: number, host: string) =>
  new Promise<boolean>((resolve) => {
    const sent = request(
      { host: '127.0.0.1', port, path: '/robots.txt', headers: { host } },
      (r) => {
        r.resume();
        resolve(r.statusCode === 200);
      },
    );
    sent.on('error', () => {
      resolve(false);
    });
    sent.end();
  });

export interface Site {
  port: number;
  close: () => void;
}

/** `site`: the address the clinics' pages are under; a browser needs one that is this machine. */
export async function startSite(api: string, site = `https://${SITE}`): Promise<Site> {
  const port = await freePort();
  const url = new URL(site);
  if (url.protocol === 'http:') url.port = String(port);
  // The folder the image holds, not `next start`.
  const server = run(`${DIST}/standalone/apps/booking-web/server.js`, {
    PORT: String(port),
    // The image's value; with 127.0.0.1 Next takes its own rewrites for another server's.
    HOSTNAME: '0.0.0.0',
    BOOKING_WEB_URL: url.origin,
    SHIFA_API_URL: api,
  });
  for (let i = 0; i < 100; i++) {
    if (await isUp(port, url.host)) return { port, close: () => server.kill() };
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  server.kill();
  throw new Error('the site did not start');
}
