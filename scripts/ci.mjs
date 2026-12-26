#!/usr/bin/env node
// The decisions CI takes from GitHub's own record (ADR-0068, docs/process/ci.md). Runs in GitHub
// Actions only, without installed packages. Usage: node scripts/ci.mjs <command>
//   proven      — ci.yml, `proof` job: did the pull request test this very tree in full? Writes
//                 `mode` (proven|full) and `android` (proven|true). Any doubt: full.
//   nightly     — nightly.yml: writes `run` (true|false); false when main has not changed since the
//                 last green nightly.
//   main-issue  — main-health.yml: opens, rewrites or closes the one issue about a red main.
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { decideProven } from './lib/ci-proven.mjs';
import { githubApi } from './lib/github-api.mjs';

// The issue's code has no part in the proof, so `proven` never loads it. Every module that is loaded
// for `proven` must be one of the DECIDERS of lib/ci-proven.mjs.
const mainHealth = () => import('./lib/main-health.mjs');

const { env } = process;
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const connect = () =>
  githubApi({ token: env.GITHUB_TOKEN, repo: env.GITHUB_REPOSITORY, base: env.GITHUB_API_URL });
/** @param {Record<string, string>} values */
const output = (values) => {
  for (const [name, value] of Object.entries(values)) {
    process.stdout.write(`${name}=${value}\n`);
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `${name}=${value}\n`);
  }
};

const commands = {
  async proven() {
    const [sha, parents, tree] = git('show', '-s', '--format=%H%n%P%n%T', 'HEAD').split('\n');
    const commit = {
      sha,
      tree,
      parents: parents.split(' ').filter(Boolean),
      changed: git('diff', '--name-only', '--no-renames', '-z', 'HEAD^1', 'HEAD')
        .split('\0')
        .filter(Boolean),
    };
    const push = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
    const { mode, app, reason } = await decideProven({ api: connect(), push, commit });
    process.stdout.write(`${mode}: ${reason}\n`);
    output({ mode, android: app });
  },
  async nightly() {
    const { nightlyNeeded } = await mainHealth();
    const needed = await nightlyNeeded({
      api: connect(),
      event: env.GITHUB_EVENT_NAME,
      sha: env.GITHUB_SHA,
    });
    output({ run: String(needed) });
  },
  async 'main-issue'() {
    const { syncIssue } = await mainHealth();
    // Of the event only two numbers are read. The checkout is main's newest commit, also when this
    // job is run again later (GITHUB_SHA would still be the old one).
    const { workflow_run: run } = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
    const woken = { id: Number(run.id), attempt: Number(run.run_attempt) };
    const head = git('rev-parse', 'HEAD').trim();
    process.stdout.write(`${await syncIssue(connect(), { head, woken })}\n`);
  },
};

const [name, ...rest] = process.argv.slice(2);
if (rest.length > 0 || !Object.hasOwn(commands, name ?? '')) {
  process.stderr.write(`usage: node scripts/ci.mjs ${Object.keys(commands).join('|')}\n`);
  process.exit(2);
}
try {
  await commands[name]();
} catch (error) {
  // No output is written: ci.yml and nightly.yml read a missing answer as "run everything".
  process.stderr.write(`ci ${name}: ${error?.stack ?? error}\n`);
  process.exit(1);
}
