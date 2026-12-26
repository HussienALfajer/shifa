// Did a pull request's own CI run already test exactly the tree that a push put on main (ADR-0068)?
// If so the push need not run the same parts again (`mode=proven`). Used by the `proof` job of
// ci.yml through scripts/ci.mjs. Every doubt, missing field or API error ends in `full`.
//
// The argument, for a push of commit M on top of B, merged from the pull request with head H:
//   1. M has one parent, B, and B is where main was: one squash merge.
//   2. H contains B (compare), and M's tree equals H's tree.
//   3. A `pull_request` run checks out the merge of H and the tip of its base branch at that moment.
//      That base was main (checked for every pull request that ever used this head branch: no other
//      base, never changed), and main only moves forward, so the tip was B or an ancestor of B, which
//      H contains. Merging H with something it contains gives H's tree. So the run tested M's tree.
//   4. Every job that full mode runs succeeded in that run. A docs-only run skipped them and so
//      proves nothing.
// Nothing is assumed about B: the tests ran on the whole tree of M, whatever was red before it.
//
// It reads GitHub's own record (commits, pull requests, runs and jobs), never a file, an artifact, a
// status or a check that a pull request could write. The record is worth what the run behind it was:
// a pull request can save caches that its own later runs restore, so no job of a pull request
// restores one (ci-verify-jobs.test.mjs), and what a run tested is its tree and nothing left over.
// A pull request can still weaken a test or ci.yml itself; the push would run that same weakened
// file, so this adds no way around review. A change to the workflows or to this decision is never
// proven all the same: its push-only parts have not run yet.
import { API_SHARDS, E2E_SHARDS, WEB_SHELL_SHARDS } from './verify-steps.mjs';

const WORKFLOW = '.github/workflows/ci.yml';
const SHA = /^[0-9a-f]{40}$/;
const ZERO = /^0+$/;
/** Files whose change always runs everything on main: the workflows and all that scripts/ci.mjs loads. */
export const DECIDERS =
  /^(\.github\/|scripts\/ci\.mjs$|scripts\/lib\/(ci-proven|github-api|main-health|verify-steps)\.mjs$)/;

/** @param {string} name @param {number} shards */
const sharded = (name, shards) =>
  Array.from({ length: shards }, (_, i) => `verify ${name} (${i + 1}/${shards})`);

/** The jobs a full run must have passed, by name (compared with ci.yml by ci-verify-jobs.test.mjs). */
export const PROOF_JOBS = Object.freeze([
  'verify scope',
  'verify checks',
  'verify node packages',
  ...sharded('api', API_SHARDS),
  ...sharded('web-shell', WEB_SHELL_SHARDS),
  'verify build and boot',
  'verify ui',
  'verify ui-shots',
  'verify dart',
  ...sharded('e2e', E2E_SHARDS),
  'verify (full)',
]);

/** A pull request may leave this one out; the push then runs it, as it always did. */
export const APP_JOB = 'patient app (Android)';

/** Why nothing is proven. `retry`: GitHub may only be late, so asking again can help. */
export class Doubt extends Error {
  /** @param {string} reason @param {{ retry?: boolean }} [options] */
  constructor(reason, { retry = false } = {}) {
    super(reason);
    this.retry = retry;
  }
}

/** @param {unknown} condition @param {string} reason @param {{ retry?: boolean }} [options] */
function must(condition, reason, options) {
  if (!condition) throw new Doubt(reason, options);
}

/**
 * @param {{
 *   api: import('./github-api.mjs').GithubApi,
 *   push: any,
 *   commit: { sha: string, parents: string[], tree: string, changed: string[] },
 *   jobs?: readonly string[],
 * }} input `push`: the event's payload; `commit`: the checked-out commit, as git reads it
 * @returns {Promise<{ pr: number, run: number, app: 'proven' | 'true' }>} throws when unproven
 */
export async function proofOf({ api, push, commit, jobs = PROOF_JOBS }) {
  const before = push?.before;
  const main = push?.repository?.default_branch;
  const repository = push?.repository?.id;
  must(main && repository, 'the event names no repository');
  must(push.ref === `refs/heads/${main}`, 'not a push to the default branch');
  must(push.forced === false && push.created === false, 'main was created or rewritten');
  must(SHA.test(before ?? '') && !ZERO.test(before), 'no commit named before the push');
  must(SHA.test(commit.sha) && push.after === commit.sha, 'another commit is checked out');
  must(
    commit.parents.length === 1 && commit.parents[0] === before,
    'not one squash commit on top of the old main',
  );
  must(SHA.test(commit.tree), 'the tree of the commit is unknown');
  must(commit.changed.length > 0, 'the push changes nothing');
  const decider = commit.changed.find((file) => DECIDERS.test(file));
  must(!decider, `${JSON.stringify(decider)} changes how CI decides`);

  const merged = (await api.list(`/commits/${commit.sha}/pulls`)).filter(
    (pr) => pr.merged_at && pr.merge_commit_sha === commit.sha,
  );
  must(merged.length > 0, 'no merged pull request for the commit', { retry: true });
  must(merged.length === 1, 'more than one pull request for the commit');
  const [pr] = merged;
  const head = pr.head?.sha;
  const branch = pr.head?.ref;
  must(
    Number.isInteger(pr.number) && SHA.test(head ?? '') && branch,
    'the pull request is unclear',
  );
  must(pr.head.repo?.id === repository, 'the pull request came from another repository');
  await onlyEverIntoMain({ api, pr, main, repository });

  const range = await api.get(`/compare/${before}...${head}`);
  must(
    range.status === 'ahead' && range.behind_by === 0 && range.merge_base_commit?.sha === before,
    'the pull request was behind main',
  );
  const tested = await api.get(`/git/commits/${head}`);
  must(
    tested.sha === head && tested.tree?.sha === commit.tree,
    'the pull request holds another tree',
  );

  const { run, app } = await fullRun({ api, head, branch, repository, jobs });
  return { pr: pr.number, run, app };
}

