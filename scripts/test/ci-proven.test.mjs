// scripts/lib/ci-proven.mjs (ADR-0068): a push to main is `proven` only when GitHub's record shows
// that the pull request's own full run tested the same tree. One good case, then every way it can be
// wrong, missing, late or forged: each must end in `full`.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { APP_JOB, decideProven, PROOF_JOBS } from '../lib/ci-proven.mjs';
import { githubApi } from '../lib/github-api.mjs';

const sha = (digit) => digit.repeat(40);
const [BEFORE, MERGED, HEAD, TREE] = ['a', 'b', 'c', 'd'].map(sha);
const REPO = { id: 7, default_branch: 'main' };
const BRANCH = 'claude/thread';

/** What GitHub says of a good merge; `change` edits it. */
function world(change = () => {}) {
  const pr = {
    number: 12,
    merged_at: '2026-12-25T12:00:00Z',
    merge_commit_sha: MERGED,
    base: { ref: 'main', repo: { id: 7 } },
    head: { ref: BRANCH, sha: HEAD, repo: { id: 7, owner: { login: 'owner' } } },
  };
  const w = {
    push: {
      ref: 'refs/heads/main',
      before: BEFORE,
      after: MERGED,
      forced: false,
      created: false,
      repository: REPO,
    },
    commit: { sha: MERGED, parents: [BEFORE], tree: TREE, changed: ['apps/api/src/a.ts'] },
    pulls: [pr],
    branchPulls: [pr],
    events: { 12: [{ event: 'auto_squash_enabled' }, { event: 'merged' }] },
    compare: { status: 'ahead', behind_by: 0, merge_base_commit: { sha: BEFORE } },
    headCommit: { sha: HEAD, tree: { sha: TREE } },
    runs: [
      {
        id: 900,
        run_number: 5,
        path: '.github/workflows/ci.yml',
        event: 'pull_request',
        head_sha: HEAD,
        head_branch: BRANCH,
        head_repository: { id: 7 },
        status: 'completed',
        conclusion: 'success',
      },
    ],
    jobs: {
      900: [...PROOF_JOBS, APP_JOB].map((name) => ({
        name,
        head_sha: HEAD,
        status: 'completed',
        conclusion: 'success',
      })),
    },
  };
  change(w);
  return w;
}

const NOT_FOUND = Object.assign(new Error('GitHub API: 404'), { status: 404 });
/** The API over a world; any other path is an error, as it would be at GitHub. */
function apiOf(w) {
  const answer = (path) => {
    if (path === `/commits/${MERGED}/pulls`) return w.pulls;
    if (path === `/pulls?state=all&head=${encodeURIComponent(`owner:${BRANCH}`)}`)
      return w.branchPulls;
    if (path === `/compare/${BEFORE}...${HEAD}`) return w.compare;
    if (path === `/git/commits/${HEAD}`) return w.headCommit;
    if (path === `/actions/workflows/ci.yml/runs?event=pull_request&head_sha=${HEAD}`)
      return w.runs;
    const events = /^\/issues\/(\d+)\/events$/.exec(path);
    if (events) return w.events[events[1]];
    const jobs = /^\/actions\/runs\/(\d+)\/jobs\?filter=latest$/.exec(path);
    if (jobs) return w.jobs[jobs[1]];
    return undefined;
  };
  const get = async (path) => {
    const found = answer(path);
    if (found === undefined) throw NOT_FOUND;
    return structuredClone(found);
  };
  return { get, list: get };
}
const decide = (change, options = {}) => {
  const w = world(change);
  return decideProven({
    api: apiOf(w),
    push: w.push,
    commit: w.commit,
    wait: async () => {},
    ...options,
  });
};
const job = (w, name) => w.jobs[900].find((j) => j.name === name);

/** @param {Record<string, (w: ReturnType<typeof world>) => void>} cases */
async function allFull(cases) {
  for (const [name, change] of Object.entries(cases)) {
    const { mode, app, reason } = await decide(change);
    assert.deepEqual([mode, app], ['full', 'true'], `${name}: ${reason}`);
    assert.ok(reason, name);
  }
}

