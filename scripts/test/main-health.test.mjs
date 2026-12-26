// scripts/lib/main-health.mjs (ADR-0068): what is still red on main, the one issue about it, and
// whether the nightly run is needed. GitHub is played by an object that keeps runs and issues.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { issueBody, LABEL, nightlyNeeded, openFailures, syncIssue } from '../lib/main-health.mjs';

const BOT = { login: 'github-actions[bot]' };
const SHA = 'a'.repeat(40);
const jobs = (results) =>
  Object.entries(results).map(([name, conclusion]) => ({ name, conclusion }));
const GREEN = {
  'verify proof': 'success',
  'verify api (1/5)': 'success',
  'verify (full)': 'success',
};
const DOCS = { 'verify proof': 'skipped', 'verify checks': 'success', 'verify (full)': 'success' };

/** Runs of both workflows (newest last, as they happen) and the issues, over the API's paths. */
function github({ pushes = [], nights = [], issues = [], labels = [] } = {}) {
  const runs = { 'ci.yml': pushes, 'nightly.yml': nights };
  let id = 0;
  const jobsOf = new Map();
  const listed = (file) =>
    runs[file]
      .map(([conclusion, results, more = {}], i) => {
        id += 1;
        jobsOf.set(String(id), jobs(results));
        return {
          id,
          run_number: i + 1,
          html_url: `https://example.invalid/runs/${id}`,
          head_sha: SHA,
          head_branch: 'main',
          event: file === 'ci.yml' ? 'push' : 'schedule',
          status: 'completed',
          conclusion,
          ...more,
        };
      })
      .reverse();
  const sent = [];
  const api = {
    async get(path) {
      const file = /^\/actions\/workflows\/([\w.]+)\/runs\?branch=main&status=completed/.exec(path);
      if (file) return { workflow_runs: listed(file[1]) };
      if (path === `/labels/${LABEL}`) {
        if (labels.includes(LABEL)) return { name: LABEL };
        throw Object.assign(new Error('404'), { status: 404 });
      }
      throw new Error(`unexpected ${path}`);
    },
    async list(path) {
      const run = /^\/actions\/runs\/(\d+)\/jobs/.exec(path);
      if (run) return jobsOf.get(run[1]);
      assert.equal(path, `/issues?state=open&labels=${LABEL}`);
      return issues.filter((i) => i.state === 'open' && i.labels.includes(LABEL));
    },
    async send(method, path, body) {
      sent.push(`${method} ${path}`);
      if (path === '/labels') labels.push(body.name);
      else if (path === '/issues') {
        const issue = { number: issues.length + 1, state: 'open', user: BOT, ...body };
        issues.push(issue);
        return issue;
      } else if (method === 'PATCH') {
        Object.assign(issues.find((i) => path === `/issues/${i.number}`) ?? assert.fail(), body);
      }
      return {};
    },
  };
  return { api, issues, labels, sent, pushes, nights };
}
const open = (g) => g.issues.filter((i) => i.state === 'open');

describe('what is still red', () => {
  const run = (conclusion, results, id = 1) => ({
    id,
    url: 'u',
    sha: SHA,
    conclusion,
    jobs: jobs(results),
  });
  const names = (...runs) => openFailures(runs, /^verify proof$/).map((f) => f.job);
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
    const found = openFailures(
      [run('failure', RED, 3), run('failure', { ...RED, ...other }, 2)],
      /x/,
    );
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
});

