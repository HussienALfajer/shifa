// Is main red, and the one issue that says so (ADR-0068, .github/workflows/main-health.yml). The
// state is read afresh from the finished runs each time, never from the event that woke it, so a
// missed or repeated event changes nothing. Also decides whether the nightly run is needed.
//
// Anybody can name things here: a fork's branch may be called main, a tag may too, and a workflow
// file on such a tag names its own jobs. So GitHub is asked for each event by itself (runs of pull
// requests cannot fill the list), a run counts only when its commit is on main, and a job's name is
// cut to plain characters before it goes into the issue.

export const LABEL = 'main-red';
const BOT = 'github-actions[bot]';
/** Older runs than these say nothing about main today. */
const RUNS = 20;

/**
 * The runs on main that count. `settles` names a job that succeeds only when the code of that
 * commit is tested in full: `verify proof` runs on a push unless it is docs-only, and a nightly that
 * found nothing new has no repeat at all. A green run without it clears only the jobs it ran.
 * `whole`: a run counts as a whole. A red night clears nothing of another night (a test that fails
 * now and then passes in most of them), and one that was replaced while it waited is no result.
 */
export const SOURCES = Object.freeze([
  {
    title: 'Pushes to main',
    workflow: 'ci.yml',
    events: ['push'],
    settles: /^verify proof$/,
    whole: false,
  },
  {
    title: 'Nightly',
    workflow: 'nightly.yml',
    events: ['schedule', 'workflow_dispatch'],
    settles: /^repeat \d+ \/ verify \(full\)$/,
    whole: true,
  },
]);
const NIGHTLY = SOURCES[1];

const AGGREGATOR = /verify \(full\)$/;
const NO_JOB = 'the run itself (see its page)';
const good = (conclusion) => ['success', 'skipped', 'neutral'].includes(conclusion);

/**
 * The jobs still failing: each failed job of the newest runs that no later run passed, back to the
 * last run that was green with all the code tested.
 * @param {Array<{ id: number, url: string, sha: string, conclusion: string,
 *   jobs: Array<{ name: string, conclusion: string }> }>} runs newest first
 * @param {{ settles: RegExp, whole?: boolean }} source
 * @returns {Array<{ job: string, run: number, url: string, sha: string }>}
 */
export function openFailures(runs, { settles, whole = false }) {
  const passed = new Set();
  const open = new Map();
  for (const run of runs) {
    if (whole && replaced(run)) continue;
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
    if (!whole || run.conclusion === 'success') {
      for (const job of run.jobs) if (job.conclusion === 'success') passed.add(job.name);
    }
    if (run.conclusion === 'success') passed.add(NO_JOB);
    if (settled(run, settles)) break;
  }
  return [...open.values()];
}

/** @param {{ conclusion: string, jobs: any[] }} run @param {RegExp} settles */
const settled = (run, settles) =>
  run.conclusion === 'success' &&
  run.jobs.some((job) => settles.test(job.name) && job.conclusion === 'success');

/** A newer run took its place in the concurrency group before it started. */
const replaced = (run) => run.conclusion === 'cancelled' && run.jobs.length === 0;

const PAGE = 50;

/**
 * The runs of one workflow that say they are on main, newest first, finished or not. `cut` is the
 * oldest run of each event whose page was full: older ones exist and are not in the list, and
 * `since` is the run from which the list has them all.
 * @param {import('./github-api.mjs').GithubApi} api @param {typeof SOURCES[number]} source
 */
async function runsOf(api, source) {
  const runs = [];
  const cut = {};
  for (const event of source.events) {
    const { workflow_runs: page } = await api.get(
      `/actions/workflows/${source.workflow}/runs?branch=main&event=${event}&per_page=${PAGE}`,
    );
    if (page.length >= PAGE) cut[event] = Math.min(...page.map((run) => run.run_number));
    runs.push(...page.filter((run) => run.event === event && run.head_branch === 'main'));
  }
  runs.sort((a, b) => b.run_number - a.run_number);
  return { runs, cut, since: Math.max(0, ...Object.values(cut)) };
}

