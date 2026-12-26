// scripts/lib/protected-files.mjs: the change against main leaves merged migrations, the research
// archive and accepted ADRs alone, on a branch, on a pull request's shallow checkout and on a push.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { checkProtectedFiles, protectedProblems } from '../lib/protected-files.mjs';

const MIGRATION = 'packages/db/migrations/20261108120000_base/migration.sql';
const SNAPSHOT = 'packages/db/migrations/20261108120000_base/snapshot.json';
const ADR = 'docs/adr/0001-first.md';
const PROPOSED = 'docs/adr/0002-second.md';
const ARCHIVE = 'docs/research/archive/a/note.md';
const adr = (status, body = 'We do this.') => `# ADR-0001: First\n\nStatus: ${status}\n\n${body}\n`;

const temps = [];
after(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});
const temp = () => {
  const dir = mkdtempSync(join(tmpdir(), 'shifa-protected-'));
  temps.push(dir);
  return dir;
};
const git = (root, ...args) => {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};
const put = (root, path, text) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
const commit = (root, message) => {
  git(root, 'add', '--all');
  git(root, 'commit', '--quiet', '-m', message);
};

/** A repository whose main holds one of each protected file, with a branch checked out. */
function repo() {
  const root = temp();
  git(root, 'init', '--quiet', '-b', 'main');
  for (const [key, value] of [
    ['user.name', 'Test'],
    ['user.email', 'test@example.invalid'],
    ['commit.gpgsign', 'false'],
    ['core.autocrlf', 'false'],
  ]) {
    git(root, 'config', key, value);
  }
  put(root, 'src/a.ts', 'a\n');
  commit(root, 'first');
  put(root, MIGRATION, 'create table a ();\n');
  put(root, SNAPSHOT, '{}\n');
  put(root, ADR, adr('Accepted · Date: 2026-11-08'));
  put(root, PROPOSED, adr('Proposed'));
  put(root, ARCHIVE, 'evidence\n');
  commit(root, 'base');
  git(root, 'switch', '--quiet', '-c', 'feat/x');
  return root;
}
const LOCAL = {};
const problems = (root, env = LOCAL) => checkProtectedFiles(root, env).problems;

describe('a branch against main', () => {
  it('passes new files, ordinary changes, a Status line and a proposed ADR', () => {
    const root = repo();
    put(root, 'src/a.ts', 'b\n');
    put(root, 'packages/db/migrations/20261109120000_next/migration.sql', 'select 1;\n');
    put(root, 'docs/adr/0003-third.md', adr('Accepted'));
    put(root, ADR, adr('Superseded by ADR-0003 · Date: 2026-11-08'));
    put(root, PROPOSED, adr('Accepted', 'We do that.'));
    // Generated files are the drift check's.
    put(root, SNAPSHOT, '{ "v": 2 }\n');
    commit(root, 'work');
    const passed = { problems: [], checked: 4, excepted: [] };
    assert.deepEqual(checkProtectedFiles(root, LOCAL), passed);
  });

  it('refuses a changed, a deleted and a moved merged migration', () => {
    for (const change of [
      (root) => put(root, MIGRATION, 'create table b ();\n'),
      (root) => rmSync(join(root, MIGRATION)),
      (root) => git(root, 'mv', MIGRATION, 'packages/db/migrations/moved.sql'),
    ]) {
      const root = repo();
      change(root);
      commit(root, 'work');
      assert.match(problems(root).join('\n'), /merged migration/);
    }
  });

  it('refuses a changed or deleted archive file and an ADR changed beyond its Status line', () => {
    const root = repo();
    put(root, ARCHIVE, 'other\n');
    put(root, ADR, adr('Accepted · Date: 2026-11-08', 'We do something else.'));
    commit(root, 'work');
    assert.equal(problems(root).length, 2);
    rmSync(join(root, ARCHIVE));
    rmSync(join(root, ADR));
    commit(root, 'gone');
    assert.equal(problems(root).length, 2);
  });

  it('sees an uncommitted change', () => {
    const root = repo();
    put(root, MIGRATION, 'drop table a;\n');
    assert.equal(problems(root).length, 1);
  });

  it('ignores what main gained after the branch left it', () => {
    const root = repo();
    put(root, 'src/b.ts', 'b\n');
    commit(root, 'work');
    git(root, 'switch', '--quiet', 'main');
    put(root, ADR, adr('Superseded by ADR-0009'));
    commit(root, 'main moves on');
    git(root, 'switch', '--quiet', 'feat/x');
    assert.deepEqual(problems(root), []);
  });

  it('refuses an ADR that loses its Status line or changes along with it', () => {
    const accepted = adr('Accepted');
    const check = (now) =>
      protectedProblems([{ status: 'M', path: ADR }], { before: () => accepted, after: () => now });
    assert.equal(check(accepted.replace('Status: Accepted\n', '')).length, 1);
    assert.equal(check(adr('Superseded by ADR-0003', 'New text.')).length, 1);
    assert.equal(
      check(accepted.replace('Accepted', 'Superseded').replaceAll('\n', '\r\n')).length,
      0,
    );
    assert.equal(check(adr('Proposed')).length, 1);
  });

  it('refuses to rewrite or delete a superseded ADR, and one that only quotes Proposed', () => {
    for (const before of [
      adr('Superseded by ADR-0003'),
      adr('Accepted', '```\nStatus: Proposed\n```'),
    ]) {
      const read = { before: () => before, after: () => adr('Superseded by ADR-0003', 'New.') };
      assert.equal(protectedProblems([{ status: 'M', path: ADR }], read).length, 1);
      assert.equal(protectedProblems([{ status: 'D', path: ADR }], read).length, 1);
    }
  });

  it('lets a listed exception through, in the change that lists it only', () => {
    const root = repo();
    rmSync(join(root, ARCHIVE));
    put(root, MIGRATION, 'drop table a;\n');
    commit(root, 'work');
    const found = (exceptions) => checkProtectedFiles(root, LOCAL, exceptions).problems.join('\n');
    const listed = [{ path: ARCHIVE, reason: 'a private note' }];
    // The other protected file is still refused.
    assert.match(found(listed), /merged migration/);
    assert.doesNotMatch(found(listed), /read-only/);
    // A used exception is reported.
    assert.deepEqual(checkProtectedFiles(root, LOCAL, listed).excepted, [
      `D ${ARCHIVE}: a private note`,
    ]);
    // Exact paths only, and never without a reason.
    assert.match(found([{ path: 'docs/research/archive/a', reason: 'folder' }]), /read-only/);
    assert.match(found([{ path: ARCHIVE, reason: ' ' }]), /read-only/);
    // Once main has the entry, it opens nothing.
    git(root, 'switch', '--quiet', 'main');
    put(root, 'scripts/lib/protected-files.mjs', `{ path: '${ARCHIVE}', reason: 'x' }\n`);
    commit(root, 'merged');
    git(root, 'switch', '--quiet', '-c', 'feat/later');
    rmSync(join(root, ARCHIVE));
    commit(root, 'later');
    assert.match(found(listed), /read-only/);
  });
});

