// The cost of a check, judged against another cost measured in the same run, never against the
// clock: a machine that is busy slows both sides, so a wall-time limit fails on load while these
// ratios do not. Both sides are sampled for the same wall time, whatever one call of them costs: a
// pause of the machine is as likely to fall on the one as on the other. Taken in turns, and the
// fastest sample of each is kept.

/** One sample repeats a call for this long: long enough to time, short enough to miss a pause. */
const SAMPLE_MS = 3;
const SAMPLES = 25;
/** A cost far out of bounds shows at once: calls that take this long together get few samples. */
const FEW = 3;
const ENOUGH_MS = 1000;

/** The time of one call, over a sample of them. */
function timeOf(run: () => unknown): number {
  const from = performance.now();
  for (let calls = 1; ; calls += 1) {
    run();
    const spent = performance.now() - from;
    if (spent >= SAMPLE_MS) return spent / calls;
  }
}

/** How many times longer a call of `run` takes than one of `baseline`. */
export function costAgainst(baseline: () => unknown, run: () => unknown): number {
  let base = Infinity;
  let cost = Infinity;
  const started = performance.now();
  for (let sample = 0; sample < SAMPLES; sample += 1) {
    if (sample >= FEW && performance.now() - started > ENOUGH_MS) break;
    base = Math.min(base, timeOf(baseline));
    cost = Math.min(cost, timeOf(run));
  }
  return cost / base;
}

/** Past linear by this much is not noise: linear measures about 1, on a busy machine too. */
export const FAR_PAST_LINEAR = 10;

/**
 * How far the cost of `run(length)` grows past linear from `shortest` to `longest`: 1 is linear, the
 * square of the length gives `longest / shortest`, backtracking thousands. The length doubles and
 * the first growth past `FAR_PAST_LINEAR` is returned at once, so a catastrophic pattern fails here
 * instead of running for ever at the full length.
 */
export function growthPastLinear(
  run: (length: number) => unknown,
  { shortest, longest }: { shortest: number; longest: number },
): number {
  let worst = 0;
  for (let length = shortest; length < longest && worst <= FAR_PAST_LINEAR; ) {
    length = Math.min(length * 2, longest);
    const ratio = costAgainst(
      () => run(shortest),
      () => run(length),
    );
    worst = Math.max(worst, ratio / (length / shortest));
  }
  return worst;
}
