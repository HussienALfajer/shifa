// Is main red, and the one issue that says so (ADR-0068, .github/workflows/main-health.yml). The
// state is read afresh from the finished runs each time, never from the event that woke it, so a
// missed or repeated event changes nothing. Also decides whether the nightly run is needed.

export const LABEL = 'main-red';
const BOT = 'github-actions[bot]';
/** Older runs than these say nothing about main today. */
const RUNS = 20;

/**
 * The runs on main that count. `settles` names a job that succeeds only when the code of that
 * commit is tested in full: `verify proof` runs on a push unless it is docs-only, and a nightly that
 * found nothing new has no repeat at all. A green run without it clears only the jobs it ran.
 */
export const SOURCES = Object.freeze([
  {
    title: 'Pushes to main',
    workflow: 'ci.yml',
    events: ['push'],
    settles: /^verify proof$/,
  },
  {
    title: 'Nightly',
    workflow: 'nightly.yml',
    events: ['schedule', 'workflow_dispatch'],
    settles: /^repeat \d+ \/ verify \(full\)$/,
  },
]);

const AGGREGATOR = /verify \(full\)$/;
const NO_JOB = 'the run itself (no job failed: see its page)';
const good = (conclusion) => ['success', 'skipped', 'neutral'].includes(conclusion);

/**
 * The jobs still failing: each failed job of the newest runs that no later run passed, back to the
 * last run that was green with all the code tested.
 * @param {Array<{ id: number, url: string, sha: string, conclusion: string,
 *   jobs: Array<{ name: string, conclusion: string }> }>} runs newest first
 * @param {RegExp} settles
 * @returns {Array<{ job: string, run: number, url: string, sha: string }>}
 */
export function openFailures(runs, settles) {
  const passed = new Set();
  const open = new Map();
  for (const run of runs) {
    if (!good(run.conclusion)) {
      const failed = run.jobs.filter((job) => !good(job.conclusion)).map((job) => job.name);
      // The aggregator fails with any part; alone it is the news.
      const parts = failed.filter((name) => !AGGREGATOR.test(name));
      const names = parts.length > 0 ? parts : failed.length > 0 ? failed : [NO_JOB];
      for (const job of names) {
        if (!passed.has(job) && !open.has(job)) {
          open.set(job, { job, run: run.id, url: run.url, sha: run.sha });
        }
      }
    }
    for (const job of run.jobs) if (job.conclusion === 'success') passed.add(job.name);
    if (run.conclusion === 'success') passed.add(NO_JOB);
    if (settled(run, settles)) break;
  }
  return [...open.values()];
}

/** @param {{ conclusion: string, jobs: any[] }} run @param {RegExp} settles */
const settled = (run, settles) =>
  run.conclusion === 'success' &&
  run.jobs.some((job) => settles.test(job.name) && job.conclusion === 'success');

/** @param {import('./github-api.mjs').GithubApi} api @param {typeof SOURCES[number]} source */
async function failuresOf(api, source) {
  const { workflow_runs: listed } = await api.get(
    `/actions/workflows/${source.workflow}/runs?branch=main&status=completed&per_page=50`,
  );
  const finished = listed
    // A fork's branch may be called main too: only these events run on this repository's own.
    .filter((run) => source.events.includes(run.event) && run.head_branch === 'main')
    .sort((a, b) => b.run_number - a.run_number)
    .slice(0, RUNS);
  const runs = [];
  for (const run of finished) {
    const jobs = await api.list(`/actions/runs/${run.id}/jobs?filter=latest`, 'jobs');
    const { id, html_url: url, head_sha: sha, conclusion } = run;
    runs.push({ id, url, sha, conclusion, jobs });
    if (settled({ conclusion, jobs }, source.settles)) break; // nothing older counts
  }
  return openFailures(runs, source.settles);
}

/**
 * The issue's text. A job of several repeats is one line, with the repeats it failed in.
 * @param {Array<{ title: string, failures: ReturnType<typeof openFailures> }>} groups
 */