/**
 * A run names its head commit and branch but not its base. So every pull request that ever used this
 * branch must have had main as its base from start to end.
 * @param {{ api: import('./github-api.mjs').GithubApi, pr: any, main: string, repository: number }} input
 */
async function onlyEverIntoMain({ api, pr, main, repository }) {
  const owner = pr.head.repo.owner?.login;
  must(owner, 'the pull request is unclear');
  const all = await api.list(
    `/pulls?state=all&head=${encodeURIComponent(`${owner}:${pr.head.ref}`)}`,
  );
  must(
    all.some((other) => other.number === pr.number),
    'the pull request is missing from its branch',
    { retry: true },
  );
  for (const other of all) {
    must(
      other.base?.ref === main && other.base.repo?.id === repository,
      `#${other.number} of the same branch has another base`,
    );
    const events = await api.list(`/issues/${other.number}/events`);
    must(
      events.every((e) => typeof e.event === 'string' && !e.event.includes('base')),
      `the base of #${other.number} was changed`,
    );
  }
}

/**
 * The newest run of ci.yml for the head commit, if it passed in full mode.
 * @param {{ api: import('./github-api.mjs').GithubApi, head: string, branch: string,
 *   repository: number, jobs: readonly string[] }} input
 * @returns {Promise<{ run: number, app: 'proven' | 'true' }>}
 */
async function fullRun({ api, head, branch, repository, jobs }) {
  const runs = (
    await api.list(
      `/actions/workflows/ci.yml/runs?event=pull_request&head_sha=${head}`,
      'workflow_runs',
    )
  ).filter(
    (r) =>
      r.path === WORKFLOW &&
      r.event === 'pull_request' &&
      r.head_sha === head &&
      r.head_branch === branch &&
      r.head_repository?.id === repository,
  );
  must(runs.length > 0, 'the pull request has no CI run', { retry: true });
  const run = runs.reduce((a, b) => (b.run_number > a.run_number ? b : a));
  must(run.status === 'completed', 'the CI run of the pull request has not ended', { retry: true });
  must(run.conclusion === 'success', `the CI run of the pull request ended ${run.conclusion}`);

  const ran = await api.list(`/actions/runs/${run.id}/jobs?filter=latest`, 'jobs');
  const results = (name) => ran.filter((job) => job.name === name);
  for (const name of jobs) {
    const [job, ...more] = results(name);
    must(job && more.length === 0, `the CI run has not one job "${name}"`);
    must(
      job.status === 'completed' && job.conclusion === 'success' && job.head_sha === head,
      `"${name}" ended ${job.conclusion}: not a full run`,
    );
  }
  const [app, ...more] = results(APP_JOB);
  must(app && more.length === 0, `the CI run has not one job "${APP_JOB}"`);
  must(['success', 'skipped'].includes(app.conclusion), `"${APP_JOB}" ended ${app.conclusion}`);
  return { run: run.id, app: app.conclusion === 'success' ? 'proven' : 'true' };
}

/**
 * The decision for a push: `proven`, or `full` with the reason. Never throws.
 * @param {Parameters<typeof proofOf>[0] & { tries?: number, wait?: () => Promise<unknown> }} input
 * @returns {Promise<{ mode: 'proven' | 'full', app: 'proven' | 'true', reason: string }>}
 */
export async function decideProven({ tries = 4, wait = tenSeconds, ...input }) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const { pr, run, app } = await proofOf(input);
      return { mode: 'proven', app, reason: `run ${run} of #${pr} passed in full on this tree` };
    } catch (error) {
      // Not a Doubt: the network, an API error or an answer of an unknown shape.
      const late = !(error instanceof Doubt) || error.retry;
      if (!late || attempt >= tries) {
        return { mode: 'full', app: 'true', reason: String(error?.message ?? error) };
      }
    }
    await wait();
  }
}

const tenSeconds = () => new Promise((resolve) => setTimeout(resolve, 10_000));
