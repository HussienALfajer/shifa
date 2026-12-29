#!/usr/bin/env node
// Stop: when code (not only docs) changed, runs `verify fast` and sends Claude back to work with
// the summary if it fails. It makes one attempt per stop (Claude Code sets stop_hook_active on
// the retry). Skipped when:
//   - nothing in code changed, or the tree is identical to the last green verify, whether the
//     hook or `pnpm verify` ran it (scripts/lib/green-tree.mjs; verify records it);
//   - `.claude/state/building` exists (/build-slice builds the slice straight through and runs
//     its checks once at the end, ADR-0055);
//   - another verify holds the lock, or another heavy check runs on this computer
//     (scripts/lib/machine-queue.mjs); it says so, and the next stop checks the tree if it is still
//     uncommitted, otherwise CI does.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { isGreen, treeState } from '../../scripts/lib/green-tree.mjs';
import { projectDir, readEvent } from './lib/io.mjs';
import { codeChanges } from './lib/policy.mjs';

const event = await readEvent();
if (event.stop_hook_active) process.exit(0);

const root = projectDir(event);
if (existsSync(join(root, '.claude', 'state', 'building'))) process.exit(0);

const tree = treeState(root);
if (!tree) process.exit(0);
if (codeChanges(tree.status).length === 0) process.exit(0);
if (isGreen(root, tree.fingerprint)) process.exit(0);

// Stay under the hook's 600 s timeout so verify is never orphaned holding its lock. A green run
// records the tree itself, so the next stop on the same tree is skipped.
const run = spawnSync(process.execPath, [join(root, 'scripts', 'verify.mjs'), 'fast'], {
  cwd: root,
  encoding: 'utf8',
  // Waiting for another project's check would use up the time below and look like a failure.
  env: { ...process.env, SHIFA_VERIFY_NO_WAIT: '1' },
  timeout: 540_000,
});
if (run.status === 0) process.exit(0);
if (run.status === 3) {
  process.stdout.write(
    JSON.stringify({
      systemMessage: 'verify did not run: another check is running. This tree is unchecked.',
    }),
  );
  process.exit(0);
}

const summary = (run.stdout || run.stderr || String(run.error ?? ''))
  .trim()
  .split('\n')
  .slice(-40)
  .join('\n');
process.stdout.write(
  JSON.stringify({
    decision: 'block',
    reason: `verify (fast) failed for uncommitted code changes. Fix the cause, then stop again. If you are waiting for the owner on purpose, say so and stop (a wrong locked test is not a reason: see /build-slice step 2).\n${summary}`,
  }),
);
process.exit(0);
