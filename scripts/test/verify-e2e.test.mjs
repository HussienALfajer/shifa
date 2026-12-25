// Slice A-01-06: the end-to-end journeys run in verify. Full mode always runs them after the
// build; fast mode only when Turborepo's --affected reaches @shifa/e2e (an app, the web shell, the
// API or e2e/ changed), and says so when it skips; CI runs them as shards, the parts e2e-1 … e2e-n.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { e2eAffected, e2eArgs, e2ePlan } from '../lib/e2e.mjs';
import { E2E_SHARDS, PARTS, verifySteps } from '../lib/verify-steps.mjs';

const byName = (steps) => Object.fromEntries(steps.map((s) => [s.name, s]));
const DART = ['shifa_ui'];

describe('verify step e2e', () => {
  it('runs in full mode after the build it requires', () => {
    const steps = verifySteps('full');
    const e2e = byName(steps).e2e;
    assert.ok(e2e, 'full mode has an e2e step');
    assert.equal(e2e.requires, 'build');
    assert.ok(steps.indexOf(e2e) > steps.findIndex((s) => s.name === 'build'));
    assert.deepEqual([e2e.cmd, ...e2e.args], ['node', 'scripts/run-e2e.mjs']);
  });

  // OD-195: the journeys (build, Docker, Chromium, minutes) left the inner loop; fast mode runs
  // them only with `--e2e` (pnpm verify:e2e), and CI's e2e parts always do.
  it('runs in fast mode only when asked, through the affected check', () => {
    assert.equal(byName(verifySteps('fast')).e2e, undefined);
    const e2e = byName(verifySteps('fast', { e2e: true })).e2e;
    assert.ok(e2e, 'fast --e2e has an e2e step');
    assert.deepEqual([e2e.cmd, ...e2e.args], ['node', 'scripts/run-e2e.mjs', '--fast']);
  });

  it('the CLI takes --e2e in fast mode only', () => {
    const cli = join(import.meta.dirname, '..', 'verify.mjs');
    for (const args of [
      ['full', '--e2e'],
      ['docs', '--e2e'],
      ['fast', '--e2e', '--e2e'],
    ]) {
      const r = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
      assert.equal(r.status, 2, args.join(' '));
    }
  });

  it('is not a docs step', () => {
    assert.equal(byName(verifySteps('docs')).e2e, undefined);
  });

  // ADR-0066: CI runs the journeys as shards 1/n … n/n, each after a build of its own.
  it('is the parts e2e-1 to e2e-n: the build, then one shard, every shard once', () => {
    const parts = PARTS.filter((p) => p.startsWith('e2e'));
    const shards = parts.map((part) => {
      const steps = verifySteps('full', { part, dartPackages: DART });
      assert.deepEqual(
        steps.map((s) => s.name),
        ['build', 'e2e'],
      );
      assert.equal(steps[1].requires, 'build');
      return [steps[1].cmd, ...steps[1].args];
    });
    assert.deepEqual(
      shards,
      Array.from({ length: E2E_SHARDS }, (_, i) => [
        'node',
        'scripts/run-e2e.mjs',
        `--shard=${i + 1}/${E2E_SHARDS}`,
      ]),
    );
  });

  // Playwright splits whole files only while fullyParallel is off, and the files of a shard share
  // one backend's platform state (one voice pack, one platform number), so one worker runs them.
  it('Playwright shards whole files and runs them one at a time, with no shard of its own', () => {
    const config = readFileSync(
      join(import.meta.dirname, '..', '..', 'e2e', 'playwright.config.ts'),
      'utf8',
    );
    assert.match(config, /^ {2}fullyParallel: false,$/m);
    assert.match(config, /^ {2}workers: 1,$/m);
    assert.match(config, /^ {2}retries: 0,$/m);
    assert.doesNotMatch(config, /\bshard\b|testIgnore|testMatch|grep/);
    const e2e = join(import.meta.dirname, '..', '..', 'e2e');
    const { scripts } = JSON.parse(readFileSync(join(e2e, 'package.json'), 'utf8'));
    assert.equal(scripts.e2e, 'playwright test');
    for (const file of readdirSync(join(e2e, 'tests'), { recursive: true })) {
      const source = readFileSync(join(e2e, 'tests', String(file)), 'utf8');
      assert.doesNotMatch(source, /mode: 'parallel'|fullyParallel/, String(file));
    }
  });
});

describe('the e2e runner', () => {
  const ls = (...names) =>
    JSON.stringify({ packages: { count: names.length, items: names.map((name) => ({ name })) } });

  it('reads Turborepo’s affected list', () => {
    assert.equal(e2eAffected(ls('@shifa/e2e', '@shifa/api')), true);
    assert.equal(e2eAffected(ls('@shifa/i18n')), false);
    assert.equal(e2eAffected(ls()), false);
    assert.throws(() => e2eAffected('not json'));
  });

  it('full mode runs the journeys on the build verify made, all of them or one shard', () => {
    assert.deepEqual(e2ePlan({ fast: false }), [
      { cmd: 'pnpm', args: ['--fail-if-no-match', '--filter', '@shifa/e2e', 'run', 'e2e'] },
    ]);
    assert.deepEqual(e2ePlan({ fast: false, shard: '--shard=2/8' }), [
      {
        cmd: 'pnpm',
        args: ['--fail-if-no-match', '--filter', '@shifa/e2e', 'run', 'e2e', '--shard=2/8'],
      },
    ]);
  });

  it('takes no argument, --fast or one well-formed shard, and refuses the rest', () => {
    assert.deepEqual(e2eArgs([]), { fast: false });
    assert.deepEqual(e2eArgs(['--fast']), { fast: true });
    assert.deepEqual(e2eArgs(['--shard=8/8']), { fast: false, shard: '--shard=8/8' });
    for (const args of [
      ['--shard=0/8'],
      ['--shard=9/8'],
      ['--shard=1'],
      ['--shard=1/8;x'],
      ['--fast', '--shard=1/8'],
      ['--shard=1/8', '--shard=2/8'],
      ['--grep=x'],
    ]) {
      assert.throws(() => e2eArgs(args), /run-e2e: expected/, args.join(' '));
    }
  });

  it('fast mode asks Turborepo, then builds what e2e needs and runs it', () => {
    const plan = e2ePlan({ fast: true, affected: true });
    assert.deepEqual(plan, [
      {
        cmd: 'pnpm',
        args: [
          'exec',
          'turbo',
          'run',
          'build',
          '--filter=@shifa/e2e...',
          '--output-logs=errors-only',
        ],
      },
      { cmd: 'pnpm', args: ['--fail-if-no-match', '--filter', '@shifa/e2e', 'run', 'e2e'] },
    ]);
  });

  it('fast mode skips with a verify-note when nothing e2e covers changed', () => {
    assert.deepEqual(e2ePlan({ fast: true, affected: false }), [
      { note: 'e2e skipped: nothing it covers changed since main' },
    ]);
  });
});
