// The commit `verify fast` compares the tree against: where this branch left main. Shared by
// scripts/verify.mjs (Turborepo's --affected through TURBO_SCM_BASE), the script-test selection
// (lib/script-tests.mjs), the e2e runner and the green-tree record.
//
// A bare local `main` is not enough: a cloud session clones a snapshot whose local `main` can be
// days behind the branch it works on (seen 2026-12-12: 12 merged slices behind, so `--affected`
// listed all 40 packages and the e2e journeys ran on a branch with no change at all). The base is
// therefore the newest merge base of HEAD with `origin/main` and with the local `main`.
import { spawnSync } from 'node:child_process';

/** The environment variable verify sets for its steps, so each one uses the same base. */
export const BASE_ENV = 'SHIFA_VERIFY_BASE';

/** Where main may be; the local one can be behind. */
export const MAIN_REFS = ['refs/remotes/origin/main', 'refs/heads/main'];

function git(root, args, timeout = 30_000) {
  // Never a credential prompt: the Stop hook runs this unattended.
  const r = spawnSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    timeout,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  return r.status === 0 ? r.stdout.trim() : null;
}

/**
 * Updates `origin/main` (quietly; offline or without a remote it changes nothing). Verify calls it
 * once per run, before it computes the base.
 * @param {string} root
 */
export function fetchMain(root) {
  if (!git(root, ['remote', 'get-url', 'origin'])) return false;
  return git(root, ['fetch', '--quiet', '--no-tags', 'origin', 'main'], 20_000) !== null;
}

/**
 * The commit to compare against, or null when there is no main to compare with (the caller then
 * checks everything). `env` wins when verify already chose a base for its steps.
 * @param {string} root
 * @param {{ env?: NodeJS.ProcessEnv }} [options]
 * @returns {string | null}
 */
export function resolveBase(root, { env = process.env } = {}) {
  // Only a full object id that is a commit HEAD descends from (security review L1).
  const given = env[BASE_ENV];
  if (given && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(given)) {
    const commit = git(root, [
      'rev-parse',
      '--verify',
      '--quiet',
      '--end-of-options',
      `${given}^{commit}`,
    ]);
    const ancestor = spawnSync('git', ['merge-base', '--is-ancestor', given, 'HEAD'], {
      cwd: root,
    });
    if (commit === given && ancestor.status === 0) return given;
  }
  /** @type {string[]} */
  const bases = [];
  for (const ref of MAIN_REFS) {
    const commit = git(root, [
      'rev-parse',
      '--verify',
      '--quiet',
      '--end-of-options',
      `${ref}^{commit}`,
    ]);
    if (!commit) continue;
    const base = git(root, ['merge-base', 'HEAD', commit]);
    if (base && !bases.includes(base)) bases.push(base);
  }
  if (bases.length === 0) return null;
  // The newest: the merge base every other one is an ancestor of.
  return bases.reduce((newest, candidate) => {
    const r = spawnSync('git', ['merge-base', '--is-ancestor', newest, candidate], { cwd: root });
    return r.status === 0 ? candidate : newest;
  });
}
