// The cost of a check, judged against another cost measured in the same run, never against the
// clock: a machine that is busy slows both sides, so a wall-time limit fails on load while these
// ratios do not. The fastest of several samples is kept, taken in turns, so one pause of the
// machine never decides.

/** Calls timed as one sample: a single match (about a microsecond) is too short to time. */
const CALLS = 20;
const SAMPLES = 10;
/** A cost far out of bounds shows at once: a sample ends after one slow call, the rest after few. */
const SLOW_CALL_MS = 20;
const FEW = 3;
const ENOUGH_MS = 500;

/** One sample: the time of a call, over `CALLS` calls. */
function timeOf(run: () => unknown): number {
  const from = performance.now();
  for (let call = 1; ; call += 1) {
    run();
    const spent = performance.now() - from;
    if (call === CALLS || spent > SLOW_CALL_MS) return spent / call;
  }
}

/** The fastest call of each of `runs`, sampled in turns. */
function fastest(runs: readonly (() => unknown)[]): number[] {
  const best = runs.map(() => Infinity);
  const started = performance.now();
  for (let sample = 0; sample < SAMPLES; sample += 1) {
    if (sample >= FEW && performance.now() - started > ENOUGH_MS) break;
    runs.forEach((run, i) => {
      best[i] = Math.min(best[i] ?? Infinity, timeOf(run));
    });
  }
  return best;
}

/** How many times longer `run` takes than `baseline`. */
export function costAgainst(baseline: () => unknown, run: () => unknown): number {
  const [base = 0, cost = Infinity] = fastest([baseline, run]);
  return cost / base;
}

/**
 * How far the cost of `run(length)` grows past linear between 10 and 160 characters: 1 is linear,
 * the square of the length gives 16, backtracking thousands. The length doubles and the first
 * growth past `limit` is returned at once, so a catastrophic pattern fails here instead of
 * running for ever at the full length.
 */
export function growthPastLinear(run: (length: number) => unknown, limit: number): number {
  const shortest = 10;
  let worst = 0;
  for (let length = shortest * 2; length <= 160; length *= 2) {
    const ratio = costAgainst(
      () => run(shortest),
      () => run(length),
    );
    worst = Math.max(worst, ratio / (length / shortest));
    if (worst > limit) break;
  }
  return worst;
}
