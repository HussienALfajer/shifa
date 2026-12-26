// What scripts/check-protected-files.mjs checks: the change against main neither modifies nor
// deletes a merged migration, a research archive file, or an accepted ADR beyond its Status line.
// The edit hook refuses the same edits (checkKept in .claude/hooks/lib/policy.mjs), but hooks do
// not run in Project threads, so CI repeats the rule on the whole change.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkKept, isSettledAdr } from '../../.claude/hooks/lib/policy.mjs';
import { resolveBase } from './base-ref.mjs';

const THIS_FILE = 'scripts/lib/protected-files.mjs';

/**
 * Protected files that one pull request may change or delete all the same: a secret or a private
 * note in the archive, a revert. An entry counts only in the change that adds it, so it opens
 * nothing later. That pull request waits for the owner (docs/process/verify.md).
 * @type {{ path: string, reason: string }[]}
 */
export const EXCEPTIONS = [];

function git(root, args) {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  return r.status === 0 ? r.stdout : null;
}

/** An ADR's text with its (first) Status line blanked; a removed line still shows. */
const withoutStatus = (text) => text.replaceAll('\r\n', '\n').replace(/^Status:.*$/m, 'Status:');

/**
 * @param {{ status: string, path: string }[]} changes files that exist on main and are changed
 * @param {{ before: (path: string) => string, after: (path: string) => string | null }} read
 *   `before`: the text on main; `after`: the text now, null when the file is gone
 * @param {{ path: string, reason: string }[]} [exceptions]
 * @param {(note: string) => void} [onExcepted] told of each exception that was used
 * @returns {string[]} one reason per protected file
 */
export function protectedProblems(
  changes,
  { before, after },
  exceptions = EXCEPTIONS,
  onExcepted = () => {},
) {
  const listedOnMain = exceptions.length ? before(THIS_FILE) : '';
  const excepted = new Map(
    exceptions
      .filter((e) => e.reason?.trim() && !listedOnMain.includes(e.path))
      .map((e) => [e.path, e.reason]),
  );
  return changes.flatMap(({ status, path }) => {
    if (excepted.has(path)) {
      onExcepted(`${status} ${path}: ${excepted.get(path)}`);
      return [];
    }
    // Only an ADR's text matters; the other rules go by the path.
    const base = path.startsWith('docs/adr/') ? before(path) : '';
    const now = base && status === 'M' ? after(path) : null;
    const reason = checkKept(path, {
      onMain: true,
      acceptedOnMain: isSettledAdr(base),
      statusLineOnly:
        now !== null && isSettledAdr(now) && withoutStatus(now) === withoutStatus(base),
    });
    return reason ? [`${status} ${path}: ${reason}`] : [];
  });
}

/**
 * The commit to compare the tree with. In CI the checkout is shallow and has no other main: on a
 * pull request HEAD is the merge commit and its first parent is main; on a push to main (one
 * squash commit) the first parent is main before it. Anything else there fails, never passes
 * unchecked. Locally it is the merge base with main, as for `verify fast`.
 * @param {string} root
 * @param {NodeJS.ProcessEnv} env
 * @returns {{ base: string | null, error?: string }}
 */
export function protectedBase(root, env = process.env) {
  if (env.GITHUB_ACTIONS !== 'true') return { base: resolveBase(root, { env }) };
  const commit = (ref) =>
    git(root, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])?.trim() || null;
  const base = commit('HEAD^1');
  if (!base) return { base: null, error: 'HEAD has no parent here; check out with fetch-depth: 2' };
  if (env.GITHUB_EVENT_NAME === 'pull_request') {
    if (!commit('HEAD^2')) {
      return { base: null, error: 'HEAD is not the pull request merge commit' };
    }
    // Pointing the pull request at main later starts no new run, so a green result here would
    // count there without a comparison with main.
    if (env.GITHUB_BASE_REF !== 'main') {
      return { base: null, error: 'a pull request into main only; retarget it, then push' };
    }
  }
  return { base };
}

/** Files of `base` that the tree (commits and uncommitted changes) modifies or deletes. */
export function changedSince(root, base) {
  // --no-renames: a moved file is a deletion of the old path. `a`: every status but added.
  const out = git(root, ['diff', '-z', '--name-status', '--no-renames', '--diff-filter=a', base]);
  if (out === null) return null;
  const tokens = out.split('\0');
  const changes = [];
  for (let i = 0; i + 1 < tokens.length; i += 2) {
    changes.push({ status: tokens[i], path: tokens[i + 1] });
  }
  return changes;
}

/**
 * @param {string} root
 * @param {NodeJS.ProcessEnv} [env]
 * @param {{ path: string, reason: string }[]} [exceptions]
 * @returns {{ problems: string[], checked: number | null, excepted: string[] }} `checked` null:
 *   nothing to compare with
 */
export function checkProtectedFiles(root, env = process.env, exceptions = EXCEPTIONS) {
  const excepted = [];
  const { base, error } = protectedBase(root, env);
  if (error) return { problems: [error], checked: null, excepted };
  if (!base) return { problems: [], checked: null, excepted };
  const changes = changedSince(root, base);
  if (!changes)
    return { problems: [`git could not compare with ${base}`], checked: null, excepted };
  const read = {
    before: (path) => git(root, ['show', `${base}:${path}`]) ?? '',
    after: (path) => readFileSync(join(root, path), 'utf8'),
  };
  const problems = protectedProblems(changes, read, exceptions, (note) => excepted.push(note));
  return { problems, checked: changes.length, excepted };
}
