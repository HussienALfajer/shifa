// What runs on main only (ADR-0068): ci.yml's `proof` job, nightly.yml and main-health.yml. Who may
// ask GitHub for what, and that neither a pull request nor a failed answer can skip a check.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { describe, it } from 'node:test';
import { parse } from 'yaml';
import { APP_JOB, DECIDERS, PROOF_JOBS } from '../lib/ci-proven.mjs';
import { SOURCES } from '../lib/main-health.mjs';

const root = join(import.meta.dirname, '..', '..');
const dir = join(root, '.github', 'workflows');
const load = (file) => parse(readFileSync(join(dir, file), 'utf8'));
const ci = load('ci.yml');
const nightly = load('nightly.yml');
const health = load('main-health.yml');
const commands = (job) => job.steps.map((s) => s.run).filter(Boolean);
/** The names GitHub gives a job of ci.yml: one per shard for a matrix. */
const namesOf = (id) => {
  const { name, strategy } = ci.jobs[id];
  const shards = strategy?.matrix.shard ?? [''];
  return shards.map((n) => name.replace('${{ matrix.shard }}', n));
};

describe('ci.yml proof', () => {
  const { proof } = ci.jobs;

  it('runs on a full push only, after the caches, with read access to three things', () => {
    assert.equal(proof.if, "github.event_name == 'push' && needs.scope.outputs.mode == 'full'");
    assert.deepEqual(proof.needs, ['scope', 'caches']);
    assert.deepEqual(proof.permissions, {
      contents: 'read',
      actions: 'read',
      'pull-requests': 'read',
    });
    // No other job of the workflow may read more than the repository.
    for (const [id, job] of Object.entries(ci.jobs)) {
      if (id === 'proof') continue;
      const expected = id === 'verify' ? {} : { contents: 'read' };
      assert.deepEqual(job.permissions, expected, id);
    }
    assert.deepEqual(ci.permissions, {});
  });

  it('asks the script, from the pushed commit and its parent, without installing anything', () => {
    assert.deepEqual(commands(proof), ['node scripts/ci.mjs proven']);
    assert.deepEqual(proof.steps[0].with, { 'fetch-depth': 2, 'persist-credentials': false });
    const step = proof.steps.at(-1);
    assert.deepEqual(step.env, { GITHUB_TOKEN: '${{ github.token }}' });
    assert.deepEqual(proof.outputs, {
      mode: '${{ steps.proof.outputs.mode }}',
      android: '${{ steps.proof.outputs.android }}',
    });
    assert.equal(proof['continue-on-error'], undefined);
  });

  it('demands every job that the required check reads, by the name GitHub gives it', () => {
    const read = ci.jobs.verify.needs.filter((id) => !['caches', 'proof', 'android'].includes(id));
    assert.deepEqual([...PROOF_JOBS].sort(), [...read, 'verify'].flatMap(namesOf).sort());
    assert.deepEqual(namesOf('android'), [APP_JOB]);
  });

  it('leaves the secret scan, the audit and the workflow lint on every push', () => {
    const { audit, secrets, workflows } = ci.jobs;
    assert.deepEqual([audit.if, workflows.if], [undefined, undefined]);
    assert.equal(secrets.if, "github.event_name == 'pull_request' || github.event_name == 'push'");
    for (const job of [audit, secrets, workflows]) assert.equal(job.needs, undefined);
  });
});

describe('nightly.yml', () => {
  it('runs each night and by hand only, one at a time', () => {
    assert.deepEqual(Object.keys(nightly.on).sort(), ['schedule', 'workflow_dispatch']);
    assert.equal(nightly.on.schedule.length, 1);
    assert.deepEqual(nightly.concurrency, { group: 'nightly', 'cancel-in-progress': false });
    assert.deepEqual(nightly.permissions, {});
    assert.deepEqual(Object.keys(nightly.jobs), ['needed', 'repeat']);
  });

  it('runs all of ci.yml three times, one after another, unless clearly not needed', () => {
    const { repeat, needed } = nightly.jobs;
    assert.equal(repeat.uses, './.github/workflows/ci.yml');
    assert.deepEqual(repeat.strategy, {
      'fail-fast': false,
      'max-parallel': 1,
      matrix: { repeat: [1, 2, 3] },
    });
    assert.deepEqual(repeat.with, { repeat: '${{ matrix.repeat }}' });
    assert.equal(repeat.if, "${{ !cancelled() && needs.needed.outputs.run != 'false' }}");
    assert.equal(repeat.secrets, undefined);
    // A called job may ask for no more than its caller has: the most ci.yml asks for, and no write.
    assert.deepEqual(repeat.permissions, ci.jobs.proof.permissions);
    assert.deepEqual(needed.permissions, { contents: 'read', actions: 'read' });
    assert.deepEqual(commands(needed), ['node scripts/ci.mjs nightly']);
    assert.deepEqual(Object.keys(ci.on.workflow_call.inputs), ['repeat']);
    // The repeats are one run, where a second artifact of the same name fails its job.
    const uploads = Object.values(ci.jobs)
      .flatMap((job) => job.steps ?? [])
      .filter((s) => /^actions\/upload-artifact@/.test(s.uses ?? ''));
    assert.ok(uploads.length >= 3);
    const suffix = "${{ inputs.repeat && format('-{0}', inputs.repeat) || '' }}";
    for (const s of uploads) assert.ok(s.with.name.endsWith(suffix), s.name);
  });

  it('gives the jobs the names that main-health reads', () => {
    const [push, night] = SOURCES;
    assert.match(ci.jobs.proof.name, push.settles);
    const name = nightly.jobs.repeat.name.replace('${{ matrix.repeat }}', '3');
    assert.match(`${name} / ${ci.jobs.verify.name}`, night.settles);
    assert.deepEqual(health.on.workflow_run.workflows, [ci.name, nightly.name]);
  });
});

