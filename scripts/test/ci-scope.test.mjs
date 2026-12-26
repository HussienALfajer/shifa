// ci.yml's `scope` job (OD-34, ADR-0066): one script decides, for a pull request and for a push to
// main alike, whether the change is docs-only. Run here in bash on small repositories; a push whose
// range is not plainly one commit on top of the old main runs everything.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { parse } from 'yaml';
import { DOC_INPUTS } from '../lib/doc-inputs.mjs';

const root = join(import.meta.dirname, '..', '..');
const ci = parse(readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8'));
const step = ci.jobs.scope.steps.find((s) => s.id === 'scope');
const bash = spawnSync('bash', ['-c', 'exit 0']);
const skip = bash.status === 0 || process.env.CI ? false : 'bash is not available';
const ZERO = '0'.repeat(40);

const dirs = [];
after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

function repository() {
  const dir = mkdtempSync(join(tmpdir(), 'shifa-scope-'));
  dirs.push(dir);
  const git = (...args) => {
    const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
  };
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'user.name', 'test');
  git('config', 'core.autocrlf', 'false');
  git('config', 'commit.gpgsign', 'false');
  /** Commits `files` and returns the commit. */
  const commit = (...files) => {
    for (const file of files) {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), `${files.join()} ${Math.random()}\n`);
    }
    git('add', '.');
    git('commit', '--quiet', '--allow-empty', '-m', 'x');
    return git('rev-parse', 'HEAD');
  };
  /** What the job answers, as GitHub runs it (`bash -e`). */
  const scope = (env) => {
    const output = join(dir, '.git', 'scope-output');
    writeFileSync(output, '');
    const r = spawnSync('bash', ['-e', '-c', step.run], {
      cwd: dir,
      encoding: 'utf8',
      env: {
        ...process.env,
        BASE_REF: env.EVENT === 'pull_request' ? 'main' : '',
        PUSH_BEFORE: '',
        ...env,
        GITHUB_OUTPUT: output.replaceAll('\\', '/'),
      },
    });
    assert.equal(r.status, 0, r.stderr);
    return Object.fromEntries(
      readFileSync(output, 'utf8')
        .trim()
        .split('\n')
        .map((line) => line.split('=')),
    );
  };
  return { git, commit, scope };
}
const FULL = { mode: 'full', android: 'true' };

describe('ci.yml verify scope', () => {
  it('reads the event only, from two commits', () => {
    assert.deepEqual(step.env, {
      EVENT: '${{ github.event_name }}',
      BASE_REF: '${{ github.base_ref }}',
      PUSH_BEFORE: '${{ github.event.before }}',
    });
    assert.equal(ci.jobs.scope.steps[0].with['fetch-depth'], 2);
  });

  // GitHub keeps one waiting run per group: with one group for main, a docs-only push would
  // cancel the waiting full run of the push before it.
  it('gives each commit on main a concurrency group of its own', () => {
    assert.match(
      ci.concurrency.group,
      /\$\{\{ github\.event\.pull_request\.number \|\| github\.sha \}\}$/,
    );
    assert.equal(
      ci.concurrency['cancel-in-progress'],
      "${{ github.event_name == 'pull_request' }}",
    );
  });

  it('gives the same mode to a change in a pull request and in the push that merges it', {
    skip,
  }, () => {
    for (const [files, mode] of [
      [['docs/a.md'], 'docs'],
      [['docs/a.md', 'docs/دليل/ب.md'], 'docs'],
      [['docs/a.md', 'scripts/a.mjs'], 'full'],
      [['README.md'], 'full'],
      [['apps/docs/a.md'], 'full'],
      [[], 'full'], // an empty commit
      // Documents that code reads, alone or beside others; the names around them are no input.
      ...DOC_INPUTS.map((input) => [[input.endsWith('/') ? `${input}logo/a.svg` : input], 'full']),
      ...DOC_INPUTS.map((input) => [['docs/a.md', input.replace(/\/$/, '/a')], 'full']),
      [['docs/brand.md', 'docs/slices/0.4-05-x.md', 'docs/specs/design-system/x.md'], 'docs'],
    ]) {
      const repo = repository();
      const before = repo.commit('docs/old.md', 'code.ts');
      repo.commit(...files);
      assert.equal(repo.scope({ EVENT: 'pull_request' }).mode, mode, `PR: ${files}`);
      const push = repo.scope({ EVENT: 'push', PUSH_BEFORE: before });
      // The app's build is left out by pull requests only.
      assert.deepEqual(push, { mode, android: 'true' }, `push: ${files}`);
    }
  });

  it('names every document that code reads, and no other', () => {
    const [, inputs] = /grep -qE '\^docs\/\(([^']*)\)'/.exec(step.run) ?? [];
    const pattern = (path) =>
      path.slice('docs/'.length).replaceAll('.', '\\.') + (path.endsWith('/') ? '' : '$');
    assert.equal(inputs, DOC_INPUTS.map(pattern).join('|'));
  });

  // Retargeting starts no run (`edited` is not listed: each title edit would cancel the running
  // checks, and skipped jobs count as passed), so the run before it must not have been narrowed.
  it('runs everything on a pull request into another branch', { skip }, () => {
    assert.ok(!ci.on.pull_request.types.includes('edited'));
    const repo = repository();
    repo.commit('code.ts');
    repo.commit('docs/a.md');
    assert.deepEqual(repo.scope({ EVENT: 'pull_request', BASE_REF: 'feat/x' }), FULL);
    assert.equal(repo.scope({ EVENT: 'pull_request', BASE_REF: 'main' }).mode, 'docs');
  });

  it('counts a move out of docs/ as code', { skip }, () => {
    const repo = repository();
    const before = repo.commit('docs/old.md', 'code.ts');
    repo.git('mv', 'code.ts', 'docs/code.ts');
    repo.commit();
    assert.deepEqual(repo.scope({ EVENT: 'push', PUSH_BEFORE: before }), FULL);
  });

  it('runs everything on a push whose range is in doubt', { skip }, () => {
    const repo = repository();
    const first = repo.commit('code.ts');
    // No parent at all, and no commit named before it.
    assert.deepEqual(repo.scope({ EVENT: 'push', PUSH_BEFORE: '' }), FULL);
    assert.deepEqual(repo.scope({ EVENT: 'push', PUSH_BEFORE: ZERO }), FULL);
    const code = repo.commit('code.ts');
    const docs = repo.commit('docs/a.md');
    assert.equal(repo.scope({ EVENT: 'push', PUSH_BEFORE: code }).mode, 'docs');
    // Two commits in one push (the first holds code), a new branch, a commit that is not here,
    // main rewritten, an absent value.
    for (const before of [first, ZERO, 'f'.repeat(40), docs, '']) {
      assert.deepEqual(repo.scope({ EVENT: 'push', PUSH_BEFORE: before }), FULL, before);
    }
    assert.deepEqual(repo.scope({ EVENT: 'workflow_dispatch', PUSH_BEFORE: code }), FULL);
  });

  it('leaves the Android build out of a pull request that holds nothing of it', { skip }, () => {
    const repo = repository();
    repo.commit('code.ts');
    repo.commit('packages/ui/a.ts');
    assert.deepEqual(repo.scope({ EVENT: 'pull_request' }), { mode: 'full', android: 'false' });
    repo.commit('apps/patient-app/lib/a.dart');
    assert.deepEqual(repo.scope({ EVENT: 'pull_request' }), FULL);
  });
});