describe('the CI checkouts', () => {
  const PR = {
    GITHUB_ACTIONS: 'true',
    GITHUB_EVENT_NAME: 'pull_request',
    GITHUB_BASE_REF: 'main',
  };
  const PUSH = { GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'push' };
  /** Like actions/checkout: only `ref` at the given depth, detached, without a main branch. */
  const checkout = (from, ref, depth) => {
    const root = temp();
    git(root, 'init', '--quiet');
    git(
      root,
      'fetch',
      '--quiet',
      '--no-tags',
      `--depth=${depth}`,
      pathToFileURL(from).href,
      `${ref}:refs/remotes/pull/1/merge`,
    );
    git(root, 'checkout', '--quiet', '--detach', 'refs/remotes/pull/1/merge');
    return root;
  };
  /** A branch of two commits (the first one breaks the rule) merged as GitHub's merge ref. */
  const merged = () => {
    const root = repo();
    put(root, MIGRATION, 'drop table a;\n');
    commit(root, 'one');
    put(root, 'src/a.ts', 'c\n');
    commit(root, 'two');
    git(root, 'switch', '--quiet', 'main');
    git(root, 'merge', '--quiet', '--no-ff', '-m', 'merge ref', 'feat/x');
    return root;
  };

  it('a pull request: the whole change, from two commits of history', () => {
    const { problems: found, checked } = checkProtectedFiles(checkout(merged(), 'main', 2), PR);
    assert.equal(checked, 2);
    assert.match(found.join('\n'), /merged migration/);
  });

  it('fails on a pull request into another branch, which could be pointed at main later', () => {
    const env = { ...PR, GITHUB_BASE_REF: 'feat/other' };
    assert.match(problems(checkout(merged(), 'main', 2), env).join(), /into main only/);
  });

  it('a push to main: the squash commit', () => {
    const root = repo();
    put(root, ARCHIVE, 'other\n');
    commit(root, 'squash');
    assert.match(problems(checkout(root, 'feat/x', 2), PUSH).join('\n'), /read-only/);
    git(root, 'commit', '--quiet', '--allow-empty', '-m', 'next');
    assert.deepEqual(problems(checkout(root, 'feat/x', 2), PUSH), []);
  });

  it('fails when the checkout is too shallow or is not the merge commit', () => {
    assert.match(problems(checkout(merged(), 'main', 1), PR).join(), /fetch-depth: 2/);
    assert.match(problems(checkout(merged(), 'feat/x', 2), PR).join(), /merge commit/);
  });

  it('ci.yml checks out two commits in the job that runs it', () => {
    const path = join(import.meta.dirname, '..', '..', '.github', 'workflows', 'ci.yml');
    const { checks } = parse(readFileSync(path, 'utf8')).jobs;
    const step = checks.steps.find((s) => /^actions\/checkout@/.test(s.uses ?? ''));
    assert.equal(step.with['fetch-depth'], 2);
    assert.equal(step.with.ref, undefined);
  });
});
