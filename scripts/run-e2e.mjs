#!/usr/bin/env node
// `node scripts/run-e2e.mjs [--fast | --shard=i/n]`: verify's `e2e` step (slice A-01-06; plan in
// lib/e2e.mjs). Needs Docker (the harness database) and Playwright's Chromium.
import { spawnSync } from 'node:child_process';
import { resolveBase } from './lib/base-ref.mjs';
import { e2eAffected, e2eArgs, e2ePlan } from './lib/e2e.mjs';

const { fast, shard } = e2eArgs(process.argv.slice(2));
const shell = process.platform === 'win32';

function affected() {
  // The same base as the rest of verify (lib/base-ref.mjs); verify passes its choice in the env.
  const base = resolveBase(process.cwd());
  const result = spawnSync('pnpm', ['exec', 'turbo', 'ls', '--affected', '--output=json'], {
    encoding: 'utf8',
    shell,
    env: base ? { ...process.env, TURBO_SCM_BASE: base } : process.env,
  });
  // Without a comparison (no main, shallow clone), run the journeys rather than skip them.
  if (result.status !== 0) return true;
  return e2eAffected(result.stdout);
}

for (const step of e2ePlan({ fast, affected: fast ? affected() : false, shard })) {
  if ('note' in step) {
    process.stdout.write(`verify-note: ${step.note}\n`);
    continue;
  }
  const result = spawnSync(step.cmd, step.args, { stdio: 'inherit', shell });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
