#!/usr/bin/env node
// One entry point for every check. Usage: node scripts/verify.mjs [fast [--e2e]|full|docs] [--part P]
//   fast — packages affected since the branch left main (origin/main or the local main, whichever
//          is newer: lib/base-ref.mjs; cached); once before a PR and in the Stop hook. No e2e
//          journeys unless `--e2e` (pnpm verify:e2e, OD-195); CI always runs them.
//   full — everything, no affected filter, plus build and the API boot check; before a PR and in CI.
//   docs — only the steps that read docs and repository scripts (no Flutter, no packages); CI uses
//          it for pull requests and pushes to main that change nothing outside docs/, and as one
//          job of every run.
//   full --part node|dart|build|… — one slice of full for a parallel CI job (lib/verify-steps.mjs
//          PARTS); `docs` plus all the parts cover every full step. A part never records the
//          tree as green.
// Steps run in parallel where they do not conflict (lib/verify-steps.mjs lists the steps and
// why some wait for others). Prints a short summary in the declared step order; full output of
// each step is written to .verify/logs/<step>.log.
// Only one verify may run at a time (lock file), so parallel runs never fight over test databases.
// A fast or full run that ends all green records the tree (lib/green-tree.mjs), so the Stop hook
// does not run the same checks again on an unchanged tree.

import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE_ENV, fetchMain, resolveBase } from './lib/base-ref.mjs';
import { recordGreen, treeState } from './lib/green-tree.mjs';
import { acquireLock, LockBusyError } from './lib/lock.mjs';
import { waitForTurn } from './lib/machine-queue.mjs';
import { PARTS, runSteps, verifySteps } from './lib/verify-steps.mjs';
import { dartWorkspacePackages } from './lib/workspace.mjs';

const MODES = ['fast', 'full', 'docs'];
const [mode = 'fast', ...rest] = process.argv.slice(2);
if (!MODES.includes(mode)) {
  process.stderr.write(`verify: unknown mode "${mode}" (use ${MODES.join(', ')})\n`);
  process.exit(2);
}
let part;
// `fast --e2e` (pnpm verify:e2e): fast mode plus the journeys, when Turborepo's --affected reaches
// @shifa/e2e. Plain fast mode leaves them to CI and to this flag (OD-195).
const e2e = mode === 'fast' && rest.length === 1 && rest[0] === '--e2e';
if (rest.length > 0 && !e2e) {
  if (rest.length !== 2 || rest[0] !== '--part' || mode !== 'full' || !PARTS.includes(rest[1])) {
    process.stderr.write(
      `verify: expected "full --part ${PARTS.join('|')}", got: ${rest.join(' ')}\n`,
    );
    process.exit(2);
  }
  part = rest[1];
}

const root = join(import.meta.dirname, '..');
const stateDir = join(root, '.verify');
const logDir = join(stateDir, 'logs');
const lockFile = join(stateDir, 'lock');
mkdirSync(logDir, { recursive: true });

// verify never waits: a second run fails at once (exit 3) and the caller retries later.
let releaseLock;
try {
  releaseLock = await acquireLock(lockFile);
} catch (err) {
  if (!(err instanceof LockBusyError)) throw err;
  process.stderr.write(
    err.pid
      ? `verify: another run is in progress (pid ${err.pid}); wait for it\n`
      : 'verify: another run is starting; try again in a few seconds\n',
  );
  process.exit(3);
}
process.on('exit', releaseLock);
// One heavy check at a time on this computer (lib/machine-queue.mjs): another worktree's or
// project's check ends first. After the limit this one runs anyway; the Stop hook does not wait
// and gets the same exit 3 as above. `docs` is light and never waits.
if (mode !== 'docs') {
  const noWait = process.env.SHIFA_VERIFY_NO_WAIT === '1';
  const turn = await waitForTurn(`shifa: verify ${process.argv.slice(2).join(' ')}`.trim(), {
    ...(noWait ? { waitMs: 0 } : {}),
    onWait: ({ pid, command, started }) =>
      process.stderr.write(
        `verify: waiting for another check on this computer (${command}, pid ${pid}, since ${started}); up to 30 min\n`,
      ),
  });
  if (turn === 'late') {
    process.stderr.write('verify: another check is still running on this computer\n');
    if (noWait) process.exit(3);
  }
}
// Steps run in parallel, so a stopped verify (Ctrl+C, the Stop hook's timeout) must stop every
// step's process tree before it releases the lock; orphans would overlap the next run.
const children = new Set();
function killTree(child) {
  if (child.exitCode !== null || child.pid === undefined) return;
  try {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], { stdio: 'ignore' });
    } else {
      process.kill(-child.pid, 'SIGTERM'); // the step's own process group (detached below)
    }
  } catch {
    // Already gone.
  }
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    for (const child of children) killTree(child);
    process.exit(130);
  });
}

