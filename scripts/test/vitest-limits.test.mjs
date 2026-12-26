// Every Vitest project of the apps and packages gives a test and a hook at least the shared limits
// (`tooling/vitest/limits.ts`): Vitest's own 5 s and 10 s failed correct tests on a busy CI runner
// again and again, one package at a time. The configs are loaded as Vitest loads them, so a new
// project, or one whose limits were lowered, fails here. The throwaway spikes are left out: their
// suites run by hand, one at a time (OD-31).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';
import { TEST_LIMITS } from '../../tooling/vitest/limits.ts';

const root = join(import.meta.dirname, '..', '..');
const ls = spawnSync('git', ['ls-files', '-co', '--exclude-standard', 'apps', 'packages', 'e2e'], {
  cwd: root,
  encoding: 'utf8',
});
const files = ls.stdout.split('\n').filter(Boolean);
const configs = files.filter((f) => /(^|\/)vitest(\.[\w-]+)*\.config\.[cm]?[jt]s$/.test(f));

/** The projects of a config with their limits; a config without projects is one itself. */
function projectsOf(config) {
  const own = config.test ?? {};
  return (own.projects ?? [config]).map((project) => ({
    name: project.test?.name ?? 'tests',
    testTimeout: project.test?.testTimeout,
    hookTimeout: project.test?.hookTimeout,
  }));
}

const tooShort = ({ testTimeout = 0, hookTimeout = 0 }) =>
  testTimeout < TEST_LIMITS.testTimeout || hookTimeout < TEST_LIMITS.hookTimeout;

describe('the time limits of Vitest', () => {
  it('are 30 s for a test and 60 s for a hook', () => {
    assert.equal(ls.status, 0, ls.stderr);
    assert.deepEqual(TEST_LIMITS, { testTimeout: 30_000, hookTimeout: 60_000 });
  });

  it('reach every project of every config', async () => {
    assert.ok(configs.length >= 18, `only ${configs.length} configs found`);
    const short = [];
    for (const file of configs) {
      const { default: config } = await import(pathToFileURL(join(root, file)).href);
      for (const project of projectsOf(await config)) {
        if (tooShort(project)) short.push(`${file} (${project.name})`);
      }
    }
    assert.deepEqual(short, [], 'spread TEST_LIMITS (tooling/vitest/limits.ts) into its `test`');
  });

  it('sees a project without them, or with lower ones', () => {
    const at = (test) => projectsOf({ test }).map(tooShort);
    assert.deepEqual(at({ include: [] }), [true]);
    assert.deepEqual(at({ ...TEST_LIMITS }), [false]);
    assert.deepEqual(at({ ...TEST_LIMITS, testTimeout: 5_000 }), [true]);
    // A project does not take the limits of the config around it.
    assert.deepEqual(at({ ...TEST_LIMITS, projects: [{ test: { name: 'unit' } }] }), [true]);
  });

  it('no package runs Vitest without a config', () => {
    const without = files
      .filter((f) => /^(apps|packages)\/[^/]+\/package\.json$/.test(f))
      .map((f) => f.slice(0, -'/package.json'.length))
      .filter((dir) => {
        const { scripts = {} } = JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8'));
        const uses = Object.values(scripts).some((s) => /\bvitest\b/.test(s));
        return uses && !configs.some((config) => config.startsWith(`${dir}/`));
      });
    assert.deepEqual(without, []);
  });
});
