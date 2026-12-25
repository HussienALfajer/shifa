// verify's `e2e` step (slice A-01-06), kept apart from scripts/run-e2e.mjs so scripts/test can
// check the plan. Full mode runs the journeys on the build verify just made; fast mode runs them
// only when Turborepo's --affected reaches @shifa/e2e (e2e/ or anything it depends on changed
// since main: the apps, the web shell, the API and their packages), building what they need
// first, and otherwise says why it skipped. CI's parts e2e-1 … e2e-<n> pass `--shard=i/n` on to
// Playwright (ADR-0066); without it every journey runs, in one go.

export const E2E_PACKAGE = '@shifa/e2e';

/**
 * True when `turbo ls --affected --output=json` lists @shifa/e2e.
 * @param {string} json
 */
export function e2eAffected(json) {
  const parsed = JSON.parse(json);
  const items = parsed?.packages?.items;
  if (!Array.isArray(items)) throw new Error('turbo ls: no packages.items in its output');
  return items.some((item) => item?.name === E2E_PACKAGE);
}

// Without --fail-if-no-match, pnpm exits 0 when no package has the name: no journey would run.
const RUN = {
  cmd: 'pnpm',
  args: ['--fail-if-no-match', '--filter', E2E_PACKAGE, 'run', 'e2e'],
};

/**
 * The arguments of scripts/run-e2e.mjs: none, `--fast`, or `--shard=i/n` with 1 <= i <= n.
 * Anything else throws, so a mistyped shard never runs another set of journeys.
 * @param {string[]} args
 * @returns {{ fast: boolean, shard?: string }}
 */
export function e2eArgs(args) {
  if (args.length === 0) return { fast: false };
  if (args.length === 1 && args[0] === '--fast') return { fast: true };
  const [, i, n] = (args.length === 1 && /^--shard=([1-9]\d*)\/([1-9]\d*)$/.exec(args[0])) || [];
  if (i === undefined || Number(i) > Number(n)) {
    throw new Error(`run-e2e: expected nothing, --fast or --shard=i/n, got: ${args.join(' ')}`);
  }
  return { fast: false, shard: args[0] };
}

/**
 * @param {{ fast: boolean, affected?: boolean, shard?: string }} options `shard`: `--shard=i/n`,
 *   full mode only
 * @returns {Array<{ cmd: string, args: string[] } | { note: string }>}
 */
export function e2ePlan({ fast, affected = false, shard }) {
  if (!fast) return [shard === undefined ? RUN : { ...RUN, args: [...RUN.args, shard] }];
  if (!affected) return [{ note: 'e2e skipped: nothing it covers changed since main' }];
  return [
    {
      cmd: 'pnpm',
      args: [
        'exec',
        'turbo',
        'run',
        'build',
        `--filter=${E2E_PACKAGE}...`,
        '--output-logs=errors-only',
      ],
    },
    RUN,
  ];
}
