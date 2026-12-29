// The cost of a check, judged against another cost measured in the same run, never against the
// clock: a machine that is busy slows both sides, so a wall-time limit fails on load while these
// ratios do not. A sample counts the processor time of this thread alone: while the machine runs
// something else, neither side is charged. By the wall clock a few pauses made the short side look
// slow, a square passed for linear, and the length went on doubling until the test timed out. Taken
// in turns, and the fastest sample of each is kept.

/** One sample repeats a call for this long: long enough to time, short enough to take many. */
const SAMPLE_MS = 3;
const SAMPLES = 25;
/**
 * A cost far out of bounds shows at once: calls that take this long together get few samples. By the
 * wall clock, unlike a sample: this one keeps the test itself short on a busy machine.
 */
const FEW = 3;
const ENOUGH_MS = 1000;

/** The processor time of one call, over a sample of them. */
function timeOf(run: () => unknown): number {
  const from = process.threadCpuUsage();
  for (let calls = 1; ; calls += 1) {
    run();
    const { user, system } = process.threadCpuUsage(from);
    const spent = (user + system) / 1000;
    if (spent >= SAMPLE_MS) return spent / calls;
  }
}

/** How many times longer a call of `run` takes than one of `baseline`. */
export function costAgainst(baseline: () => unknown, run: () => unknown): number {
  let base = Infinity;
  let cost = Infinity;
  const started = performance.now();
  for (let sample = 0; sample < SAMPLES; sample += 1) {
    // The baseline gets every sample: it is short, and one read too slow hides the growth.
    base = Math.min(base, timeOf(baseline));
    if (sample >= FEW && performance.now() - started > ENOUGH_MS) continue;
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