// Fast mode compares against where this branch left main (lib/base-ref.mjs): origin/main is
// fetched first, so a stale local `main` never turns `--affected` into "everything".
if (mode === 'fast') fetchMain(root);
// env {}: verify chooses the base itself (as the green record does); only its steps read it.
const base = mode === 'fast' ? resolveBase(root, { env: {} }) : null;
const affected = base ? ['--affected'] : [];
const baseEnv = base ? { [BASE_ENV]: base, TURBO_SCM_BASE: base } : {};
// Fast mode skips the tests too slow for the inner loop (apps/api's search benchmark). Opt-out,
// so anything else (full mode, CI's parts, a plain `vitest run`) runs them (security review L2).
const fullEnv = mode === 'fast' ? { SHIFA_SKIP_SLOW_TESTS: '1' } : {};
// A part is a slice of full: it must never mark the tree green.
const treeBefore = mode === 'docs' || part ? null : treeState(root);
const steps = verifySteps(mode, {
  affected,
  part,
  dartPackages: part ? dartWorkspacePackages(root) : [],
  e2e,
});

const logPathOf = (step) => join(logDir, `${step.name.replaceAll('+', '-')}.log`);
const results = (await runSteps(steps, (step) => run(step.cmd, step.args, logPathOf(step)))).map(
  (r) => ({ ...r, logPath: logPathOf(r) }),
);
for (const r of results.filter((x) => x.skipped)) writeFileSync(r.logPath, r.output);

let failed = 0;
const label = [
  mode,
  base ? `affected since ${base.slice(0, 9)}` : null,
  part ? `part ${part}` : null,
];
process.stdout.write(`verify (${label.filter(Boolean).join(', ')})\n`);
for (const r of results) {
  const ok = r.code === 0;
  if (!ok) failed += 1;
  // A step may name what it did not run with a `verify-note: <text>` line (scripts-test in fast
  // mode); the last one is shown on its row.
  const note = [...r.output.matchAll(/^verify-note: (.+)$/gm)].at(-1)?.[1].trim();
  const row = `  ${ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(22)} ${r.seconds}s`;
  process.stdout.write(`${row}${note ? `  (${note})` : ''}\n`);
}
for (const r of results.filter((x) => x.code !== 0)) {
  const tail = r.output.trimEnd().split('\n').slice(-25).join('\n');
  process.stdout.write(`\n--- ${r.name} (last 25 lines; full log: ${r.logPath}) ---\n${tail}\n`);
}
process.stdout.write(failed ? `\n${failed} step(s) failed\n` : '\nall green\n');
process.exitCode = failed ? 1 : 0;

// Recorded only when the tree did not change while the checks ran (an edit mid-run, or a step
// that rewrote a file, must not mark the new tree green).
if (!failed && treeBefore) {
  const treeAfter = treeState(root);
  if (treeAfter?.fingerprint === treeBefore.fingerprint) {
    try {
      recordGreen(root, treeBefore.fingerprint);
    } catch {
      // A read-only state folder only costs the Stop hook a repeat run.
    }
  }
}

function run(cmd, args, logPath) {
  return new Promise((resolve) => {
    // On Windows, pnpm is a .cmd shim that needs a shell. Arguments here are fixed strings
    // from lib/verify-steps.mjs (never user input), so joining them into one command line is safe.
    const win = process.platform === 'win32';
    const child = spawn(win ? [cmd, ...args].join(' ') : cmd, win ? [] : args, {
      cwd: root,
      shell: win,
      // POSIX: a process group per step, so killTree can stop the whole tree.
      detached: !win,
      env: {
        ...process.env,
        ...baseEnv,
        ...fullEnv,
        FORCE_COLOR: '0',
        NO_COLOR: '1',
        TURBO_TELEMETRY_DISABLED: '1',
      },
    });
    children.add(child);
    child.on('exit', () => children.delete(child));
    let output = '';
    child.stdout.on('data', (d) => {
      output += d;
    });
    child.stderr.on('data', (d) => {
      output += d;
    });
    child.on('close', (code) => {
      if (logPath) writeFileSync(logPath, output);
      resolve({ code: code ?? 1, output });
    });
    child.on('error', (err) => {
      output += String(err);
      if (logPath) writeFileSync(logPath, output);
      resolve({ code: 1, output });
    });
  });
}
