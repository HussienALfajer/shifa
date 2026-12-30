// CI's split of `verify full` into parallel jobs (OD-34, ADR-0066): `verify docs` plus the parts
// run every full step with the same arguments, the Turborepo filters split the packages and the
// shards split the suites without a gap or an overlap. ci.yml itself: ci-verify-jobs.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { e2ePlan } from '../lib/e2e.mjs';
import { API_SHARDS, PARTS, verifySteps, WEB_SHELL_SHARDS } from '../lib/verify-steps.mjs';
import { dartWorkspacePackages } from '../lib/workspace.mjs';

const root = join(import.meta.dirname, '..', '..');
const dart = dartWorkspacePackages(root);
const part = (name) => verifySteps('full', { part: name, dartPackages: dart });
const turboOf = (steps) => steps.find((s) => s.name === 'typecheck+lint+test');
const filters = (step) => step.args.filter((a) => a.startsWith('--filter='));
/** The packages whose Vitest suite is sharded over parts of their own (OD-195, ADR-0066). */
const SPLITS = [
  { name: 'api', pkg: '@shifa/api', dir: 'apps/api', shards: API_SHARDS },
  {
    name: 'web-shell',
    pkg: '@shifa/web-shell',
    dir: 'packages/web-shell',
    shards: WEB_SHELL_SHARDS,
  },
];
const isSplit = (p) => SPLITS.some((s) => p.startsWith(`${s.name}-`));