/**
 * Whether a commit is `head` (main's newest) or an ancestor of it; a tag called main need not be.
 * @param {import('./github-api.mjs').GithubApi} api @param {string} head
 */
function onMain(api, head) {
  const known = new Map();
  const ask = async (sha) => {
    try {
      // The second page: the first carries every changed file, a megabyte that nobody reads here.
      const { status } = await api.get(`/compare/${sha}...${head}?per_page=1&page=2`);
      return status === 'ahead' || status === 'identical';
    } catch (error) {
      if (error?.status === 404) return false; // no common history
      throw error;
    }
  };
  return async (sha) => {
    if (!known.has(sha)) known.set(sha, await ask(sha));
    return known.get(sha);
  };
}

/**
 * What one workflow says of main: its open failures, and the runs being run again. GitHub takes such
 * a run off the finished ones, so its old failure is not seen, and it is no pass either. `enough`:
 * false when the list ended before it could answer, filled by runs that do not count.
 * @param {{ api: import('./github-api.mjs').GithubApi, source: typeof SOURCES[number],
 *   list: Awaited<ReturnType<typeof runsOf>>, isMain: (sha: string) => Promise<boolean> }} input
 */
async function standing({ api, source, list: { runs, since }, isMain }) {
  const finished = [];
  const again = [];
  let enough = since === 0;
  for (const run of runs) {
    if (run.run_number < since) break; // runs between this one and the last may be missing
    const { id, html_url: url, head_sha: sha, conclusion } = run;
    const done = run.status === 'completed';
    if (!done && !(run.run_attempt > 1)) continue; // its first result is still to come
    if (!(await isMain(sha))) continue;
    if (!done) {
      again.push({ run: id, url });
      continue;
    }
    const jobs = await api.list(`/actions/runs/${id}/jobs?filter=latest`, 'jobs');
    finished.push({ id, url, sha, conclusion, jobs });
    // Nothing older counts.
    if (settled({ conclusion, jobs }, source.settles) || finished.length === RUNS) {
      enough = true;
      break;
    }
  }
  return { title: source.title, failures: openFailures(finished, source), again, enough };
}

/** The name of a job as text that can mean nothing else in Markdown. @param {string} name */
export const plain = (name) =>
  name
    .replace(/[^\w ()/.-]/g, '')
    .slice(0, 80)
    .trim() || 'a job without a plain name';

/**
 * The issue's text. A job of several repeats is one line, with the repeats it failed in.
 * @param {Array<{ title: string, failures: ReturnType<typeof openFailures>,
 *   again?: Array<{ run: number, url: string }> }>} groups
 */
export function issueBody(groups) {
  const lines = [
    'Written by `.github/workflows/main-health.yml`, which rewrites this text and closes the issue',
    'when main is green again. What to do: `docs/process/ci.md`.',
  ];
  for (const { title, failures, again = [] } of groups) {
    if (failures.length + again.length === 0) continue;
    lines.push('', `### ${title}`, '');
    const rows = new Map();
    for (const { job, url, sha, run } of failures) {
      const [, repeat, name = job] = /^repeat (\d) \/ (.+)$/.exec(job) ?? [];
      const key = `\`${plain(name)}\`: [run ${run}](${url}) at ${sha.slice(0, 9)}`;
      rows.set(key, [...(rows.get(key) ?? []), ...(repeat ? [repeat] : [])]);
    }
    for (const [row, repeats] of rows) {
      const where =
        repeats.length > 0 ? `, failed in repeat ${repeats.sort().join(', ')} of 3` : '';
      lines.push(`- ${row}${where}`);
    }
    for (const { run, url } of again) {
      lines.push(`- [run ${run}](${url}) is being run again: its result is not counted yet`);
    }
  }
  return `${lines.join('\n')}\n`;
}