describe('a push that its pull request already proved', () => {
  it('is proven by the full run on the same tree', async () => {
    const answer = await decide();
    assert.equal(answer.mode, 'proven');
    assert.equal(answer.app, 'proven');
    assert.match(answer.reason, /run 900 of #12/);
  });

  it('still builds the patient app when the pull request left that out', async () => {
    const answer = await decide((w) => {
      job(w, APP_JOB).conclusion = 'skipped';
    });
    assert.deepEqual([answer.mode, answer.app], ['proven', 'true']);
  });

  it('may come from a branch that carried other pull requests into main', async () => {
    const { mode } = await decide((w) => {
      w.branchPulls.push({ ...w.branchPulls[0], number: 9 });
      w.events[9] = [{ event: 'merged' }];
    });
    assert.equal(mode, 'proven');
  });

  it('counts the newest run of the commit, not an older cancelled one', async () => {
    const { mode } = await decide((w) => {
      w.runs.push({ ...w.runs[0], id: 899, run_number: 4, conclusion: 'cancelled' });
    });
    assert.equal(mode, 'proven');
  });
});

describe('a push that runs everything', () => {
  it('is not one squash commit on top of the old main', () =>
    allFull({
      'a merge commit': (w) => w.commit.parents.push(sha('e')),
      'two commits': (w) => (w.commit.parents = [sha('e')]),
      'no parent': (w) => (w.commit.parents = []),
      'a new branch': (w) => (w.push.before = sha('0')),
      'no commit before': (w) => delete w.push.before,
      'another branch': (w) => (w.push.ref = 'refs/heads/other'),
      'main rewritten': (w) => (w.push.forced = true),
      'main made anew': (w) => (w.push.created = true),
      'no word on force': (w) => delete w.push.forced,
      'another commit checked out': (w) => (w.commit.sha = sha('e')),
      'no change': (w) => (w.commit.changed = []),
      'no repository': (w) => delete w.push.repository,
    }));

  it('changes how CI itself decides', () =>
    allFull(
      Object.fromEntries(
        [
          '.github/workflows/ci.yml',
          '.github/workflows/new.yml',
          'scripts/ci.mjs',
          'scripts/lib/ci-proven.mjs',
          'scripts/lib/github-api.mjs',
          'scripts/lib/main-health.mjs',
          'scripts/lib/verify-steps.mjs',
        ].map((file) => [file, (w) => w.commit.changed.push(file)]),
      ),
    ));

  it('has no single merged pull request of this repository behind it', () =>
    allFull({
      none: (w) => (w.pulls = []),
      'an open one': (w) => (w.pulls[0].merged_at = null),
      'one merged as another commit': (w) => (w.pulls[0].merge_commit_sha = sha('e')),
      two: (w) => w.pulls.push({ ...w.pulls[0], number: 13 }),
      'one from a fork': (w) => (w.pulls[0].head.repo.id = 8),
      'one whose repository is gone': (w) => (w.pulls[0].head.repo = null),
    }));

  // The run's record does not name the base it was merged with. A run against another base (say, one
  // with a weaker ci.yml) leaves a green `verify (full)` on the same commit.
  it('may have been tested against another base than main', () =>
    allFull({
      'its base was changed': (w) => w.events[12].push({ event: 'base_ref_changed' }),
      'its base was changed by GitHub': (w) =>
        w.events[12].push({ event: 'automatic_base_change_succeeded' }),
      'a second pull request of the branch has another base': (w) => {
        w.branchPulls.push({
          ...w.branchPulls[0],
          number: 13,
          base: { ref: 'x', repo: { id: 7 } },
        });
        w.events[13] = [];
      },
      'a second one had its base changed': (w) => {
        w.branchPulls.push({ ...w.branchPulls[0], number: 13 });
        w.events[13] = [{ event: 'base_ref_changed' }];
      },
      'the events are unreadable': (w) => delete w.events[12],
      'an event without a name': (w) => w.events[12].push({}),
      'the branch does not list it': (w) => (w.branchPulls = []),
    }));

  it('was behind main, or holds another tree', () =>
    allFull({
      behind: (w) => (w.compare = { ...w.compare, status: 'diverged', behind_by: 1 }),
      'another merge base': (w) => (w.compare.merge_base_commit.sha = sha('e')),
      'no comparison': (w) => delete w.compare,
      'an empty comparison': (w) => (w.compare = {}),
      'another tree': (w) => (w.headCommit.tree.sha = sha('e')),
      'no tree': (w) => delete w.headCommit.tree,
    }));

  it('has no green run of ci.yml for exactly that commit and branch', () =>
    allFull({
      none: (w) => (w.runs = []),
      'another workflow': (w) => (w.runs[0].path = '.github/workflows/evil.yml'),
      'another event': (w) => (w.runs[0].event = 'workflow_dispatch'),
      'another commit': (w) => (w.runs[0].head_sha = sha('e')),
      'another branch on the same commit': (w) => (w.runs[0].head_branch = 'x'),
      'a fork': (w) => (w.runs[0].head_repository.id = 8),
      failed: (w) => (w.runs[0].conclusion = 'failure'),
      cancelled: (w) => (w.runs[0].conclusion = 'cancelled'),
      'no conclusion': (w) => delete w.runs[0].conclusion,
      'still running': (w) => (w.runs[0].status = 'in_progress'),
      'a newer red one': (w) =>
        w.runs.push({ ...w.runs[0], id: 901, run_number: 6, conclusion: 'failure' }),
    }));

  it('was tested by a run that left any part out: a docs-only run proves nothing', async () => {
    await allFull({
      'a docs-only run': (w) => {
        const ran = ['verify scope', 'verify checks', 'verify (full)'];
        for (const j of w.jobs[900]) if (!ran.includes(j.name)) j.conclusion = 'skipped';
      },
      'no jobs': (w) => (w.jobs[900] = []),
      'the app failed': (w) => (job(w, APP_JOB).conclusion = 'failure'),
      'no word on the app': (w) => (w.jobs[900] = w.jobs[900].filter((j) => j.name !== APP_JOB)),
    });
    for (const name of PROOF_JOBS) {
      await allFull({
        [`${name} skipped`]: (w) => (job(w, name).conclusion = 'skipped'),
        [`${name} failed`]: (w) => (job(w, name).conclusion = 'failure'),
        [`${name} unfinished`]: (w) => (job(w, name).status = 'in_progress'),
        [`${name} of another commit`]: (w) => (job(w, name).head_sha = sha('e')),
        [`${name} missing`]: (w) => (w.jobs[900] = w.jobs[900].filter((j) => j.name !== name)),
        [`${name} twice`]: (w) => w.jobs[900].push({ ...job(w, name) }),
      });
    }
  });
});

describe('an answer that is late or an error', () => {
  it('is asked for again, a few times, and then runs everything', async () => {
    let waits = 0;
    const w = world((x) => (x.runs[0].status = 'in_progress'));
    const options = { api: apiOf(w), push: w.push, commit: w.commit };
    const ends = async () => {
      waits += 1;
      if (waits === 2) w.runs[0].status = 'completed';
    };
    assert.equal((await decideProven({ ...options, wait: ends })).mode, 'proven');
    assert.equal(waits, 2);

    waits = 0;
    w.runs[0].status = 'in_progress';
    const never = async () => {
      waits += 1;
    };
    assert.equal((await decideProven({ ...options, wait: never })).mode, 'full');
    assert.equal(waits, 3);
  });

  it('never proves anything: a network failure, a status, an answer of another shape', async () => {
    const w = world();
    const failing = async () => {
      throw new Error('fetch failed');
    };
    for (const api of [
      { get: failing, list: failing },
      { get: async () => ({}), list: async () => [] },
      { get: async () => null, list: async () => [null] },
    ]) {
      const { mode } = await decideProven({
        api,
        push: w.push,
        commit: w.commit,
        wait: async () => {},
      });
      assert.equal(mode, 'full');
    }
  });

  it('a clear no is not asked again', async () => {
    let waits = 0;
    const count = async () => {
      waits += 1;
    };
    const { mode } = await decide((w) => (w.runs[0].conclusion = 'failure'), { wait: count });
    assert.deepEqual([mode, waits], ['full', 0]);
  });
});

describe('the GitHub client', () => {
  const answering = (pages) => {
    const asked = [];
    const fetch = async (url, init) => {
      asked.push([init.method, url]);
      const [status, body] = pages[Math.min(asked.length, pages.length) - 1];
      return { ok: status < 300, status, json: async () => body };
    };
    return { asked, api: githubApi({ token: 't', repo: 'o/r', fetch }) };
  };

  it('reads every page of a list and refuses one that does not end', async () => {
    const full = Array.from({ length: 100 }, (_, i) => i);
    const { api, asked } = answering([
      [200, { jobs: full }],
      [200, { jobs: [100] }],
    ]);
    assert.equal((await api.list('/x?filter=latest', 'jobs')).length, 101);
    assert.deepEqual(asked[1], [
      'GET',
      'https://api.github.com/repos/o/r/x?filter=latest&per_page=100&page=2',
    ]);
    await assert.rejects(answering([[200, full]]).api.list('/x'), /longer than/);
    await assert.rejects(answering([[200, {}]]).api.list('/x'), /not a list/);
  });

  it('throws on any answer but success, with its status', async () => {
    for (const status of [304, 403, 404, 500]) {
      await assert.rejects(answering([[status, []]]).api.get('/x'), { status });
    }
    assert.throws(() => githubApi({ token: '', repo: 'o/r' }), /no token/);
    assert.throws(() => githubApi({ token: 't', repo: undefined }), /no repository/);
  });
});