describe('verify parts', () => {
  it('docs plus the parts run every full step, each exactly where expected', () => {
    const covered = [
      ...verifySteps('docs').map((s) => `docs:${s.name}`),
      ...PARTS.flatMap((p) => part(p).map((s) => `${p}:${s.name}`)),
    ];
    assert.deepEqual(covered.sort(), [
      'api-1:api-test',
      'api-1:api-typecheck+lint',
      'api-2:api-test',
      'api-3:api-test',
      'api-4:api-test',
      'api-5:api-test',
      'build:boot',
      'build:build',
      'build:site-image',
      'dart:drift',
      'dart:pub-get',
      'dart:typecheck+lint+test',
      'docs:file-length',
      'docs:format',
      'docs:instructions',
      'docs:lint-root',
      'docs:protected',
      'docs:scripts-test',
      // The shards themselves (every one once): verify-e2e.test.mjs.
      ...Array.from({ length: 8 }, (_, i) => [`e2e-${i + 1}:build`, `e2e-${i + 1}:e2e`]).flat(),
      'node:booking-web',
      'node:typecheck+lint+test',
      'ui-shots:ui-screenshots',
      'ui-shots:ui-storybook-build',
      'ui:mouth-browser',
      'ui:ui-browser',
      'ui:ui-storybook',
      'web-shell-1:web-shell-test',
      'web-shell-1:web-shell-typecheck+lint',
      'web-shell-2:web-shell-test',
    ]);
    // The split packages' parts carry their share of the Turborepo step under their own names.
    const splitSteps = SPLITS.flatMap((s) => [`${s.name}-test`, `${s.name}-typecheck+lint`]);
    const fullNames = new Set([...verifySteps('full').map((s) => s.name), ...splitSteps]);
    assert.deepEqual(new Set(covered.map((c) => c.split(':')[1])), fullNames);
  });

  // OD-195, ADR-0066: these suites kept `verify node packages` on the critical path.
  it('the split parts run every shard of their package once, and its typecheck and lint once', () => {
    for (const { name, pkg, dir, shards } of SPLITS) {
      const parts = Array.from({ length: shards }, (_, i) => `${name}-${i + 1}`);
      assert.deepEqual(
        PARTS.filter((p) => p.startsWith(`${name}-`)),
        parts,
      );
      const tests = parts.map((p) => part(p).find((s) => s.name === `${name}-test`));
      assert.deepEqual(
        tests.map((s) => [s?.cmd, ...(s?.args ?? [])]),
        parts.map((_, i) =>
          ['pnpm', '--filter', pkg, 'exec', 'vitest', 'run'].concat(`--shard=${i + 1}/${shards}`),
        ),
      );
      const rest = parts.flatMap((p) => part(p).filter((s) => s.name !== `${name}-test`));
      assert.equal(rest.length, 1);
      assert.deepEqual(
        [rest[0].cmd, ...rest[0].args],
        ['pnpm', 'exec', 'turbo', 'run', 'typecheck', 'lint']
          .concat('--output-logs=errors-only', '--force')
          .concat(`--filter=${pkg}`),
      );
      // The shards stand in for the package's own `test` script, so it must stay a plain run.
      const manifest = JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8'));
      assert.equal(manifest.name, pkg);
      assert.equal(manifest.scripts.test, 'vitest run', `${pkg}: its shards run "vitest run"`);
    }
  });

  it('a part keeps the full arguments of each step it runs', () => {
    const full = Object.fromEntries(verifySteps('full').map((s) => [s.name, s]));
    for (const p of PARTS.filter((name) => !isSplit(name))) {
      for (const step of part(p)) {
        const base = full[step.name].args;
        const shard = step.name === 'e2e' ? [`--shard=${p.slice('e2e-'.length)}/8`] : [];
        assert.deepEqual(step.args.slice(0, base.length), base, `${p}:${step.name}`);
        assert.deepEqual(
          step.args.slice(base.length),
          [...filters(step).slice(filters(full[step.name]).length), ...shard],
          `${p}:${step.name}`,
        );
      }
    }
    // CI's `checks` job runs `verify docs` in place of these full steps: same command, same args.
    for (const step of verifySteps('docs')) {
      assert.deepEqual([step.cmd, step.args], [full[step.name].cmd, full[step.name].args]);
    }
    assert.ok(turboOf(part('node')).args.includes('--force'));
    assert.ok(turboOf(part('dart')).args.includes('--force'));
    assert.ok(part('build')[0].args.includes('--force'));
  });

  it('splits Turborepo packages into the pub workspace and everything else', () => {
    assert.deepEqual(dart.sort(), [
      '@shifa/api-client-dart',
      '@shifa/dart-name-key',
      '@shifa/dart-testing',
      '@shifa/dart-ui',
      '@shifa/patient-app',
    ]);
    assert.deepEqual(filters(turboOf(part('dart'))), [
      '--filter=!@shifa/booking-web',
      ...dart.map((p) => `--filter=${p}`),
    ]);
    assert.deepEqual(filters(turboOf(part('node'))), [
      '--filter=!@shifa/booking-web',
      ...dart.map((p) => `--filter=!${p}`),
      '--filter=!@shifa/api',
      '--filter=!@shifa/web-shell',
    ]);
  });

  // Chromium drops requests when a container starts beside it (net::ERR_NETWORK_CHANGED).
  it('runs the public site’s browser tests once, after the packages that start containers', () => {
    for (const steps of [part('node'), verifySteps('full')]) {
      const site = steps.find((s) => s.name === 'booking-web');
      assert.deepEqual(filters(site), ['--filter=@shifa/booking-web']);
      assert.deepEqual(site.args.slice(2, 6), ['run', 'typecheck', 'lint', 'test']);
      assert.deepEqual(site.after, ['typecheck+lint+test']);
      assert.ok(filters(turboOf(steps)).includes('--filter=!@shifa/booking-web'));
    }
    // Fast mode has no such step: its Turborepo run takes the package with the others.
    assert.deepEqual(filters(turboOf(verifySteps('fast'))), []);
  });

  it('dart keeps pub-get before drift and Turborepo; node needs no pub-get', () => {
    const steps = part('dart');
    assert.deepEqual(steps.find((s) => s.name === 'drift')?.after, ['pub-get']);
    assert.equal(turboOf(steps).requires, 'pub-get');
    assert.equal(turboOf(part('node')).requires, undefined);
    assert.equal(part('build').find((s) => s.name === 'boot')?.requires, 'build');
  });

  // Slice 0.4-03: the browser checks of packages/ui (component tests, Storybook test run with axe,
  // Storybook build, screenshots in Docker) are two parts (ADR-0068); fast mode has no browser.
  it('the ui parts run the five UI steps, in full mode only, screenshots after their build', () => {
    const ui = [...part('ui'), ...part('ui-shots')];
    assert.deepEqual(
      ui.map((s) => [s.name, s.cmd, ...s.args]),
      [
        ['ui-browser', 'pnpm', '--filter', '@shifa/ui', 'test:browser'],
        ['mouth-browser', 'pnpm', '--filter', '@shifa/mouth', 'test:browser'],
        ['ui-storybook', 'pnpm', '--filter', '@shifa/ui', 'test:storybook'],
        ['ui-storybook-build', 'pnpm', '--filter', '@shifa/ui', 'storybook:build'],
        ['ui-screenshots', 'pnpm', '--filter', '@shifa/ui', 'screenshots'],
      ],
    );
    assert.equal(ui.find((s) => s.name === 'ui-screenshots')?.requires, 'ui-storybook-build');
    const fullNames = verifySteps('full').map((s) => s.name);
    for (const s of ui) assert.ok(fullNames.includes(s.name), `full without a part runs ${s.name}`);
    const fastNames = verifySteps('fast').map((s) => s.name);
    assert.deepEqual(
      fastNames.filter((n) => n.startsWith('ui-')),
      [],
    );
    assert.deepEqual(
      verifySteps('docs').filter((s) => s.name.startsWith('ui-')),
      [],
    );
  });

  // `pnpm --filter <name>` with no such package exits 0 and runs nothing: a renamed package would
  // pass every step below without a test.
  it('filters by names that packages of the workspace have', () => {
    const list = spawnSync('git', ['ls-files', '-z', 'package.json', '*/package.json'], {
      cwd: root,
      encoding: 'utf8',
    });
    const names = new Set(
      list.stdout
        .split('\0')
        .filter(Boolean)
        .map((file) => JSON.parse(readFileSync(join(root, file), 'utf8')).name),
    );
    const filtered = [...verifySteps('full'), ...PARTS.flatMap(part), ...e2ePlan({ fast: false })]
      .flatMap(({ args }) =>
        args.map((a, i) => (args[i - 1] === '--filter' ? a : /^--filter=!?(.+)$/.exec(a)?.[1])),
      )
      .filter((name) => name !== undefined);
    for (const name of ['@shifa/api', '@shifa/e2e', '@shifa/ui', '@shifa/web-shell']) {
      assert.ok(filtered.includes(name), name);
    }
    for (const name of filtered) assert.ok(names.has(name), `no package is named ${name}`);
  });

  it('refuses a part outside full mode, an unknown part or no Dart packages', () => {
    assert.throws(() => verifySteps('fast', { part: 'node', dartPackages: dart }), /full mode/);
    assert.throws(() => verifySteps('full', { part: 'docs', dartPackages: dart }), /unknown part/);
    assert.throws(() => verifySteps('full', { part: 'node', dartPackages: [] }), /no pub/);
  });

  it('the CLI refuses a malformed part before running anything', () => {
    const cli = join(root, 'scripts', 'verify.mjs');
    for (const args of [
      ['full', '--part'],
      ['fast', '--part', 'node'],
      ['full', '--part', 'x'],
      ['full', '--part', 'e2e'],
      ['full', '--part', 'e2e-9'],
      ['full', '--part', 'web-shell-3'],
    ]) {
      const r = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
      assert.equal(r.status, 2, args.join(' '));
      assert.match(r.stderr, /expected "full --part/);
    }
  });
});
