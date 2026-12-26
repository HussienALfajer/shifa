// "This exact tree already passed verify": a fingerprint of HEAD, the status and the diff,
// shared by scripts/verify.mjs (writes it after an all-green run) and the Stop hook
// (.claude/hooks/stop-verify.mjs skips a tree that matches it). Without the shared record, a
// green `pnpm verify` was followed by the hook running the same checks on the same tree again.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { resolveBase } from './base-ref.mjs';

/** Where the last green fingerprint lives (git-ignored, one per worktree). */
export function greenFile(root) {
  return join(root, '.claude', 'state', 'last-green-verify');
}

/** @returns {Buffer} raw output (diffs may hold binary data) */
function gitRaw(args, root) {
  return execFileSync('git', args, {
    cwd: root,
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
}

const git = (args, root) => gitRaw(args, root).toString('utf8');

// The slice's bookkeeping, rewritten after the last green run: an edit to it alone never needs
// `verify fast` again (CI's `verify docs` reads it). Other docs can be test inputs (docs/brand/logo,
// specs read by packages/ui tests, the design-system Markdown, CLAUDE.md for the instructions
// step), so they stay in the fingerprint (security review L3).
// A path ending in `/` is a whole folder.
const BOOKKEEPING = [
  'docs/slices/',
  'docs/backlog/',
  'docs/decisions/',
  'docs/roadmap.md',
  'docs/open-decisions.md',
  'docs/release-blockers.md',
];
export const isDocPath = (path) =>
  BOOKKEEPING.some((p) => (p.endsWith('/') ? path.startsWith(p) : path === p));
const DOC_PATHSPEC = BOOKKEEPING.map((p) => `:(exclude)${p}`);

/**
 * sha256 of HEAD, the base fast verify compares against (lib/base-ref.mjs), the code lines of
 * `git status --porcelain --untracked-files=all`, `git diff HEAD` outside the docs (no external
 * diff drivers or textconv, binary changes included) and the name and content of every untracked,
 * not-ignored code file, or null when git cannot answer (not a repository, no commit yet).
 * Ignored files and documentation (isDocPath) are not part of the fingerprint, so updating the
 * slice file after a green run does not send the Stop hook into the same checks again; `status`
 * is still the whole status.
 * @param {string} root
 * @returns {{ fingerprint: string, status: string } | null}
 */
export function treeState(root) {
  try {
    const status = git(['status', '--porcelain', '--untracked-files=all'], root);
    const codeStatus = status
      .split('\n')
      .filter(
        (line) =>
          line &&
          !isDocPath(
            line
              .slice(3)
              .replace(/^.* -> /, '')
              .replace(/^"|"$/g, ''),
          ),
      )
      .join('\n');
    const hash = createHash('sha256')
      .update(git(['rev-parse', 'HEAD'], root))
      // env {}: the record must not depend on which process (verify or the hook) computes it.
      .update(`\0base:${resolveBase(root, { env: {} }) ?? ''}\0`)
      .update(codeStatus)
      .update(
        gitRaw(
          [
            'diff',
            '--no-ext-diff',
            '--no-textconv',
            '--binary',
            'HEAD',
            '--',
            '.',
            ...DOC_PATHSPEC,
          ],
          root,
        ),
      );
    const untracked = git(['ls-files', '--others', '--exclude-standard', '-z'], root)
      .split('\0')
      .filter((name) => name && !isDocPath(name))
      .sort();
    for (const name of untracked) {
      hash.update(`\0untracked:${name}\0`);
      try {
        hash.update(readFileSync(join(root, name)));
      } catch {
        hash.update('\0unreadable\0');
      }
    }
    return { fingerprint: hash.digest('hex'), status };
  } catch {
    return null;
  }
}

/** True when `fingerprint` is the recorded green tree. */
export function isGreen(root, fingerprint) {
  const file = greenFile(root);
  return (
    Boolean(fingerprint) && existsSync(file) && readFileSync(file, 'utf8').trim() === fingerprint
  );
}

export function recordGreen(root, fingerprint) {
  const file = greenFile(root);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, fingerprint);
}
