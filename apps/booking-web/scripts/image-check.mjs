// The site's image as it will run (slice A-11a-03): built from the folder `pnpm build` left, started
// with a read-only disk, no rights and no API behind it, then asked for what it answers alone:
// robots.txt, a file of the browser's, and the platform's own name, which has no page. It must
// also refuse to start on a server that does not name its addresses. Needs Docker and the build.
/* global fetch, URL */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { setTimeout as wait } from 'node:timers/promises';

const APP = join(import.meta.dirname, '..');
const CONTEXT = join(APP, '.next', 'standalone');
const STATIC = join(CONTEXT, 'apps', 'booking-web', '.next', 'static');
const TAG = 'shifa-site:check';
const NAME = `shifa-site-check-${String(process.pid)}`;

const say = (line) => process.stdout.write(`image-check: ${line}\n`);
function docker(args, options = {}) {
  const run = spawnSync('docker', args, { encoding: 'utf8', ...options });
  if (run.status !== 0) {
    throw new Error(`docker ${args[0]} failed:\n${run.stdout ?? ''}${run.stderr ?? ''}`);
  }
  return `${run.stdout}${run.stderr}`.trim();
}

const FLAGS = [
  '--read-only',
  '--cap-drop=ALL',
  '--security-opt=no-new-privileges',
  '--memory=512m',
];

async function ready(origin) {
  for (let i = 0; i < 100; i++) {
    const up = await fetch(`${origin}/robots.txt`).then(
      (r) => r.status === 200,
      () => false,
    );
    if (up) return;
    await wait(200);
  }
  throw new Error(`the site did not answer:\n${docker(['logs', NAME])}`);
}

async function expectStatus(url, status) {
  const response = await fetch(url);
  if (response.status !== status) {
    throw new Error(`${new URL(url).pathname} answered ${String(response.status)}`);
  }
}

try {
  if (!existsSync(STATIC)) throw new Error('.next/standalone is missing: build first');
  docker(['build', '--quiet', '-f', join(APP, 'Dockerfile'), '-t', TAG, CONTEXT]);
  say('built');
  docker(['run', '-d', '--name', NAME, ...FLAGS, '-p', '127.0.0.1::5175', TAG]);
  const port = docker(['port', NAME, '5175/tcp']).split(':').at(-1);
  // Its own address as BOOKING_WEB_URL defaults to it: the port outside is Docker's choice, so the
  // platform's name is not recognised and every page is "not ours".
  const origin = `http://127.0.0.1:${port}`;
  await ready(origin);
  const chunk = readdirSync(join(STATIC, 'chunks')).find((f) => f.endsWith('.js'));
  await expectStatus(`${origin}/_next/static/chunks/${chunk}`, 200);
  await expectStatus(`${origin}/`, 404);
  const logs = docker(['logs', NAME]);
  if (/EROFS|EACCES/.test(logs)) throw new Error(`it tries to write:\n${logs}`);
  say('answers with a read-only disk');
  const unnamed = spawnSync(
    'docker',
    ['run', '--rm', ...FLAGS, '-e', 'DEPLOYMENT_ENVIRONMENT=production', TAG],
    { encoding: 'utf8', timeout: 30_000 },
  );
  if (unnamed.status !== 1 || !unnamed.stderr.includes('BOOKING_WEB_URL')) {
    throw new Error('a server without its addresses started');
  }
  say('refuses to start without its addresses');
  say('ok');
} catch (error) {
  say(error instanceof Error ? error.message : 'failed');
  process.exitCode = 1;
} finally {
  spawnSync('docker', ['rm', '-f', NAME], { stdio: 'ignore' });
}