/**
 * The runs of every source, read again for a short while until the run that woke this is among them
 * with its result: GitHub does not promise that its list is as new as its event.
 * @param {import('./github-api.mjs').GithubApi} api
 * @param {{ woken?: { id: number, attempt: number }, tries: number, wait: () => Promise<unknown> }} options
 */
async function listsWith(api, { woken, tries, wait }) {
  const seen = (run) =>
    run.id === woken.id &&
    (run.run_attempt > woken.attempt ||
      (run.run_attempt === woken.attempt && run.status === 'completed'));
  for (let attempt = 1; ; attempt += 1) {
    const lists = [];
    for (const source of SOURCES) lists.push(await runsOf(api, source));
    if (!woken || lists.some(({ runs }) => runs.some(seen))) return lists;
    if (attempt >= tries) {
      if (await tooOld(api, woken.id, lists)) return lists;
      // Nothing is written from a list that is known to be old.
      throw new Error(`run ${woken.id} is not in the list; run this again`);
    }
    await wait();
  }
}

/** Whether a run is missing only because it is older than a full page: an old one, run again. */
async function tooOld(api, id, lists) {
  const run = await api.get(`/actions/runs/${id}`);
  const i = SOURCES.findIndex(({ workflow }) => run.path === `.github/workflows/${workflow}`);
  return run.run_number < lists[i]?.cut[run.event];
}

/**
 * Brings the one open issue in line with main: opened, rewritten or closed.
 * @param {import('./github-api.mjs').GithubApi} api
 * @param {{ head: string, woken?: { id: number, attempt: number }, tries?: number,
 *   wait?: () => Promise<unknown> }} options `head`: main's newest commit; `woken`: the run whose
 *   end started this
 * @returns {Promise<string>} what was done
 */
export async function syncIssue(api, { head, woken, tries = 4, wait = fiveSeconds }) {
  if (!/^[0-9a-f]{40}$/.test(head ?? '')) throw new Error('the newest commit of main is unknown');
  const lists = await listsWith(api, { woken, tries, wait });
  const isMain = onMain(api, head);
  const groups = [];
  for (const [i, source] of SOURCES.entries()) {
    groups.push(await standing({ api, source, list: lists[i], isMain }));
  }
  const red = groups.some((group) => group.failures.length > 0);
  const unknown = groups.find((group) => !group.enough);
  // A failure that was found is reported all the same; "green" needs the whole answer.
  if (!red && unknown) throw new Error(`${unknown.title}: too few runs on main in a full list`);
  // Only a maintainer or this job can set the label, and only its own issues are touched.
  const open = (await api.list(`/issues?state=open&labels=${LABEL}`))
    .filter((issue) => !issue.pull_request && issue.user?.login === BOT)
    .sort((a, b) => a.number - b.number);
  const numbers = open.map((issue) => `#${issue.number}`).join(', ');

  const close = async (issue, comment, reason) => {
    await api.send('POST', `/issues/${issue.number}/comments`, { body: comment });
    await api.send('PATCH', `/issues/${issue.number}`, { state: 'closed', state_reason: reason });
  };
  if (!red) {
    if (open.length === 0) return 'main is green';
    const again = groups.flatMap((group) => group.again);
    if (again.length > 0) return `run ${again[0].run} is being run again: ${numbers} stays open`;
    for (const issue of open) await close(issue, 'main is green again.', 'completed');
    return `closed ${numbers}`;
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

const fiveSeconds = () => new Promise((resolve) => setTimeout(resolve, 5_000));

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
    const { runs, since } = await runsOf(api, NIGHTLY);
    const last = runs.find((run) => run.status === 'completed' && run.run_number >= since);
    return !(last?.conclusion === 'success' && last.head_sha === sha);
  } catch {
    return true;
  }
}
