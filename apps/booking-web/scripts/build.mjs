// `next build`, whatever NODE_ENV the shell carries: Next refuses to build with `development` set,
// which our cloud sessions and some developers' shells have. Works on Windows too. Then the
// browser's files go into the standalone folder, so that folder alone is the server (Dockerfile).
import { spawnSync } from 'node:child_process';
import { cpSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import process from 'node:process';

const app = join(import.meta.dirname, '..');
const dist = process.env['SHIFA_SITE_DIST'] ?? '.next';
const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
const { status } = spawnSync(process.execPath, [next, 'build'], {
  cwd: app,
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1' },
});
if (status !== 0) process.exit(status ?? 1);
cpSync(
  join(app, dist, 'static'),
  join(app, dist, 'standalone', 'apps', 'booking-web', dist, 'static'),
  { recursive: true },
);
