// scripts/lib/main-health.mjs (ADR-0068): which jobs of main are still red, from a list of finished
// runs, and how the issue names them. The issue itself: main-health.test.mjs.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { issueBody, openFailures, plain } from '../lib/main-health.mjs';

const SHA = 'a'.repeat(40);
const GREEN = {
  'verify proof': 'success',
  'verify api (1/5)': 'success',
  'verify (full)': 'success',
};
const DOCS = { 'verify proof': 'skipped', 'verify checks': 'success', 'verify (full)': 'success' };

describe('what is still red', () => {
  const run = (conclusion, results, id = 1) => ({
    id,
    url: 'u',
    sha: SHA,
    conclusion,
    jobs: Object.entries(results).map(([name, result]) => ({ name, conclusion: result })),
  });
  const source = { settles: /^verify proof$/ };
  const names = (...runs) => openFailures(runs, source).map((f) => f.job);
  const nights = (...runs) => openFailures(runs, { ...source, whole: true }).map((f) => f.job);
  const RED = {
    ...GREEN,
    'verify api (1/5)': 'failure',
    'verify dart': 'success',
    'verify (full)': 'failure',
  };

  it('is each failed job of the newest run, without the aggregator', () => {
    assert.deepEqual(names(run('failure', RED), run('success', GREEN)), ['verify api (1/5)']);
    assert.deepEqual(names(run('success', GREEN), run('failure', RED)), []);
    assert.deepEqual(names(), []);
  });

  it('stays red through a docs-only push, which ran no code', () => {
    assert.deepEqual(names(run('success', DOCS), run('failure', RED)), ['verify api (1/5)']);
    // What that push did run, it clears.
    const checks = { ...RED, 'verify api (1/5)': 'success', 'verify checks': 'failure' };
    assert.deepEqual(names(run('success', DOCS), run('failure', checks)), []);
  });

  it('ends with a proven push, whose parts were skipped', () => {
    const proven = { ...GREEN, 'verify api (1/5)': 'skipped' };
    assert.deepEqual(names(run('success', proven), run('failure', RED)), []);
  });

  it('keeps an older failure that no later run passed, and names the newest of each', () => {
    const other = { 'verify proof': 'success', 'verify e2e (1/8)': 'failure' };
    const found = openFailures([run('failure', RED, 3), run('failure', { ...RED, ...other }, 2)], {
      settles: /x/,
    });
    assert.deepEqual(
      found.map((f) => [f.job, f.run]),
      [
        ['verify api (1/5)', 3],
        ['verify e2e (1/8)', 2],
      ],
    );
  });

  it('counts a cancelled or timed-out job, a red aggregator alone and a run without jobs', () => {
    assert.deepEqual(names(run('cancelled', { 'verify dart': 'cancelled' })), ['verify dart']);
    assert.deepEqual(names(run('failure', { 'verify dart': 'timed_out' })), ['verify dart']);
    assert.deepEqual(names(run('failure', { 'verify (full)': 'failure' })), ['verify (full)']);
    assert.match(names(run('startup_failure', {}))[0], /the run itself/);
  });

  it('of a night is not cleared by what passed in another red night, only by a green one', () => {
    const other = { 'verify api (1/5)': 'success', 'verify dart': 'failure' };
    const both = ['verify dart', 'verify api (1/5)'];
    assert.deepEqual(nights(run('failure', other), run('failure', RED)), both);
    assert.deepEqual(names(run('failure', other), run('failure', RED)), ['verify dart']);
    assert.deepEqual(nights(run('success', GREEN), run('failure', other)), []);
  });

  it('is not a night that was replaced while it waited, which has no jobs', () => {
    assert.deepEqual(nights(run('cancelled', {}), run('success', GREEN)), []);
    assert.deepEqual(nights(run('cancelled', {}), run('failure', RED)), ['verify api (1/5)']);
    // One that was stopped at work is red, and so is a push that nothing ran for.
    assert.deepEqual(nights(run('cancelled', { a: 'cancelled' })), ['a']);
    assert.match(names(run('cancelled', {}))[0], /the run itself/);
  });
});

describe('the text of the issue', () => {
  it('shows a job’s name as plain text only', () => {
    assert.equal(plain('verify api (1/5)'), 'verify api (1/5)');
    assert.equal(plain('a`b @team <img> [x](http://e) #1\n- c|d'), 'ab team img x(http//e) 1- cd');
    assert.equal(plain('x'.repeat(500)).length, 80);
    assert.equal(plain('`@#`'), 'a job without a plain name');
    const job = 'repeat 1 / `@team` ![](https://example.invalid)\n### x';
    const body = issueBody([{ title: 'T', failures: [{ job, run: 5, url: 'u', sha: SHA }] }]);
    assert.doesNotMatch(body, /@team|!\[|\n### x/);
  });

  it('says in which repeats a job failed', () => {
    const failure = (n, job) => ({ job: `repeat ${n} / ${job}`, run: 5, url: 'u', sha: SHA });
    const body = issueBody([
      { title: 'Nightly', failures: [failure(1, 'a'), failure(3, 'a'), failure(2, 'b')] },
    ]);
    assert.match(body, /- `a`: \[run 5\]\(u\) at a{9}, failed in repeat 1, 3 of 3\n/);
    assert.match(body, /- `b`: .* in repeat 2 of 3\n/);
  });
});
