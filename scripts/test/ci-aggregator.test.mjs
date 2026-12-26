// The script of ci.yml's required check `verify (full)` (OD-34, ADR-0066, ADR-0068), run in bash: it
// passes only when every part passed, or was skipped by a docs-only change or by the proof of a push.
// How the job is wired to those results: ci-verify-jobs.test.mjs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parse } from 'yaml';

const root = join(import.meta.dirname, '..', '..');
const ci = parse(readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8'));
const script = ci.jobs.verify.steps[0].run;
const bash = spawnSync('bash', ['-c', 'exit 0']);
const skip = bash.status === 0 || process.env.CI ? false : 'bash is not available';
const decide = (env) =>
  spawnSync('bash', ['-c', script], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, ...env },
  }).status;

const PARTS = ['NODE', 'API', 'WEB_SHELL', 'BUILD', 'DART', 'UI', 'UI_SHOTS', 'E2E'];
const JOBS = [...PARTS, 'ANDROID'];
const all = (result) => ({
  ...Object.fromEntries(JOBS.map((job) => [job, result])),
  ANDROID_WANTED: 'true',
});
const NO_PROOF = { PROOF: 'skipped', PROVEN: '', PROVEN_ANDROID: '' };
const pr = {
  EVENT: 'pull_request',
  SCOPE: 'success',
  CACHES: 'skipped',
  CHECKS: 'success',
  ...NO_PROOF,
};
const push = { ...pr, EVENT: 'push', CACHES: 'success' };
const nightly = { ...pr, EVENT: 'schedule' };
/** A push whose pull request proved the parts, and the app's build too. */
const proven = { ...push, MODE: 'full', PROOF: 'success', PROVEN: 'proven' };
const provenAll = { ...proven, PROVEN_ANDROID: 'proven' };

describe('verify (full) aggregator script', () => {
  it('reads every part of the workflow', () => {
    const { env } = ci.jobs.verify.steps[0];
    for (const job of JOBS) assert.ok(env[job], job);
    assert.equal(
      ci.jobs.verify.needs.length,
      JOBS.length + ['scope', 'caches', 'proof'].length + 1,
    );
  });

  it('passes when every part passed in full mode, on a pull request, a push and at night', {
    skip,
  }, () => {
    assert.equal(decide({ MODE: 'full', ...pr, ...all('success') }), 0);
    assert.equal(decide({ MODE: 'full', ...nightly, ...all('success') }), 0);
    // The proof found nothing, failed, or was cut off: the parts ran.
    for (const proof of ['success', 'failure', 'cancelled']) {
      for (const mode of ['full', '']) {
        const unproven = { PROOF: proof, PROVEN: mode, PROVEN_ANDROID: mode && 'true' };
        assert.equal(decide({ MODE: 'full', ...push, ...unproven, ...all('success') }), 0);
      }
    }
  });

  it('passes a docs-only pull request or push whose parts were skipped', { skip }, () => {
    assert.equal(decide({ MODE: 'docs', ...pr, ...all('skipped') }), 0);
    assert.equal(decide({ MODE: 'docs', ...push, ...all('skipped') }), 0);
  });

  it('passes a proven push whose parts were skipped, with the app built if the pull request did not', {
    skip,
  }, () => {
    assert.equal(decide({ ...all('skipped'), ...provenAll }), 0);
    const built = { ...all('skipped'), ...proven, PROVEN_ANDROID: 'true' };
    assert.equal(decide({ ...built, ANDROID: 'success' }), 0);
    for (const bad of ['skipped', 'failure', 'cancelled', '']) {
      assert.equal(decide({ ...built, ANDROID: bad }), 1, bad);
    }
    assert.equal(decide({ ...all('skipped'), ...provenAll, ANDROID: 'success' }), 1);
  });

  it('accepts a proof on a full push only, from a job that succeeded', { skip }, () => {
    const wrong = [
      { EVENT: 'pull_request', CACHES: 'skipped' },
      { EVENT: 'schedule', CACHES: 'skipped' },
      { EVENT: 'workflow_dispatch', CACHES: 'skipped' },
      { MODE: 'docs' },
      { MODE: '' },
      { PROOF: 'failure' },
      { PROOF: 'cancelled' },
      { PROOF: 'skipped' },
      { PROOF: '' },
      { PROVEN: 'full' },
      { PROVEN: '' },
      { PROVEN: 'Proven' },
      { CHECKS: 'failure' },
      { SCOPE: 'failure' },
      { CACHES: 'skipped' },
    ];
    for (const change of wrong) {
      const env = { ...all('skipped'), ...provenAll, ...change };
      assert.equal(decide(env), 1, JSON.stringify(change));
    }
    // `scope` itself never says proven.
    assert.equal(decide({ ...all('skipped'), ...push, MODE: 'proven' }), 1);
    // Skipped parts without any proof.
    assert.equal(decide({ ...all('skipped'), ...push, MODE: 'full' }), 1);
  });

  it('fails on any failed, cancelled or wrongly skipped part', { skip }, () => {
    for (const job of JOBS) {
      for (const bad of ['failure', 'cancelled', 'skipped', '']) {
        assert.equal(decide({ MODE: 'full', ...pr, ...all('success'), [job]: bad }), 1);
      }
      for (const bad of ['failure', 'cancelled', 'success']) {
        assert.equal(decide({ MODE: 'docs', ...push, ...all('skipped'), [job]: bad }), 1);
        assert.equal(decide({ ...all('skipped'), ...provenAll, [job]: bad }), 1);
      }
    }
    assert.equal(decide({ MODE: 'docs', ...push, CHECKS: 'failure', ...all('skipped') }), 1);
    assert.equal(decide({ MODE: 'docs', ...push, CACHES: 'skipped', ...all('skipped') }), 1);
    assert.equal(decide({ MODE: 'full', ...pr, CHECKS: 'failure', ...all('success') }), 1);
    assert.equal(decide({ MODE: 'full', ...pr, SCOPE: 'failure', ...all('success') }), 1);
    assert.equal(decide({ MODE: '', ...pr, ...all('skipped') }), 1);
  });

  it("skips the app's build only when the change holds nothing of it", { skip }, () => {
    const with_ = (wanted, result) =>
      decide({
        MODE: 'full',
        ...pr,
        ...all('success'),
        ANDROID_WANTED: wanted,
        ANDROID: result,
      });
    assert.equal(with_('false', 'skipped'), 0);
    assert.equal(with_('false', 'success'), 1);
    assert.equal(with_('true', 'skipped'), 1);
    assert.equal(with_('', 'skipped'), 1);
    assert.equal(with_('proven', 'skipped'), 1);
  });

  it('fails a push whose caches job did not succeed, and a pull request that ran it', {
    skip,
  }, () => {
    for (const bad of ['failure', 'cancelled', 'skipped']) {
      assert.equal(decide({ MODE: 'full', ...push, CACHES: bad, ...all('success') }), 1, bad);
    }
    assert.equal(decide({ MODE: 'full', ...pr, CACHES: 'success', ...all('success') }), 1);
  });
});