describe('the issue about main', () => {
  const RED = ['failure', { ...GREEN, 'verify api (1/5)': 'failure', 'verify (full)': 'failure' }];

  it('is not opened while main is green', async () => {
    const g = github({ pushes: [['success', GREEN]] });
    assert.equal(await syncIssue(g.api), 'main is green');
    assert.deepEqual(g.sent, []);
  });

  it('is opened once with its label, rewritten while red, and closed when green', async () => {
    const g = github({ pushes: [['success', GREEN], RED] });
    await syncIssue(g.api);
    assert.equal(open(g).length, 1);
    assert.deepEqual(g.issues[0].labels, [LABEL]);
    assert.match(g.issues[0].body, /`verify api \(1\/5\)`: \[run \d+\]\(https:/);
    assert.match(g.issues[0].body, /docs\/process\/ci\.md/);

    // The same failure in another run: the same issue.
    g.pushes.push(RED);
    await syncIssue(g.api);
    g.nights.push(['failure', { 'repeat 2 / verify web-shell (1/2)': 'failure' }]);
    await syncIssue(g.api);
    assert.equal(g.issues.length, 1);
    assert.match(
      g.issues[0].body,
      /### Nightly\n\n- `verify web-shell \(1\/2\)`.*in repeat 2 of 3/,
    );

    // A green push does not clear the night.
    g.pushes.push(['success', GREEN]);
    await syncIssue(g.api);
    assert.equal(open(g).length, 1);
    assert.doesNotMatch(g.issues[0].body, /Pushes to main/);

    g.nights.push(['success', { 'repeat 2 / verify (full)': 'success' }]);
    assert.match(await syncIssue(g.api), /closed #1/);
    assert.equal(g.issues[0].state, 'closed');

    // A new failure is a new issue, and the label is made only once.
    g.pushes.push(RED);
    await syncIssue(g.api);
    assert.deepEqual([g.issues.length, open(g).length], [2, 1]);
    assert.equal(g.sent.filter((s) => s === 'POST /labels').length, 1);
  });

  it('writes nothing when nothing changed', async () => {
    const g = github({ pushes: [RED] });
    // One listing only, so that the run keeps its number.
    const body = issueBody([
      {
        title: 'Pushes to main',
        failures: [
          { job: 'verify api (1/5)', run: 1, url: 'https://example.invalid/runs/1', sha: SHA },
        ],
      },
      { title: 'Nightly', failures: [] },
    ]);
    g.issues.push({ number: 1, state: 'open', user: BOT, labels: [LABEL], body });
    await syncIssue(g.api);
    assert.deepEqual(g.sent, []);
  });

  it('closes a duplicate and never touches the issue of a person', async () => {
    const mine = (number, user = BOT) => ({
      number,
      state: 'open',
      user,
      labels: [LABEL],
      body: 'x',
    });
    const g = github({ pushes: [RED], issues: [mine(3), mine(1, { login: 'someone' }), mine(2)] });
    await syncIssue(g.api);
    const states = Object.fromEntries(g.issues.map((i) => [i.number, i.state]));
    assert.deepEqual(states, { 1: 'open', 2: 'open', 3: 'closed' });
    assert.equal(g.issues.find((i) => i.number === 1).body, 'x');
  });

  it('ignores the runs of pull requests, whatever their branch is called', async () => {
    const g = github({ pushes: [[...RED, { event: 'pull_request' }]] });
    assert.equal(await syncIssue(g.api), 'main is green');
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

describe('the nightly run', () => {
  const needed = (nights, event = 'schedule', sha = SHA) =>
    nightlyNeeded({ api: github({ nights }).api, event, sha });

  it('is skipped only when the last finished one was green on this commit', async () => {
    assert.equal(await needed([['success', {}]]), false);
    assert.equal(await needed([]), true);
    assert.equal(await needed([['success', {}]], 'schedule', 'b'.repeat(40)), true);
    assert.equal(
      await needed([
        ['success', {}],
        ['failure', {}],
      ]),
      true,
    );
    assert.equal(await needed([['cancelled', {}]]), true);
  });

  it('always runs by hand and when GitHub does not answer', async () => {
    assert.equal(await needed([['success', {}]], 'workflow_dispatch'), true);
    const get = async () => {
      throw new Error('503');
    };
    assert.equal(await nightlyNeeded({ api: { get }, event: 'schedule', sha: SHA }), true);
  });
});
