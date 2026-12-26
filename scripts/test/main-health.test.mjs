// scripts/lib/main-health.mjs (ADR-0068): what is still red on main, the one issue about it, and
// whether the nightly run is needed. GitHub is played by an object that keeps runs and issues.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  issueBody,
  LABEL,
  nightlyNeeded,
  openFailures,
  plain,
  syncIssue as sync,
} from '../lib/main-health.mjs';

const BOT = { login: 'github-actions[bot]' };
/** main's newest commit, an older one, one that is not on main and one without common history. */
const [SHA, OLDER, ELSEWHERE, ORPHAN] = ['a', 'b', 'c', 'd'].map((digit) => digit.repeat(40));
const COMPARED = { [SHA]: 'identical', [OLDER]: 'ahead', [ELSEWHERE]: 'diverged' };
const syncIssue = (api, options) => sync(api, { head: SHA, wait: async () => {}, ...options });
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
  const jobsOf = new Map();
  const listed = (file) =>
    runs[file]
      .map(([conclusion, results, more = {}], i) => {
        const id = (file === 'ci.yml' ? 1000 : 2000) + i + 1;
        jobsOf.set(String(id), jobs(results));
        return {
          id,
          run_number: i + 1,
          html_url: `https://example.invalid/runs/${id}`,
          head_sha: SHA,
          head_branch: 'main',
          event: file === 'ci.yml' ? 'push' : 'schedule',
          run_attempt: 1,
          status: 'completed',
          conclusion,
          ...more,
        };
      })
      .reverse();
  const sent = [];
  const api = {
    async get(path) {
      // As GitHub: the filters first, then the newest of what is left.
      const asked =
        /^\/actions\/workflows\/([\w.]+)\/runs\?branch=main&event=(\w+)&per_page=(\d+)$/.exec(path);
      if (asked) {
        const [, file, event, most] = asked;
        const found = listed(file).filter((run) => run.event === event);
        return { workflow_runs: found.slice(0, Number(most)) };
      }
      const one = /^\/actions\/runs\/(\d+)$/.exec(path);
      if (one) {
        const file = one[1].startsWith('1') ? 'ci.yml' : 'nightly.yml';
        const run = listed(file).find((r) => String(r.id) === one[1]);
        if (run) return { ...run, path: `.github/workflows/${file}` };
        throw Object.assign(new Error('404'), { status: 404 });
      }
      const compared = /^\/compare\/(\w+)\.\.\.(\w+)\?per_page=1&page=2$/.exec(path);
      if (compared) {
        assert.equal(compared[2], SHA);
        if (COMPARED[compared[1]]) return { status: COMPARED[compared[1]] };
        throw Object.assign(new Error('404'), { status: 404 });
      }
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
    const url = 'https://example.invalid/runs/1001';
    const body = issueBody([
      {
        title: 'Pushes to main',
        failures: [{ job: 'verify api (1/5)', run: 1001, url, sha: SHA }],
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
    const flood = Array.from({ length: 60 }, () => ['success', GREEN, { event: 'pull_request' }]);
    const g = github({ pushes: [[...RED, { event: 'pull_request' }]] });
    assert.equal(await syncIssue(g.api), 'main is green');
    // Nor can they push the runs that count off the list, in either workflow.
    const night = ['failure', { 'repeat 1 / verify dart': 'failure' }];
    const f = github({ pushes: [RED, ...flood], nights: [night, ...flood] });
    assert.match(await syncIssue(f.api), /opened #1/);
    assert.match(f.issues[0].body, /verify api \(1\/5\)[^]*verify dart/);
    // By hand and by the clock are two requests, put in one order.
    f.pushes.push(['success', GREEN]);
    f.nights.push([
      'success',
      { 'repeat 1 / verify (full)': 'success' },
      { event: 'workflow_dispatch' },
    ]);
    assert.equal(await syncIssue(f.api), 'closed #1');
  });

  it('counts a run only when its commit is on main: a tag may be called main too', async () => {
    for (const sha of [ELSEWHERE, ORPHAN]) {
      const g = github({
        pushes: [
          ['success', GREEN],
          [...RED, { head_sha: sha }],
        ],
      });
      assert.equal(await syncIssue(g.api), 'main is green', sha);
      const hidden = github({ pushes: [RED, ['success', GREEN, { head_sha: sha }]] });
      assert.match(await syncIssue(hidden.api), /opened #1/, sha);
    }
    const older = github({ pushes: [[...RED, { head_sha: OLDER }]] });
    assert.match(await syncIssue(older.api), /opened #1/);
  });

  it('writes nothing when it cannot tell which commits are on main', async () => {
    const g = github({ pushes: [RED] });
    const get = async (path) => {
      if (path.startsWith('/compare/')) throw Object.assign(new Error('502'), { status: 502 });
      return g.api.get(path);
    };
    await assert.rejects(syncIssue({ ...g.api, get }), /502/);
    await assert.rejects(syncIssue(g.api, { head: undefined }), /newest commit/);
    assert.deepEqual(g.sent, []);
  });

  it('stays open while the red run is being run again, and follows its new result', async () => {
    const again = { status: 'in_progress', run_attempt: 2 };
    for (const kind of ['pushes', 'nights']) {
      const [red, green] =
        kind === 'pushes'
          ? [RED, ['success', GREEN]]
          : [
              ['failure', { 'repeat 1 / verify dart': 'failure' }],
              ['success', { 'repeat 1 / verify (full)': 'success' }],
            ];
      const g = github({ [kind]: [green, red] });
      await syncIssue(g.api);
      const { body } = g.issues[0];
      g[kind][1] = [null, {}, again];
      assert.match(await syncIssue(g.api), /being run again: #1 stays open/);
      assert.deepEqual([open(g).length, g.issues[0].body], [1, body]);
      g[kind][1] = [...green, { run_attempt: 2 }];
      assert.equal(await syncIssue(g.api), 'closed #1');
    }
    // Red elsewhere: the text says that this one is not counted yet.
    const g = github({
      pushes: [
        ['success', GREEN],
        [null, {}, again],
      ],
      nights: [['failure', { a: 'failure' }]],
    });
    await syncIssue(g.api);
    assert.match(g.issues[0].body, /\[run 1002\]\(\S+\) is being run again/);
    // One that is older than a green push, or that runs for the first time, holds nothing.
    for (const pushes of [
      [
        [null, {}, again],
        ['success', GREEN],
      ],
      [
        ['success', GREEN],
        [null, {}, { status: 'queued' }],
      ],
    ]) {
      const issue = { number: 9, state: 'open', user: BOT, labels: [LABEL], body: 'x' };
      assert.equal(await syncIssue(github({ pushes, issues: [issue] }).api), 'closed #9');
    }
  });

  it('waits a little for the run that woke it, and writes nothing from an old list', async () => {
    const late = (appears, result = RED) => {
      const g = github({ pushes: [['success', GREEN]] });
      let waits = 0;
      const wait = async () => {
        waits += 1;
        if (waits === appears) g.pushes[1] = result;
      };
      return { g, wait, waited: () => waits };
    };
    const woken = { id: 1002, attempt: 1 };
    const l = late(2);
    assert.match(await syncIssue(l.g.api, { woken, wait: l.wait }), /opened #1/);
    assert.equal(l.waited(), 2);
    // Asked for by its number GitHub knows it, and it is new: the list is behind.
    const never = late(0);
    const known = { path: '.github/workflows/ci.yml', event: 'push', run_number: 2 };
    const get = async (path) => (path === '/actions/runs/1002' ? known : never.g.api.get(path));
    const api = { ...never.g.api, get };
    await assert.rejects(syncIssue(api, { woken, wait: never.wait }), /1002 is not in/);
    assert.deepEqual([never.waited(), never.g.sent], [3, []]);
    // Listed, but still as it was before the end that woke this.
    for (const stale of [
      [null, {}, { status: 'in_progress' }],
      [...RED, { run_attempt: 1 }],
    ]) {
      const g = github({ pushes: [['success', GREEN], stale] });
      await assert.rejects(
        syncIssue(g.api, { woken: { id: 1002, attempt: 2 } }),
        /not in the list/,
      );
    }
    // Run again since: no need to wait.
    const g = github({
      pushes: [
        ['success', GREEN],
        [null, {}, { status: 'queued', run_attempt: 2 }],
      ],
    });
    assert.equal(await syncIssue(g.api, { woken }), 'main is green');
  });

  it('goes on without the run that woke it when that one is older than a full page', async () => {
    const old = { id: 1002, attempt: 2 };
    const pushes = [RED, [...RED, { run_attempt: 2 }], ...Array(50).fill(['success', GREEN])];
    assert.equal(await syncIssue(github({ pushes }).api, { woken: old }), 'main is green');
    // The same run is not excused by a page with room for it, nor by the page of another workflow.
    const night = { id: 2002, attempt: 2 };
    const nights = [
      ['success', {}],
      ['success', {}],
    ];
    await assert.rejects(syncIssue(github({ pushes, nights }).api, { woken: night }), /not in the/);
    // One that GitHub does not know.
    await assert.rejects(
      syncIssue(github({ pushes }).api, { woken: { id: 1999, attempt: 1 } }),
      /404/,
    );
  });

  it('does not call main green when runs that do not count fill the list', async () => {
    const tag = ['success', GREEN, { head_sha: ELSEWHERE }];
    const issue = () => ({ number: 7, state: 'open', user: BOT, labels: [LABEL], body: 'x' });
    const full = github({ pushes: [RED, ...Array(50).fill(tag)], issues: [issue()] });
    await assert.rejects(syncIssue(full.api), /Pushes to main: too few runs/);
    assert.deepEqual(full.sent, []);
    // Runs by hand of such a tag hide those of the clock that are older than the page.
    const byHand = ['success', {}, { event: 'workflow_dispatch', head_sha: ELSEWHERE }];
    const red = ['failure', { 'repeat 1 / verify dart': 'failure' }];
    const hidden = [...red, { event: 'workflow_dispatch' }];
    const green = ['success', { 'repeat 1 / verify (full)': 'success' }];
    const nights = [green, hidden, ...Array(50).fill(byHand)];
    await assert.rejects(syncIssue(github({ nights }).api), /Nightly: too few runs/);
    // A failure that was found is reported; a settling run or enough finished ones is an answer.
    const found = github({ pushes: [RED], nights });
    assert.match(await syncIssue(found.api), /opened #1/);
    const settledRun = github({ pushes: [RED, ['success', GREEN], ...Array(49).fill(tag)] });
    assert.equal(await syncIssue(settledRun.api), 'main is green');
    const many = github({ pushes: Array(60).fill(['success', DOCS]) });
    assert.equal(await syncIssue(many.api), 'main is green');
  });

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

  it('asks for nights only, whatever else runs on a branch called main', async () => {
    const fork = ['success', {}, { event: 'pull_request' }];
    assert.equal(await needed([['failure', {}], fork]), true);
    assert.equal(await needed([['success', {}], ...Array(60).fill(fork)]), false);
    assert.equal(await needed([['success', {}, { event: 'workflow_dispatch' }]]), false);
    // A green night is no answer when newer ones may be missing from the list.
    const running = [null, {}, { event: 'workflow_dispatch', status: 'in_progress' }];
    assert.equal(await needed([['success', {}], ...Array(50).fill(running)]), true);
    // The newest of both kinds, and only a finished one.
    const byHand = ['failure', {}, { event: 'workflow_dispatch' }];
    assert.equal(await needed([['success', {}], byHand]), true);
    assert.equal(
      await needed([
        ['success', {}],
        [null, {}, { status: 'in_progress' }],
      ]),
      false,
    );
  });

  it('always runs by hand and when GitHub does not answer', async () => {
    assert.equal(await needed([['success', {}]], 'workflow_dispatch'), true);
    const get = async () => {
      throw new Error('503');
    };
    assert.equal(await nightlyNeeded({ api: { get }, event: 'schedule', sha: SHA }), true);
  });
});