export function issueBody(groups) {
  const lines = [
    'Written by `.github/workflows/main-health.yml`, which rewrites this text and closes the issue',
    'when main is green again. What to do: `docs/process/ci.md`.',
  ];
  for (const { title, failures } of groups) {
    if (failures.length === 0) continue;
    lines.push('', `### ${title}`, '');
    const rows = new Map();
    for (const { job, url, sha, run } of failures) {
      const [, repeat, name = job] = /^repeat (\d+) \/ (.+)$/.exec(job) ?? [];
      const key = `\`${name}\`: [run ${run}](${url}) at ${sha.slice(0, 9)}`;
      rows.set(key, [...(rows.get(key) ?? []), ...(repeat ? [repeat] : [])]);
    }
    for (const [row, repeats] of rows) {
      const where =
        repeats.length > 0 ? `, failed in repeat ${repeats.sort().join(', ')} of 3` : '';
      lines.push(`- ${row}${where}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

/**
 * Brings the one open issue in line with main: opened, rewritten or closed.
 * @param {import('./github-api.mjs').GithubApi} api
 * @returns {Promise<string>} what was done
 */
export async function syncIssue(api) {
  const groups = [];
  for (const source of SOURCES) {
    groups.push({ title: source.title, failures: await failuresOf(api, source) });
  }
  const red = groups.some((group) => group.failures.length > 0);
  // Only a maintainer or this job can set the label, and only its own issues are touched.
  const open = (await api.list(`/issues?state=open&labels=${LABEL}`))
    .filter((issue) => !issue.pull_request && issue.user?.login === BOT)
    .sort((a, b) => a.number - b.number);

  const close = async (issue, comment, reason) => {
    await api.send('POST', `/issues/${issue.number}/comments`, { body: comment });
    await api.send('PATCH', `/issues/${issue.number}`, { state: 'closed', state_reason: reason });
  };
  if (!red) {
    for (const issue of open) await close(issue, 'main is green again.', 'completed');
    return open.length > 0 ? `closed #${open.map((i) => i.number).join(', #')}` : 'main is green';
  }

  const body = issueBody(groups);
  const [first, ...rest] = open;
  for (const issue of rest) await close(issue, `Duplicate of #${first.number}.`, 'not_planned');
  if (first) {
    if (first.body?.replaceAll('\r\n', '\n').trim() !== body.trim()) {
      await api.send('PATCH', `/issues/${first.number}`, { body });
    }
    return `main is red: #${first.number}`;
  }
  await ensureLabel(api);
  const made = await api.send('POST', '/issues', {
    title: 'CI is red on main',
    body,
    labels: [LABEL],
  });
  return `main is red: opened #${made.number}`;
}

/** @param {import('./github-api.mjs').GithubApi} api */
async function ensureLabel(api) {
  try {
    await api.get(`/labels/${LABEL}`);
  } catch (error) {
    if (error?.status !== 404) throw error;
    await api.send('POST', '/labels', {
      name: LABEL,
      color: 'b60205',
      description: 'CI failed on main (opened and closed by main-health.yml)',
    });
  }
}

/**
 * The nightly run is needed unless the last one that finished on main was green on this commit. (One
 * that found nothing new is green too: the one before it was green on the same commit.) By hand it
 * always runs, and an unknown answer runs it.
 * @param {{ api: import('./github-api.mjs').GithubApi, event: string, sha: string }} input
 */
export async function nightlyNeeded({ api, event, sha }) {
  if (event !== 'schedule') return true;
  try {
    const { workflow_runs: runs } = await api.get(
      '/actions/workflows/nightly.yml/runs?branch=main&status=completed&per_page=20',
    );
    const [last] = runs.toSorted((a, b) => b.run_number - a.run_number);
    return !(last?.conclusion === 'success' && last.head_sha === sha);
  } catch {
    return true;
  }
}