describe('main-health.yml', () => {
  const { issue } = health.jobs;

  it('wakes on finished runs of main, one at a time', () => {
    assert.deepEqual(Object.keys(health.on), ['workflow_run']);
    assert.deepEqual(health.on.workflow_run.types, ['completed']);
    assert.deepEqual(health.on.workflow_run.branches, ['main']);
    // Only the events that the script reads. Any other may not replace a waiting run that counts,
    // so it has a group of its own.
    const events = SOURCES.flatMap((source) => source.events);
    const counts = `contains(fromJSON('${JSON.stringify(events)}'), github.event.workflow_run.event)`;
    assert.equal(issue.if, counts);
    assert.deepEqual(health.concurrency, {
      group: `main-health\${{ !${counts} && format('-{0}', github.run_id) || '' }}`,
      'cancel-in-progress': false,
    });
  });

  it('writes issues, and runs main’s own script on nothing from the run that woke it', () => {
    assert.deepEqual(health.permissions, {});
    assert.deepEqual(issue.permissions, { contents: 'read', actions: 'read', issues: 'write' });
    assert.deepEqual(Object.keys(health.jobs), ['issue']);
    assert.deepEqual(commands(issue), ['node scripts/ci.mjs main-issue']);
    assert.deepEqual(issue.steps[0].with, {
      ref: '${{ github.event.repository.default_branch }}',
      'persist-credentials': false,
    });
    assert.deepEqual(issue.steps.at(-1).env, { GITHUB_TOKEN: '${{ github.token }}' });
    for (const step of issue.steps) assert.doesNotMatch(step.uses ?? '', /artifact|cache/);
  });

  it('is the only workflow whose token can write', () => {
    for (const file of readdirSync(dir).filter((f) => /\.ya?ml$/.test(f))) {
      const { permissions, jobs } = load(file);
      const all = [permissions, ...Object.values(jobs).map((job) => job.permissions)];
      const writes = all.flatMap((p) => Object.entries(p ?? {})).filter(([, v]) => v === 'write');
      assert.deepEqual(writes, file === 'main-health.yml' ? [['issues', 'write']] : [], file);
    }
  });
});

describe('scripts/ci.mjs', () => {
  const run = (args, env = {}) =>
    spawnSync(process.execPath, [join(root, 'scripts', 'ci.mjs'), ...args], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, ...env },
    });

  it('refuses anything but its three commands', () => {
    for (const args of [[], ['x'], ['proven', 'x'], ['toString']]) {
      assert.equal(run(args).status, 2, args.join(' '));
    }
  });

  it('decides `proven` with code whose change always runs everything', () => {
    /** What a module loads at its start, and what that loads. */
    const loads = (file, found = new Set()) => {
      if (found.has(file)) return found;
      found.add(file);
      const text = readFileSync(join(root, file), 'utf8');
      for (const [, from] of text.matchAll(/^(?:import|export)\b[^;]*?from '(\.[^']+)';/gm)) {
        loads(posix.join(posix.dirname(file), from), found);
      }
      return found;
    };
    const loaded = [...loads('scripts/ci.mjs')];
    assert.ok(loaded.includes('scripts/lib/ci-proven.mjs'), 'the walk finds imports');
    for (const file of loaded) assert.match(file, DECIDERS);
    // The issue's code is loaded by its own commands only, and is one of them all the same.
    assert.ok(!loaded.includes('scripts/lib/main-health.mjs'));
    assert.match('scripts/lib/main-health.mjs', DECIDERS);
  });

  it('prints no answer when it cannot ask, so the workflows run everything', () => {
    for (const command of ['proven', 'nightly', 'main-issue']) {
      const r = run([command]);
      assert.equal(r.status, 1, command);
      assert.equal(r.stdout, '', command);
    }
  });
});
