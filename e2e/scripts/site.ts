// The public site for the journeys (slice A-11a-03): the built server the image holds, on a port of its
// own, behind the run's API. A clinic's page is `<address>.localhost:<port>`, which Chromium takes
// to this computer without a name server.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(
  new URL('../../apps/booking-web/.next/standalone/apps/booking-web/server.js', import.meta.url),
);

/** Runs until the returned function is called. */
export async function startSite(port: number, api: string): Promise<() => Promise<unknown>> {
  if (!existsSync(SERVER)) throw new Error('apps/booking-web/.next is missing: build first');
  const site = `http://localhost:${String(port)}`;
  const child = spawn(process.execPath, [SERVER], {
    env: {
      ...process.env,
      PORT: String(port),
      HOSTNAME: '0.0.0.0',
      BOOKING_WEB_URL: site,
      SHIFA_API_URL: api,
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const gone = new Promise<void>((resolve) => {
    child.once('exit', () => {
      resolve();
    });
  });
  const stop = () => {
    child.kill('SIGKILL');
    return gone;
  };
  for (let i = 0; i < 100; i += 1) {
    const up = await fetch(`${site}/robots.txt`).then(
      (answer) => answer.status === 200,
      () => false,
    );
    if (up) return stop;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await stop();
  throw new Error('the public site did not start');
}
